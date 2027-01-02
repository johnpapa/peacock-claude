import { expect, test } from 'claude-code/testing'
import { autoLook, closest, COLORS, DEFAULT_PLACES, freeColor, contrast, elapsedText, elapsedWords, goneIn, inReply, isPlace, isVersionFrom, modelName, MORE, parseColor, placeOf, PAGES, PLACES, SHADES, shadesOf, statusText, surpriseColor, toLab, typedColor } from '../hooks/identity'
import { tileSvg } from '../hooks/marks'
import type { Place } from '../hooks/identity'
import { Activity, hideLogins, oneLine, phrase, questionIn, readDoing } from '../hooks/doing'
import { AWAY_MAX, AWAY_MS, awayIn, firstFew } from '../hooks/cloud'
import { PETS, PET_WIDTH, PLAIN_PET, SCENES, STRENGTHS, isPet, parseSceneName, petSvg, sceneName, sceneSvg } from '../hooks/backdrop'
import type { Pet, Scene, Strength } from '../hooks/backdrop'

const BAND = {
  plugin: 'peacock',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 80, scroll: { offset: 0, bodyRows: 10 }, view: {} },
} as const

const PANE = {
  plugin: 'peacock',
  component: 'Pane',
  requestId: 'peacock-board',
  props: { title: 'Peacock', isFocused: false, bodyColumns: 40, placement: 'dock', scroll: { offset: 0, bodyRows: 20 }, view: {} },
} as const

// Every look the mod sent, newest last; null for a clear.
const painted: unknown[] = []

// What the person answers when the mod asks before deleting, and every question it asked.
let saysYes = true
// Which of a question's choices a yes means: the first, unless a test says another.
let choice = 0
// What the person types in place of a question's choices, one for each question.
let typedInstead: string[] = []
const asks: string[] = []
// What time it is for the mod.
let clock = 1_000_000
// What another session does while a question waits for its answer.
let whileAsked: () => void = () => {}
// Whether saving fails, as on a full disk.
let refusesSaves = false
// What Claude Code says when it can't read or save a key, as when another session is saving; undefined when it can.
let trouble: (call: 'get' | 'set' | 'delete', key: string) => string | undefined = () => undefined
const BUSY = 'Lock file is already being held'
const TORN = 'store file /home/me/.claude/plugins/store/peacock.json is malformed (JSON Parse error: Unexpected EOF)'
const orTrouble = (call: 'get' | 'set' | 'delete', key: string): { deny: string } | undefined => {
  const said = trouble(call, key)

  return said === undefined ? undefined : { deny: said }
}
// What another session saves just as this one saves a key.
let whileSaving: (key: string) => void = () => {}
// Every line the mod wrote to the chat.
const logs: string[] = []
// Every toast the mod showed.
const toasts: string[] = []
// While set, a question's dialog stays open: nobody has answered it in its own session yet.
// The name of each panel opened, as its tab shows it.
let tabs: (string | undefined)[] = []
let notPlaced: string | undefined
let dialog: Promise<void> | undefined
// Ends the timer's current period, which runs what the mod does every 15 seconds.
let period: () => void = () => {}
const tick = async (): Promise<void> => {
  period()
  // Let what the timer started run to its end. The test's types name no timer, so reach the runtime's.
  const wait = (globalThis as unknown as { setTimeout: (fn: () => void, ms: number) => void }).setTimeout
  await new Promise<void>(resolve => wait(resolve, 20))
}

// Every pane the mod closed.
const closed: string[] = []

// Every tool the mod listed for Claude, newest last, and whether this session refuses tools from mods.
const tools: { name: string; description: string }[] = []
let refusesTools = false
// What this build's theme does not take.
let refusedInTheme: string[] = []
// While set, the next look sent waits for this before the app has it.
let slowTheme: Promise<void> | undefined

// Each hook here stands for the engine beneath the mod.
type TestEngine = Parameters<Extract<Parameters<typeof test>[1], (...args: never[]) => unknown>>[0]
// The marks for a status are the pictures with a circle in them.
const isMark = (node: { props: Record<string, unknown> }): boolean => String(node.props.source).includes('<circle')
const marksOf = async (ui: { findAll: (query: never) => Promise<unknown[]> }) => ((await ui.findAll({ type: 'Svg' } as never)) as { props: Record<string, unknown> }[]).filter(isMark)
type TestOn = Parameters<Extract<Parameters<typeof test>[1], (...args: never[]) => unknown>>[1]

// Whether the Claude Code that runs the tests draws a button that holds a Box. An older one, such as 2.1.333, refuses it
// whatever version a test claims, so a test of such a button has nothing to look at there and ends early. A test's hooks
// come before its first call, so this adds its hook now and gives back what to ask later.
const cardProbe = (on: TestOn) => {
  on('ui.render', { component: 'Pane', requestId: 'can-card' }, ($$, e) => {
    const { Box, Button, Text } = $$.ui.resolve(e)

    return <Button key="card" onPress={() => undefined}><Box><Text>card</Text></Box></Button>
  })

  return async ($: TestEngine): Promise<boolean> => {
    const probe = await $.ui.mount({ ...PANE, requestId: 'can-card', surface: 'desktop' })
    const isDrawn = (await probe.find({ type: 'Text', text: 'card' })) !== undefined
    await probe.unmount()

    return isDrawn
  }
}

const typed = (args: string) =>
  ({ command: 'peacock', args, origin: { kind: 'composer' }, presentation: { isFullscreen: false, columns: 80 } }) as const

// Each command the mod registered, as it spelled it.
let registered: { name: string; aliases?: readonly string[]; argumentHint?: string }[] = []

// What the mod reads as its own plugin.json; undefined when the file can't be read.
let manifest: string | undefined
// Any other file the mod can read, by its path.
let disk: (path: string) => string | undefined = () => undefined

// This session's id. /clear gives it another.
let ownId = 's-1'
// Where the session is drawn: nowhere for a script's run.
let surfaces: string[] = ['desktop']

// The temporary folder the desktop app starts a session in, until it moves the session to the project.
let movedFrom: string | undefined

const engine = (on: TestOn) => {
  const store = new Map<string, unknown>()
  registered = []
  choice = 0
  typedInstead = []
  clock = 1_000_000
  refusedInTheme = []
  manifest = '{"name":"peacock","version":"9.8.7"}'
  disk = () => undefined
  on('fs.read', (_, e) => {
    const { path } = e as { path: string }
    const text = path.endsWith('/.claude-plugin/plugin.json') ? manifest : disk(path)

    if (text === undefined) {
      throw new Error('ENOENT')
    }

    return { value: text } as never
  })
  on('command.register', (_, e) => {
    registered.push(e as never)

    return { value: { command: 'peacock' } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.state', (_, e) => ({ status: e.status }))
  on('session.end', (_, e) => ({ sessionId: e.sessionId ?? ownId }))
  ownId = 's-1'
  on('session.id', () => ({ value: ownId }))
  movedFrom = undefined
  on('session.repo', () => ({ value: movedFrom === undefined ? { root: '/work/notes-web', remote: null, internal: false, name: null } : null }) as never)
  on('session.cwd', () => ({ value: movedFrom ?? '/work/notes-web/src' }))
  surfaces = ['desktop']
  on('session.surfaces', () => ({ value: surfaces }) as never)
  on('clock.now', () => ({ value: clock }))
  // The person's answer to an "are you sure?" question: the first option is yes.
  on('tool.call', { tool: 'AskUserQuestion' }, async (_, e) => {
    await dialog
    const asked = (e as unknown as { questions: { question: string; options: { label: string }[] }[] }).questions
    asks.push(asked[0]!.question)
    whileAsked()

    return { result: { questions: asked, answers: { [asked[0]!.question]: typedInstead.shift() ?? (saysYes ? asked[0]!.options[choice]!.label : 'Cancel') } } } as never
  })
  // A period ends, and the mod's timer runs, only when the test says so.
  // Every timer waits for the same period: the check-in's, and the bubble test's once it is on.
  const waiting: (() => void)[] = []
  period = () => waiting.splice(0).forEach(end => end())
  on('clock.every', () => new Promise(resolve => { waiting.push(() => resolve({ value: undefined } as never)) }))
  toasts.length = 0
  notPlaced = undefined
  dialog = undefined
  on('ui.toast', (_, e) => {
    toasts.push((e as { text: string }).text)

    return { value: undefined } as never
  })
  on('theme.set', async (_, e) => {
    const wait = slowTheme
    slowTheme = undefined
    await wait
    if (Object.keys(e).length === 0 || Object.keys(e).some(key => refusedInTheme.includes(key))) {
      throw new Error('not in this build')
    }
    painted.push(e)

    return { value: { isDrawn: true, requestId: 't' } }
  })
  on('theme.clear', () => {
    painted.push(null)

    return { value: { isDrawn: false, reason: 'cleared' } }
  })
  on('ui.invalidate', () => ({ value: undefined }))
  tabs = []
  on('ui.open', (_, e) => {
    tabs.push((e as { title?: string }).title)

    return { value: notPlaced === undefined ? { isPlaced: true } : { isPlaced: false, reason: notPlaced } }
  })
  on('ui.close', (_, e) => {
    closed.push((e as { id: string }).id)

    return { value: undefined }
  })
  on('ui.log', (_, e) => {
    logs.push((e as { text: string }).text)

    return { value: undefined }
  })
  trouble = () => undefined
  on('store.get', (_, e) => (orTrouble('get', e.key) ?? { value: store.get(e.key) }) as never)
  on('store.set', (_, e) => {
    const refusal = orTrouble('set', e.key)

    if (refusal !== undefined) {
      return refusal as never
    }
    if (refusesSaves) {
      throw new Error('ENOSPC')
    }
    whileSaving(e.key)
    store.set(e.key, e.value)

    return { value: undefined }
  })
  on('store.delete', (_, e) => {
    const refusal = orTrouble('delete', e.key)

    if (refusal !== undefined) {
      return refusal as never
    }
    store.delete(e.key)

    return { value: undefined }
  })
  on('store.keys', () => ({ value: [...store.keys()] }))
  on('prompt.submit', (_, e) => ({ text: e.text }) as never)
  on('tool.register', (_, e) => {
    if (refusesTools) {
      throw new Error('this session takes no tools')
    }
    tools.push(e as never)

    return { value: { tool: `mcp__peacock__${(e as { name: string }).name}` } }
  })

  return store
}

// Every Text a person reads. A name in a color is drawn twice in one spot, and this leaves out the one underneath, which is
// the only thing the mod draws in the app's text color by name.
type Drawn = { text: string; props: Record<string, unknown> }
const seen = async (ui: { findAll: (query: { type: string }) => Promise<Drawn[]> }): Promise<Drawn[]> =>
  (await ui.findAll({ type: 'Text' })).filter(node => node.props.color !== 'text')
// Whether words are in a project's color: in the color itself, in the one laid over the app's text color, or in the color of
// the app's links where the last look sent gives them this one.
const isInk = (ink: unknown, color: string | undefined): boolean => {
  const sent = (painted.at(-1) as { colors?: { inputs: { light: Record<string, string> } } } | null | undefined)?.colors?.inputs.light

  return ink === color || (color !== undefined && (ink === shadesOf(color).over || (ink === 'suggestion' && sent?.['role-accent-450'] === color)))
}
// Whether a drawing has any Text in the given color, or the given words in it.
const drawsIn = async (ui: { findAll: (query: { type: string }) => Promise<Drawn[]> }, color: string | undefined, words?: string): Promise<boolean> =>
  (await seen(ui)).some(found => isInk(found.props.color, color) && (words === undefined || found.text === words))

// Every place at once, by name.
const HIDE_EVERY = `hide ${Object.keys(PLACES).join(' ')}`
const SHOW_EVERY = `show ${Object.keys(PLACES).join(' ')}`

test('the band names the project and says when it needs you', async ($, on) => {
  // Automatic colors are on here: this is about a project that has a look without one being set.
  engine(on).set('auto', true)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })

  for (const surface of ['terminal', 'desktop', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect(await ui.find({ type: 'Text', text: /^notes-web$/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^idle$/ })).toBeDefined()
    await ui.unmount()
  }

  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /^needs your permission$/ })).toBeDefined()
  await ui.unmount()
})

test('/peacock color saves the choice for the project and the board lists sessions', async ($, on) => {
  const store = engine(on)
  // Another session in another project checked in a moment ago.
  store.set('session:s-2', { id: 's-2', name: 'payments-api', root: '/work/payments-api', color: '#c9661a', glyph: '▲', status: 'waiting', waitingFor: 'input needed', at: 999_000 })
  // And one that stopped checking in long ago.
  store.set('session:s-3', { id: 's-3', name: 'old', root: '/work/old', color: '#c2372f', glyph: '●', status: 'idle', at: 1 })
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })

  const said = await $.command.run(typed('color blue'))
  expect(said.text).toMatch(/notes-web is now blue/)
  expect(store.get('look:/work/notes-web')).toEqual({ color: '#2f6fd0' })

  await $.command.run(typed('teal'))
  expect(store.get('look:/work/notes-web')).toEqual({ color: '#0a7c74' })

  const bad = await $.command.run(typed('color nope'))
  expect(bad.text).toMatch(/Give a color name/)

  await $.command.run(typed('board'))
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /^payments-api$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^Needs you · 1 ⌄$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^Needs your input$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^notes-web$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /^old$/ })).toBeUndefined()
  expect(store.has('session:s-3')).toBe(false)
  await ui.unmount()

  await $.command.run(typed('clear'))
  expect(store.has('look:/work/notes-web')).toBe(false)
})

test('surprise picks a new color, and a favorite carries it to another project', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })

  await $.command.run(typed('color blue'))
  const said = await $.command.run(typed('surprise me'))
  const picked = (store.get('look:/work/notes-web') as { color: string }).color
  expect(picked).toMatch(/^#[0-9a-f]{6}$/)
  expect(picked).not.toBe('#2f6fd0')
  expect(said.text).toMatch(/Surprise: notes-web is now #/)

  await $.command.run(typed('favorite save Client Work'))
  expect(store.get('favorites')).toEqual({ 'client work': picked })

  // Move to another color, so the favorite has something to bring back.
  await $.command.run(typed('teal'))
  expect((store.get('look:/work/notes-web') as { color: string }).color).not.toBe(picked)

  await $.command.run(typed('favorite client work'))
  expect((store.get('look:/work/notes-web') as { color: string }).color).toBe(picked)

  const listed = await $.command.run(typed('favorites'))
  expect(listed.text).toMatch(/client work/)
})

test('show and hide choose where the color goes', async ($, on) => {
  const store = engine(on)
  // Automatic colors are on here: this is about a project that has a look without one being set.
  store.set('auto', true)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const inputs = (): { light: Record<string, string> } => (painted.at(-1) as { colors: { inputs: { light: Record<string, string> } } }).colors.inputs

  // To begin with: the accent and the band, and the chat left alone.
  expect(inputs().light['bg-user-message']).toBeUndefined()

  await $.command.run(typed('show messages headings'))
  expect(store.get('places')).toEqual(['accent', 'band', 'icon', 'messages', 'headings', 'no-nudges'])
  expect(inputs().light['bg-user-message']).toMatch(/^#[0-9a-f]{6}$/)

  // The border draws a line around the band too, off until asked for.
  const plain = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await plain.find({ type: 'Box' }))?.props.borderColor).toBeUndefined()
  await plain.unmount()
  await $.command.run(typed('show border'))
  const framed = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await framed.find({ type: 'Box' }))?.props.borderColor).toMatch(/^#[0-9a-f]{6}$/)
  await framed.unmount()
  await $.command.run(typed('hide border'))

  await $.command.run(typed('hide band'))
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /notes-web/ })).toBeUndefined()
  await ui.unmount()

  // With every place in the app off, the app's own look comes back.
  await $.command.run(typed('hide accent messages headings'))
  expect(painted.at(-1)).toBeNull()

  const bad = await $.command.run(typed('show sidebar'))
  expect(bad.text).toMatch(/can't color "sidebar"/)
})

test('help lists every command, and /peacock alone shows it under the look', async ($, on) => {
  // Automatic colors are on here: this is about a project that has a look without one being set.
  engine(on).set('auto', true)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })

  const help = await $.command.run(typed('help'))

  for (const word of ['help', 'color', 'surprise', 'icon', 'show', 'hide', 'favorite save', 'favorite remove', 'favorites', 'board', 'pick', 'peacock reset', 'clear all', 'brown', 'A place is', 'your own message bubbles']) {
    expect(help.text).toContain(word)
  }

  // Every default is marked the same way, beside what it belongs to.
  for (const mark of ['/peacock auto on', '/peacock hide backdrop', '/peacock hide pet', '/peacock ask on', '/peacock show activity']) {
    expect(help.text).toContain(`\`${mark}\` (default): `)
  }
  expect(help.text?.match(/` \(default\): /g)).toHaveLength(5)
  for (const place of Object.keys(PLACES) as Place[]) {
    expect(help.text).toContain(`\`${place}\` (${DEFAULT_PLACES.includes(place) ? 'on' : 'off'} by default): `)
  }
  expect(help.text).toContain('The level is how strong it draws, such as /peacock backdrop bubbles bold: soft (default), bold')
  expect(help.text).toContain('`/peacock pet <pet>`')
  expect(help.text).not.toContain('to begin with')

  const bare = await $.command.run(typed(''))
  expect(bare.text).toMatch(/notes-web: color #/)
  expect(bare.text).toContain(help.text)

  const unknown = await $.command.run(typed('paint'))
  expect(unknown.text).toMatch(/doesn't know "paint"/)
  expect(unknown.text).toContain(help.text)
})

test('the accent is the color as chosen, and pause and resume undo and restore it', async ($, on) => {
  const store = engine(on)
  // A pale or dark color is asked about, and kept here.
  choice = 1
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const light = (): Record<string, string> => (painted.at(-1) as { colors: { inputs: { light: Record<string, string> } } }).colors.inputs.light

  // The fill is never shifted; the text is the same color wherever it can still be read.
  await $.command.run(typed('color #1857a4'))
  expect(light()['role-accent-450']).toBe('#1857a4')
  expect(light()['role-accent-600']).toBe('#1857a4')
  await $.command.run(typed('color #f9e64f'))
  expect(light()['role-accent-450']).toBe('#f9e64f')
  expect(light()['role-accent-600']).not.toBe('#f9e64f')

  // Pause takes the look and the band away and keeps the choice.
  await $.command.run(typed('pause'))
  expect(painted.at(-1)).toBeNull()
  const hidden = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await hidden.find({ type: 'Text', text: /notes-web/ })).toBeUndefined()
  await hidden.unmount()
  expect(store.get('look:/work/notes-web')).toEqual({ color: '#f9e64f' })

  await $.command.run(typed('resume'))
  expect(light()['role-accent-450']).toBe('#f9e64f')
})

test('an emoji icon stands alone on the band, with the name in the color, and no icon or dot is on the board', async ($, on) => {
  const store = engine(on)
  store.set('session:s-2', { id: 's-2', name: 'payments-api', root: '/work/payments-api', color: '#c9661a', glyph: '🐙', status: 'idle', at: 999_000 })
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('blue'))

  const plain = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await plain.find({ type: 'Text', text: '●' })).toBeUndefined()
  await plain.unmount()

  await $.command.run(typed('icon 🚀'))
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: '🚀' })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: '●' })).toBeUndefined()
  expect(await drawsIn(ui, '#2f6fd0', 'notes-web')).toBe(true)
  await ui.unmount()

  // Icon reset brings back the automatic icon and leaves the color alone.
  const back = await $.command.run(typed('icon reset'))
  expect(back.text).toMatch(/automatic icon again/)
  expect(store.get('look:/work/notes-web')).toEqual({ color: '#2f6fd0' })
  await $.command.run(typed('icon 🚀'))

  await $.command.run(typed('board'))
  const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
  // The name has the color there, and every row has the mark for its status.
  expect(await board.findAll({ type: 'Text', text: /●|🚀|🐙/ })).toHaveLength(0)
  expect(await marksOf(board)).toHaveLength(2)
  expect(await drawsIn(board, '#c9661a', 'payments-api')).toBe(true)
  await board.unmount()
})

test('the board marks the session you are in with bold and with words, and fills nothing', async ($, on) => {
  const store = engine(on)
  // Another session in the same project: the same name, icon, color and status.
  store.set('session:s-2', { id: 's-2', name: 'notes-web', root: '/work/notes-web', color: '#2f6fd0', glyph: '○', status: 'idle', at: 999_000 })
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })

  // With no color set, with only an icon, with a color, with icons hidden, and with details off for good.
  for (const args of ['board', 'icon ★', 'blue', 'hide icon', 'hide activity']) {
    await $.command.run(typed(args))
    for (const surface of ['desktop', 'terminal'] as const) {
      const board = await $.ui.mount({ ...PANE, surface })
      const names = (await seen(board)).filter(node => node.text === 'notes-web')
      const words = await board.findAll({ type: 'Text', text: '\u00a0(this session)' })
      const boxes = await board.findAll({ type: 'Box' })
      await board.unmount()
      expect(names.map(name => name.props.bold === true).sort()).toEqual([false, true])
      expect(words).toHaveLength(1)
      // Never cut, never dim, and in the app's own color.
      expect([words[0]?.props.wrap, words[0]?.props.dimColor, words[0]?.props.color]).toEqual([undefined, undefined, undefined])
      expect(boxes.some(box => box.text === '\u00a0(this session)' && box.props.flexShrink === 0)).toBe(true)
      expect(boxes.filter(box => box.props.backgroundColor !== undefined)).toEqual([])
      // Each icon or mark has the same room, however wide it is, so the names line up.
      expect(boxes.filter(box => /^\S?$/u.test(box.text) && box.props.minWidth === 2 && box.props.justifyContent === 'center')).toHaveLength(2)
    }
  }
})

test('the board says what each session is working on, and nothing breaks when it can\'t', async ($, on) => {
  const store = engine(on)
  const row = (id: string) => store.set(`session:${id}`, { id, name: 'notes-web', root: '/work/notes-web', color: '#2f6fd0', glyph: '○', status: 'idle', at: 999_000 })
  ;['s-2', 's-3', 's-4', 's-5', 's-6'].forEach(row)
  const reads: string[] = []
  const session = (sessionId: string, more: object) => JSON.stringify({ sessionId, startedAt: 1_000, ...more })
  const files: Record<string, string> = {
    '11.json': session('s-1', { name: 'Fix the login page', nameSource: 'auto' }),
    '12.json': session('s-2', { name: ` Write\n the \u001b notes ${'🚀'.repeat(200)}`, nameSource: 'user' }),
    // Not a title: the app made it from the folder's name.
    '13.json': session('s-3', { name: 'notes-web-5e', nameSource: 'derived' }),
    // Left behind by a crash, then resumed: the later start wins, whichever is read first.
    '14.json': session('s-4', { name: 'Newer', startedAt: 2_000 }),
    '15.json': session('s-4', { name: 'Older' }),
    // Cut short, not a session, and of the wrong shape.
    '16.json': '{"sessionId":"s-5","na',
    '17.json': 'null',
    '18.json': JSON.stringify({ sessionId: 's-6', name: 7, startedAt: 'soon' }),
    // A key sits beside each file. It is never opened.
    '11.abc123.key': 'secret',
  }
  let isThere = true
  on('env.get', (_, e) => ({ value: (e as { name: string }).name === 'HOME' ? '/home/ada' : undefined }))
  on('fs.list', (_, e) => {
    if (!isThere || (e as { path: string }).path !== '/home/ada/.claude/sessions') {
      throw new Error('ENOENT')
    }

    return { value: Object.keys(files).map(name => ({ name, kind: 'file', size: 1, mtimeMs: 1, isLink: false })) } as never
  })
  disk = path => {
    reads.push(path)

    return files[path.slice('/home/ada/.claude/sessions/'.length)]
  }
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('blue'))
  await $.command.run(typed('board'))
  const texts = async (): Promise<string[]> => {
    const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
    const found = (await seen(board)).map(node => node.text)
    await board.unmount()

    return found
  }
  const shown = await texts()
  expect(shown).toContain('Fix the login page')
  expect(shown.find(text => text.startsWith('Write the notes 🚀'))).toHaveLength('Write the notes '.length + 64 * 2)
  expect(shown).toContain('Newer')
  expect(shown).not.toContain('Older')
  expect(shown).not.toContain('notes-web-5e')
  // The start time is only for telling apart those with no title. Here three have none, and a readable file names a start for one.
  expect(shown.filter(text => text.startsWith('started '))).toHaveLength(1)
  expect(shown.filter(text => text === 'notes-web')).toHaveLength(6)
  expect(reads.filter(path => path.endsWith('.key'))).toEqual([])
  // Titles are read as the board draws. None is saved.
  expect(JSON.stringify([...store.entries()])).not.toMatch(/login page|Newer/)

  // A Claude Code that keeps no such files: the rows are there, without the second line.
  isThere = false
  const bare = await texts()
  expect(bare.filter(text => text === 'notes-web')).toHaveLength(6)
  expect(bare).not.toContain('Fix the login page')
})

test('when a session file is missing, damaged or changed, the board loses only that title', async ($, on) => {
  const store = engine(on)
  store.set('session:s-2', { id: 's-2', name: 'payments-api', root: '/work/payments-api', color: '#c9661a', glyph: '○', status: 'waiting', waitingFor: 'input needed', at: 999_000 })
  const good = JSON.stringify({ sessionId: 's-1', name: 'Fix the login page', nameSource: 'auto', startedAt: 1_000 })
  // What the folder holds, and what reading the other session's file gives; undefined when it can't be read.
  let folder: () => unknown = () => [{ name: '1.json' }, { name: '2.json' }]
  let other: string | undefined
  on('env.get', (_, e) => ({ value: (e as { name: string }).name === 'HOME' ? '/home/ada' : undefined }))
  on('fs.list', (_, e) => {
    if (!(e as { path: string }).path.endsWith('/.claude/sessions')) {
      throw new Error('ENOENT')
    }

    return { value: folder() } as never
  })
  disk = path => (path.endsWith('/1.json') ? good : other)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('blue'))
  await $.command.run(typed('board'))
  const lines = async (): Promise<string[]> => {
    const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
    const found = (await seen(board)).map(node => node.text)
    await board.unmount()
    // Whatever happens to the titles, both rows and their statuses are there.
    expect(found).toContain('notes-web')
    expect(found).toContain('\u00a0(this session)')
    expect(found).toContain('payments-api')
    expect(found).toContain('Needs you · 1 ⌄')

    return found
  }
  const top = ['Sessions', 'Needs you · 1 ⌄', 'payments-api', 'update Peacock', 'Needs your input', 'Idle · 1 ⌄']
  const name = ['notes-web', '\u00a0(this session)']
  // Below the rows is one line on what to do about an older version.
  const end = ['Update Peacock: type /reload-plugins in that session. If it still says so, follow Update in the README, then reload again.']
  const bare = [...top, ...name, 'now', ...end]
  // A title leads its row, with the project's name below it.
  const titled = [...top, 'Fix the login page', 'now', ...name, ...end]
  const damaged: Record<string, string | undefined> = {
    'cannot be read': undefined,
    empty: '',
    'half written': '{"sessionId":"s-2","name":"Add ref',
    'not an object': '[]',
    'a word': '"s-2"',
    'the id has another name': JSON.stringify({ id: 's-2', name: 'Add refunds', startedAt: 1_000 }),
    'the id is a number': JSON.stringify({ sessionId: 2, name: 'Add refunds', startedAt: 1_000 }),
    'the start is a date in words': JSON.stringify({ sessionId: 's-2', name: 'Add refunds', startedAt: '2026-12-26T16:00:00Z' }),
    'the start is no real date': JSON.stringify({ sessionId: 's-2', startedAt: 1e300 }),
    'a session that is not on the board': JSON.stringify({ sessionId: 's-9', name: 'Closed long ago', startedAt: 1_000 }),
  }

  for (const [what, text] of Object.entries(damaged)) {
    other = text
    expect([what, await lines()]).toEqual([what, titled])
  }
  // A title that is gone, blank or of another kind leaves the name, and nothing to tell it from: no other session is in that project.
  for (const name of [undefined, '', '  \n', 7, { text: 'Add refunds' }]) {
    other = JSON.stringify({ sessionId: 's-2', name, startedAt: 1_000 })
    expect(await lines()).toEqual(titled)
  }
  // The folder is empty, or gone.
  for (const gone of [() => [], () => { throw new Error('ENOENT') }]) {
    folder = gone
    // Then only the sessions that check in can be known, and the board says so.
    expect(await lines()).toEqual([...bare, 'Only sessions that run Peacock for Claude are listed.'])
  }
})

test('the title over the sessions in other apps names the app, or two of them', async ($, on) => {
  const store = engine(on)
  let files: Record<string, string> = {}
  const file = (sessionId: string, more: object) => JSON.stringify({ sessionId, startedAt: 1_000, cwd: '/work/plain', kind: 'interactive', status: 'idle', statusUpdatedAt: 880_000, ...more })
  on('env.get', (_, e) => ({ value: (e as { name: string }).name === 'HOME' ? '/home/ada' : undefined }))
  on('fs.list', () => ({ value: Object.keys(files).map(name => ({ name, kind: 'file', size: 1, mtimeMs: 1, isLink: false })) }) as never)
  on('fs.stat', () => {
    throw new Error('ENOENT')
  })
  disk = path => files[path.slice('/home/ada/.claude/sessions/'.length)]
  await $.session.start({ cwd: '/work/notes-web', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('board'))

  const cli = { entrypoint: 'cli' }
  const code = { entrypoint: 'claude-vscode' }
  const desktop = { entrypoint: 'claude-desktop' }
  const back = { entrypoint: 'cli', kind: 'bg' }
  const odd = { entrypoint: 'claude-somewhere' }
  const title = async (here: object, others: object[], press = false): Promise<string | undefined> => {
    files = Object.fromEntries([file('s-1', here), ...others.map((more, at) => file(`o-${at}`, more))].map((text, at) => [`${at + 1}.json`, text]))
    const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
    if (press) {
      await board.press({ key: 'board-elsewhere' })
    }
    const found = (await seen(board)).map(node => node.text).find(text => text.startsWith('In '))
    await board.unmount()

    return found
  }

  expect(await title(desktop, [cli])).toBe('In Terminal · 1 ›')
  expect(await title(desktop, [code, code])).toBe('In VS Code · 2 ›')
  // The order is always the same, whichever session comes first.
  expect(await title(desktop, [cli, code, cli])).toBe('In Terminal and VS Code · 3 ›')
  expect(await title(desktop, [code, { ...cli, status: 'busy' }, cli])).toBe('In Terminal and VS Code · 3 ›')
  expect(await title(desktop, [back])).toBe('In the background · 1 ›')
  expect(await title(desktop, [back, cli])).toBe('In other apps · 2 ›')
  expect(await title(desktop, [odd])).toBe('In another app · 1 ›')
  // They may be two different apps.
  expect(await title(desktop, [odd, odd])).toBe('In other apps · 2 ›')
  expect(await title(desktop, [odd, cli])).toBe('In other apps · 2 ›')
  // An app named like something every object has is only an app this version doesn't know.
  expect(await title(desktop, [{ entrypoint: 'constructor' }])).toBe('In another app · 1 ›')
  // From a terminal, the desktop app is one of the others.
  expect(await title(cli, [desktop, cli])).toBe('In the desktop app · 1 ›')
  expect(await title(cli, [desktop, code])).toBe('In VS Code and the desktop app · 2 ›')
  expect(await title(code, [desktop, cli])).toBe('In Terminal and the desktop app · 2 ›')
  expect(await title(cli, [desktop, code, back])).toBe('In other apps · 3 ›')
  // Three it could name would be too long.
  expect(await title(odd, [cli, code, desktop])).toBe('In other apps · 3 ›')
  expect(await title(desktop, [])).toBeUndefined()
  // Opened, it stays open when what it says changes.
  expect(await title(desktop, [cli], true)).toBe('In Terminal · 1 ⌄')
  expect(await title(desktop, [cli, code])).toBe('In Terminal and VS Code · 2 ⌄')
  expect(await title(desktop, [{ ...cli, status: 'waiting' }])).toBe('In Terminal · 1 ·\u00a01\u00a0needs\u00a0you ⌄')
  expect(JSON.stringify([...store])).not.toContain('Terminal')
})

// Where a row says its session runs. The title over those rows names apps too, and isn't meant here.
const PLACE = /^(?!In ).*?(Terminal|VS Code|Background|Desktop app|Another app)/

test('the board lists the open sessions that don\'t run Peacock for Claude too, under what each needs', async ($, on) => {
  const store = engine(on)
  store.set('details', true)
  store.set('look:/work/shop', { color: '#c9661a', glyph: '★' })
  store.set('session:s-2', { id: 's-2', name: 'docs-site', root: '/work/docs-site', color: '#7b4fc9', glyph: '▲', status: 'idle', at: 999_000 })
  const session = (sessionId: string, more: object) => JSON.stringify({ sessionId, startedAt: 1_000, cwd: '/work/plain', kind: 'interactive', entrypoint: 'cli', status: 'idle', statusUpdatedAt: 880_000, ...more })
  const files: Record<string, string> = {
    '1.json': session('s-1', {}),
    // It checks in, so its own line is the one to show: Claude Code's list can be behind.
    '2.json': session('s-2', { cwd: '/work/docs-site', status: 'busy' }),
    '3.json': session('o-wait', { cwd: '/work/shop/api/src', name: 'Add refunds', nameSource: 'auto', status: 'waiting', waitingFor: 'permission prompt' }),
    '4.json': session('o-busy', { status: 'busy' }),
    // Windows, and a folder that isn't in a project.
    '5.json': session('o-win', { cwd: 'C:\\work\\win-app' }),
    // A script's session, and files that don't say enough: none can be listed truthfully.
    '6.json': session('no-script', { cwd: '/no/script', entrypoint: 'sdk-cli', status: 'busy' }),
    '7.json': session('no-status', { cwd: '/no/status', status: undefined }),
    '8.json': session('no-new', { cwd: '/no/new', status: 'dreaming' }),
    '9.json': session('no-folder', { cwd: 7 }),
    '10.json': session('no-empty', { cwd: '' }),
  }
  on('env.get', (_, e) => ({ value: (e as { name: string }).name === 'HOME' ? '/home/ada' : undefined }))
  on('fs.list', () => ({ value: Object.keys(files).map(name => ({ name, kind: 'file', size: 1, mtimeMs: 1, isLink: false })) }) as never)
  on('fs.stat', (_, e) => {
    if ((e as { path: string }).path !== '/work/shop/.git') {
      throw new Error('ENOENT')
    }

    return { value: { kind: 'dir', size: 1, mtimeMs: 1, isLink: false } } as never
  })
  let isOpen = false
  on('ui.panes', () => ({ value: isOpen ? [{ id: 'peacock-board', title: 'Peacock', isPlaced: true }] : [] }) as never)
  let reads = 0
  disk = path => {
    reads += 1

    return files[path.slice('/home/ada/.claude/sessions/'.length)]
  }
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  // With the board closed, no check-in reads Claude Code's list.
  reads = 0
  await tick()
  expect(reads).toBe(0)

  await $.command.run(typed('board'))
  isOpen = true
  const texts = async (press?: string): Promise<string[]> => {
    const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
    if (press !== undefined) {
      await board.press({ key: press })
    }
    const found = (await seen(board)).map(node => node.text)
    await board.unmount()

    return found
  }
  const names = (found: string[]) => found.map(text => text.replace(/ · \d+( ⌄)?$/, '')).filter(text => /^(Needs you|Working|Idle|shop|plain|win-app|docs-site|notes-web|script|status|new|no|)$/.test(text))
  const shown = await texts()
  expect(names(shown)).toEqual(['Needs you', 'shop', 'Working', 'plain', 'Idle', 'notes-web', 'win-app', 'docs-site'])
  // The title, for how long, the project and what it needs.
  expect(shown.slice(shown.indexOf('Add refunds'), shown.indexOf('Add refunds') + 5)).toEqual(['Add refunds', '2m', 'shop', '\u00a0· model unknown', 'Needs your permission'])
  // All of them run in a terminal, as this one does: nothing says so, and there is no part for other apps.
  expect(shown.filter(text => PLACE.test(text) || text.startsWith('In '))).toEqual([])

  // One that runs anywhere else is in the part for other apps, closed to begin with. Its line says when one needs you.
  const placed = async (more: object) => {
    files['3.json'] = session('o-wait', { cwd: '/work/shop', name: 'Add refunds', nameSource: 'auto', ...more })

    return PLACE.exec((await texts()).find(text => PLACE.test(text)) ?? '')?.[1]
  }
  files['3.json'] = session('o-wait', { cwd: '/work/shop', name: 'Add refunds', nameSource: 'auto', status: 'waiting', waitingFor: 'permission prompt', entrypoint: 'claude-vscode' })
  const closed = await texts()
  expect(names(closed)).toEqual(['Working', 'plain', 'Idle', 'notes-web', 'win-app', 'docs-site'])
  expect(closed).toContain('In VS Code · 1 ·\u00a01\u00a0needs\u00a0you ›')
  // Open, the row says what it needs and, after the project's name, where to find it.
  const opened = await texts('board-elsewhere')
  expect(opened.slice(opened.indexOf('Add refunds'), opened.indexOf('Add refunds') + 6)).toEqual(['Add refunds', '2m', 'shop', '\u00a0· VS Code', '\u00a0· model unknown', 'Needs your permission'])
  expect(await placed({ entrypoint: 'claude-vscode' })).toBe('VS Code')
  expect(await placed({ entrypoint: 'claude-vscode', hostSessionId: 'vscode_1' })).toBe('VS Code')
  expect(await placed({ kind: 'bg' })).toBe('Background')
  expect(await placed({ entrypoint: 'claude-desktop' })).toBe('Desktop app')
  // What the desktop app can open is its own, and one this version doesn't know is still listed.
  expect(await placed({ kind: 'bg', hostSessionId: 'local_1' })).toBe('Desktop app')
  expect(await placed({ entrypoint: 'claude-somewhere' })).toBe('Another app')
  // With nothing to say where it runs, it stays in the groups.
  expect(await placed({ entrypoint: 7, kind: null })).toBeUndefined()
  expect(names(await texts())).toContain('shop')
  await placed({ entrypoint: 'claude-somewhere' })
  // Not waiting: its status is said, because no group's name says it.
  expect(await texts()).toEqual(expect.arrayContaining(['In another app · 1 ⌄', '\u00a0· Another app · idle']))

  // In the desktop app it is the other way around: its own sessions are in the groups, and the terminal's are not.
  files['1.json'] = session('s-1', { entrypoint: 'claude-desktop', hostSessionId: 'local_0' })
  files['3.json'] = session('o-wait', { cwd: '/work/shop', name: 'Add refunds', nameSource: 'auto', status: 'waiting', waitingFor: 'permission prompt' })
  files['4.json'] = session('o-busy', { status: 'waiting', entrypoint: 'claude-vscode' })
  files['5.json'] = session('o-win', { cwd: 'C:\\work\\win-app', entrypoint: 'claude-desktop', hostSessionId: 'local_5' })
  const swapped = await texts()
  expect(names(swapped.slice(0, swapped.indexOf('In Terminal and VS Code · 3 ·\u00a02\u00a0need\u00a0you ⌄')))).toEqual(['Idle', 'notes-web', 'win-app'])
  // With no title, the second line is where and in what state.
  expect(swapped.filter(text => PLACE.test(text)).sort()).toEqual(['Terminal · idle', 'VS Code', '\u00a0· Terminal'])
  // Pressed again, it closes, and a session file that is gone leaves its session where the board can't be wrong about it.
  delete files['2.json']
  const shut = await texts('board-elsewhere')
  expect(names(shut)).toEqual(['Idle', 'notes-web', 'win-app', 'docs-site'])
  expect(shut).toContain('In Terminal and VS Code · 2 ·\u00a02\u00a0need\u00a0you ›')
  files['1.json'] = session('s-1', {})
  files['2.json'] = session('s-2', { cwd: '/work/docs-site' })
  files['5.json'] = session('o-win', { cwd: 'C:\\work\\win-app' })
  // Below the rows is the one choice, and why a model is missing.
  expect(shown.at(-1)).toBe('Model unknown: that session runs without Peacock for Claude, or with another copy of it.')

  // One closes and another starts waiting: the next check-in shows it. None of it is saved.
  delete files['3.json']
  files['4.json'] = session('o-busy', { status: 'waiting', waitingFor: 'x\n'.repeat(5_000), statusUpdatedAt: 'soon' })
  await tick()
  const later = await texts()
  expect(names(later)).toEqual(['Needs you', 'plain', 'Idle', 'notes-web', 'win-app', 'docs-site'])
  expect(later.every(text => text.length <= 400)).toBe(true)
  expect([...store.keys()].filter(key => key.startsWith('session:')).sort()).toEqual(['session:s-1', 'session:s-2'])
  expect(JSON.stringify([...store.values()])).not.toMatch(/refunds|win-app/)
})

test('the board gives every group the same title, leads with the title, and says no title twice', async ($, on) => {
  const store = engine(on)
  const other = (id: string, name: string, more: object = {}) => store.set(`session:${id}`, { id, name, root: `/work/${name}`, color: '#c9661a', glyph: '▲', status: 'idle', at: 999_000, since: 990_000, ...more })
  const files: Record<string, string> = {}
  const title = (id: string, name: string) => { files[`${Object.keys(files).length + 10}.json`] = JSON.stringify({ sessionId: id, name, nameSource: 'user', startedAt: 1_000 }) }
  // The same words as the project's name, however they are written.
  other('one', 'deal-desk')
  title('one', ' Deal  Desk')
  other('two', 'my_app', { status: 'busy' })
  title('two', 'My-App')
  // Not the same.
  other('three', 'shop', { status: 'busy', canTell: true })
  title('three', 'Shop checkout')
  // Two in one project: one has a title of its own, so the other can do without.
  other('four', 'notes')
  title('four', 'Notes')
  other('five', 'notes')
  title('five', 'Add search')
  // Without its title, this one would look like the other.
  other('six', 'blog')
  title('six', 'BLOG')
  other('seven', 'blog')
  // Every one of these is on an older version.
  for (const name of ['a1', 'a2', 'a3', 'a4', 'a4', 'a5']) {
    other(`${name}-${store.size}`, name, { status: 'waiting' })
  }
  on('env.get', (_, e) => ({ value: (e as { name: string }).name === 'HOME' ? '/home/ada' : undefined }))
  on('fs.list', () => ({ value: Object.keys(files).map(name => ({ name, kind: 'file', size: 1, mtimeMs: 1, isLink: false })) }) as never)
  disk = path => files[path.slice(path.lastIndexOf('/') + 1)]
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('show activity'))
  const { board, texts } = await readBoard($)

  const heads = (await seen(board)).filter(node => /^(Needs you|Working|Idle) ·/.test(node.text))
  expect(heads.map(node => [node.text, node.props.bold === true, node.props.dimColor === true])).toEqual([['Needs you · 6 ⌄', false, true], ['Working · 2 ⌄', false, true], ['Idle · 6 ⌄', false, true]])

  // A title that only repeats the name is left out, and the name leads. Any other leads, with the name below it.
  expect(texts.filter(text => /^(deal.?desk|my.?app|blog)$/i.test(text.trim()))).toEqual(['my_app', 'blog', 'blog', 'deal-desk'])
  expect(texts[texts.indexOf('Add search') + 2]).toBe('notes')
  // Two of one project with no title are told apart by when they started, where that is known.
  expect(texts.filter(text => text.startsWith('started '))).toHaveLength(1)

  // Each row of a session that is behind says so itself, and no note below lists them.
  expect(texts.filter(text => text.endsWith('update Peacock')).length).toBeGreaterThan(1)
  expect(texts.filter(text => /reload-plugins/.test(text))).toEqual(['Update Peacock: type /reload-plugins in that session. If it still says so, follow Update in the README, then reload again.'])
  expect(texts.join()).not.toMatch(/every 15 seconds/)
  await board.unmount()
})

test('every built-in color stands out in light mode and in dark mode', () => {
  // The app's least forgiving surfaces: the darkest light one and the lightest dark one.
  const LIGHT = '#f9f9f7'
  const DARK = '#20201f'
  const part = (value: number) => {
    const v = value / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const light = (hex: string) => {
    const n = parseInt(hex.slice(1), 16)
    return 0.2126 * part((n >> 16) & 255) + 0.7152 * part((n >> 8) & 255) + 0.0722 * part(n & 255)
  }
  const contrast = (a: string, b: string) => {
    const [high, low] = [light(a), light(b)].sort((x, y) => y - x)
    return (high! + 0.05) / (low! + 0.05)
  }
  for (const [name, color] of Object.entries(COLORS)) {
    expect(contrast(color, LIGHT), `${name} on a light page`).toBeGreaterThanOrEqual(3)
    expect(contrast(color, DARK), `${name} on a dark page`).toBeGreaterThanOrEqual(3)
  }
})

test('a time is said in full for a screen reader', () => {
  expect(['just now', '1m', '5m', '1h', '23h', '1d', '12d'].map(elapsedWords)).toEqual(['just now', '1 minute', '5 minutes', '1 hour', '23 hours', '1 day', '12 days'])
})

test('a changed or removed color name leaves saved colors alone', async ($, on) => {
  const store = engine(on)
  // Scarlet as it was before it was removed.
  store.set('look:/work/notes-web', { color: '#ff3d00' })
  store.set('favorites', { fire: '#ff3d00' })
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  expect((await $.command.run(typed('status'))).text).toContain('Color: #ff3d00')
  expect(store.get('look:/work/notes-web')).toEqual({ color: '#ff3d00' })
  expect(store.get('favorites')).toEqual({ fire: '#ff3d00' })

  // Scarlet and amber are no longer names.
  for (const old of ['scarlet', 'amber']) {
    expect((await $.command.run(typed(`color ${old}`))).text).toContain(`doesn't know the color "${old}"`)
  }
  expect(store.get('look:/work/notes-web')).toEqual({ color: '#ff3d00' })
})

test('favorites keep their exact colors when the built-in colors change', async ($, on) => {
  const store = engine(on)
  // The old scarlet and amber, one of them saved under a name that used to be a built-in color.
  const mine = { fire: '#ff3d00', amber: '#b26a00' }
  store.set('favorites', mine)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  expect(store.get('favorites')).toEqual(mine)
  const list = (await $.command.run(typed('favorites'))).text
  expect(list).toContain('- `fire`: #ff3d00')
  expect(list).toContain('- `amber`: #b26a00')

  // Using one gives the project the old color, not the new shade.
  for (const [name, color] of Object.entries(mine)) {
    await $.command.run(typed(`favorite ${name}`))
    expect(store.get('look:/work/notes-web'), name).toEqual({ color })
  }
  expect(store.get('favorites')).toEqual(mine)
})

test('automatic colors have one slot for each color, and only a project in the second slot red had moves, to slate', () => {
  // The position each folder had in the list, with slate where scarlet and then red were.
  const was = ['red', 'orange', 'brown', 'green', 'teal', 'cyan', 'blue', 'indigo', 'purple', 'pink', 'slate', 'olive']
  expect([...was].sort()).toEqual(Object.keys(COLORS).sort())
  const seen = new Set<number>()
  for (let i = 0; i < 200; i += 1) {
    const root = `/work/project-${i}`
    let h = 2166136261
    for (const c of root) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
    const at = (h >>> 0) % 12
    seen.add(at)
    expect(autoLook(root).color, root).toBe(COLORS[was[at]!]!)
  }
  expect(seen.size).toBe(12)
})

test('pause is for every project, clear is for this one, and clear all asks first', async ($, on) => {
  const store = engine(on)
  // Automatic colors are on here: this is about a project that has a look without one being set.
  store.set('auto', true)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('blue'))
  await $.command.run(typed('favorite save work'))
  store.set('look:/work/other', { color: '#1f8a4c' })

  // Pause is every project and keeps each one's color; there is no one-project switch.
  expect((await $.command.run(typed('pause'))).text).toMatch(/in every project/)
  expect(store.get('off')).toBe(true)
  expect(store.get('look:/work/notes-web')).toEqual({ color: COLORS.blue })
  expect(painted.at(-1)).toBeNull()
  await $.command.run(typed('resume'))
  expect(painted.at(-1)).not.toBeNull()
  expect((await $.command.run(typed('pause here'))).text).toMatch(/doesn't know "pause here"/)
  expect(store.get('off')).toBe(false)

  // A no to the question leaves everything as it was.
  saysYes = false
  expect((await $.command.run(typed('clear all'))).text).toBe('Nothing was cleared.')
  expect((await $.command.run(typed('clear'))).text).toBe('Nothing was cleared.')
  expect((await $.command.run(typed('favorite remove work'))).text).toBe('Nothing was deleted.')
  expect(store.get('look:/work/notes-web')).toEqual({ color: COLORS.blue })
  expect(store.get('favorites')).toEqual({ work: COLORS.blue })
  expect(asks.slice(-3).map(question => question.split(' ')[0])).toEqual(['Clear', 'Forget', 'Delete'])

  // Clear forgets this project's color and icon, and leaves the shared settings.
  saysYes = true
  expect((await $.command.run(typed('clear'))).text).toMatch(/Everything you set for notes-web is forgotten/)
  expect(store.get('look:/work/notes-web')).toBeUndefined()
  expect(painted.at(-1)).not.toBeNull()
  expect(store.get('favorites')).toEqual({ work: COLORS.blue })
  expect((await $.command.run(typed('clear'))).text).toMatch(/nothing to clear/)

  // A yes clears every project's choices, the places and the favorites, and starts over with automatic colors, not paused.
  saysYes = true
  expect((await $.command.run(typed('clear all'))).text).toMatch(/Everything Peacock saved is cleared/)
  expect(store.get('look:/work/notes-web')).toBeUndefined()
  expect(store.get('look:/work/other')).toBeUndefined()
  expect(store.get('favorites')).toBeUndefined()
  expect(store.get('places')).toEqual(['accent', 'band', 'icon', 'border', 'no-nudges'])
  expect(store.has('off')).toBe(false)
  expect(painted.at(-1)).not.toBeNull()
})

test('where nothing draws, as through Remote Control, the board and the color list say so in plain words and where to go', async ($, on) => {
  engine(on)
  const slept: number[] = []
  on('clock.sleep', (_, e) => {
    slept.push((e as { ms: number }).ms)

    return { value: undefined } as never
  })
  surfaces = []
  await $.session.start({ cwd: '/work/notes-web', surface: null, isInteractive: false })
  notPlaced = 'no-surface: no surface is attached ($.session.surfaces() is empty)'
  for (const word of ['board', 'pick']) {
    const { text } = await $.command.run(typed(word))
    expect(text).toMatch(/^This session can't show the (board|color list) right now\. .*Remote Control/)
    expect(text).toContain(`If it just opened, type /peacock ${word} again.`)
    expect(text).not.toMatch(/surface|\$/)
  }
  expect((await $.command.run(typed('pick'))).text).toMatch(/Or type a color's name after \/peacock: red, .*slate\.$/)

  // It waited a few seconds for a window each time, and no longer.
  expect(slept.reduce((sum, ms) => sum + ms, 0)).toBe(3 * 3_000)
  slept.length = 0

  // Any other reason still shows as Claude Code gives it.
  notPlaced = 'the terminal is 60 columns wide and a pane needs 110'
  expect((await $.command.run(typed('board'))).text).toBe('The board could not be shown here: the terminal is 60 columns wide and a pane needs 110.')
  // No window would change that one, so it isn't waited for.
  expect(slept).toEqual([])
})

test('the first command of a session waits for the app\'s window, and then opens the board', async ($, on) => {
  engine(on)
  let sleeps = 0
  let joinsAt = 3
  on('clock.sleep', () => {
    sleeps += 1

    if (sleeps >= joinsAt) {
      surfaces = ['desktop']
      notPlaced = undefined
    }

    return { value: undefined } as never
  })
  await $.session.start({ cwd: '/work/notes-web', surface: null, isInteractive: true })
  for (const [word, at] of [['board', 3], ['pick', 25]] as const) {
    notPlaced = 'no-surface: no surface is attached ($.session.surfaces() is empty)'
    surfaces = []
    sleeps = 0
    joinsAt = at
    expect((await $.command.run(typed(word))).text).toMatch(/ready in the side panel/)
    expect(sleeps).toBe(at)
  }
})

test('a script that asks for the board gets its answer at once', async ($, on) => {
  engine(on)
  let sleeps = 0
  on('clock.sleep', () => {
    sleeps += 1

    return { value: undefined } as never
  })
  surfaces = []
  on('env.get', (_, e) => ({ value: (e as { name: string }).name === 'CLAUDE_CODE_ENTRYPOINT' ? 'sdk-cli' : undefined }) as never)
  await $.session.start({ cwd: '/work/notes-web', surface: null, isInteractive: false })
  notPlaced = 'no-surface: no surface is attached ($.session.surfaces() is empty)'
  expect((await $.command.run(typed('board'))).text).toMatch(/^This session can't show the board/)
  expect(sleeps).toBe(0)
})

test('a typed hex works with or without its #, and a word that is no color does not', () => {
  for (const text of ['b5179e', '#b5179e', ' B5179E ', '#B5179e']) {
    expect(typedColor(text), text).toBe('#b5179e')
  }
  expect(typedColor('123456')).toBe('#123456')
  expect(typedColor('Brown')).toBe(COLORS.brown)

  for (const text of ['', '#', 'add', '#fff', 'b5179', 'b5179e0', '##b5179e', 'b5179g', '#b5 179e', 'constructor']) {
    expect(typedColor(text), text).toBeUndefined()
  }
  // A saved color always has its #. One without is damaged, and would draw nothing.
  expect(parseColor('b5179e')).toBeUndefined()
})

test('every color in the grid stands out in both modes, once, and the built-in ones are there', () => {
  const all = SHADES.flat()
  expect(all.length).toBe(84)
  expect(new Set(all).size).toBe(84)

  for (const color of all) {
    expect(parseColor(color), color).toBe(color)
    // The darkest light page and the lightest dark one the app has.
    expect(contrast(color, '#f9f9f7'), color).toBeGreaterThanOrEqual(3)
    expect(contrast(color, '#20201f'), color).toBeGreaterThanOrEqual(3)
  }
  expect(Object.values(COLORS).filter(color => !all.includes(color))).toEqual([])
})

test('the closest color shows in both modes and keeps its hue, and one that shows already is left alone', () => {
  const hue = (hex: string): number => {
    const [r, g, b] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16)) as [number, number, number]

    return (Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) * 180) / Math.PI
  }
  expect(goneIn('#ffff00')).toBe('light')
  expect(goneIn('#000080')).toBe('dark')
  expect(closest('#ffff00')).toBe('#d3d317')

  const parts = ['00', '55', 'aa', 'ff']
  for (const color of parts.flatMap(r => parts.flatMap(g => parts.map(b => `#${r}${g}${b}`)))) {
    const near = closest(color)
    expect(goneIn(near), `${color} gives ${near}`).toBeUndefined()

    if (goneIn(color) === undefined) {
      expect(near).toBe(color)
    } else if (!/^#(..)\1\1$/.test(color)) {
      const turn = Math.abs(hue(near) - hue(color))
      expect(Math.min(turn, 360 - turn), `${color} gives ${near}`).toBeLessThan(25)
    }
  }
  // Nothing Peacock for Claude picks by itself needs the question.
  for (let at = 0; at < 300; at += 1) {
    const color = surpriseColor('#2f6fd0', () => (at * 0.618034 + 0.31 * (at % 7)) % 1)
    expect(goneIn(color), color).toBeUndefined()
  }
  expect(Object.values(COLORS).filter(color => goneIn(color) !== undefined)).toEqual([])
  expect(PAGES.light).toBe('#f9f9f7')
})

test('a typed color that nearly disappears is asked about: the closest, their own, or no change', async ($, on) => {
  const store = engine(on)
  // The app's window joins at the third look.
  let sleeps = 0
  on('clock.sleep', () => {
    sleeps += 1
    surfaces = sleeps === 3 ? ['desktop'] : surfaces

    return { value: undefined } as never
  })
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const color = () => (store.get('look:/work/notes-web') as { color?: string } | undefined)?.color
  asks.length = 0

  // One that shows is used without a question, with no # too.
  expect((await $.command.run(typed('b5179e'))).text).toContain('notes-web is now #b5179e.')
  expect(color()).toBe('#b5179e')
  expect(asks).toEqual([])

  saysYes = false
  expect((await $.command.run(typed('ffff00'))).text).toBe('Nothing changed: notes-web is still #b5179e.')
  expect(asks).toEqual(['#ffff00 is very hard to see in light mode. Use #d3d317, the closest color that shows in both?'])
  expect(color()).toBe('#b5179e')

  saysYes = true
  expect((await $.command.run(typed('color #FFFF00'))).text).toContain('notes-web is now #d3d317.')
  expect(color()).toBe('#d3d317')

  choice = 1
  expect((await $.command.run(typed('#ffff00'))).text).toContain('notes-web is now #ffff00.')
  expect(color()).toBe('#ffff00')
  // They settled that one, so typing it again doesn't ask again.
  await $.command.run(typed('#ffff00'))
  expect(asks.length).toBe(3)

  // Another color typed in place of a choice is used, and asked about too when it needs it.
  typedInstead = ['B5179E']
  expect((await $.command.run(typed('ffffff'))).text).toContain('notes-web is now #b5179e.')
  typedInstead = ['000080', 'teal']
  expect((await $.command.run(typed('ffffff'))).text).toContain('notes-web is now #0a7c74.')
  typedInstead = ['nicer']
  expect((await $.command.run(typed('ffffff'))).text).toBe('Nothing changed: notes-web is still #0a7c74. Peacock doesn\'t know the color "nicer".')
  asks.length = 0

  // The window joins a moment after the session starts: the question waits for it.
  surfaces = []
  choice = 0
  expect((await $.command.run(typed('ffff00'))).text).toContain('notes-web is now #d3d317.')
  expect([sleeps, asks.length]).toEqual([3, 1])
  asks.length = 0

  // Nobody to ask: their color is used, and the reply says what is wrong with it.
  surfaces = []
  expect((await $.command.run(typed('000080'))).text).toContain('notes-web is now #000080. It is very hard to see in dark mode: #153ca1 is the closest that shows in both.')
  expect(asks).toEqual([])
})

test('the color list has only colors that show in both modes, and says which each one is', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('teal'))
  const color = () => (store.get('look:/work/notes-web') as { color?: string }).color
  const before = closed.length
  asks.length = 0

  for (const surface of ['desktop', 'terminal', 'vscode', 'mobile'] as const) {
    await $.command.run(typed('teal'))
    await $.command.run(typed('pick'))
    const pane = await $.ui.mount({ ...PANE, requestId: 'peacock-colors', surface })
    // No box for any other: the command takes those, and asks about one that nearly disappears.
    expect(await pane.findAll({ type: 'Input' }), surface).toEqual([])
    expect(await pane.find({ type: 'Text', text: /Hard to see/ })).toBeUndefined()
    // Each color says which it is, also where only a dot is drawn.
    expect((await pane.find({ key: `shade-${COLORS.slate}` }))?.props.label, surface).toBe('slate (#64748b)')
    expect((await pane.find({ key: `shade-${SHADES[6]![0]}` }))?.props.label, surface).toBe(SHADES[6]![0])
    await pane.press({ key: `shade-${SHADES[6]![0]}` })
    expect(color()).toBe(SHADES[6]![0])
    await pane.unmount()
  }
  // It never asks, and stays open through every pick.
  expect(asks).toEqual([])
  expect(closed.length).toBe(before)
})

test('the color list shows every color at once, and says the same before and after a click', async ($, on) => {
  const store = engine(on)
  on('session.version', () => ({ value: { version: '2.1.358', base: '2.1.358' } }) as never)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const names = Object.keys(COLORS).map(name => `pick-name-${name}`)
  const grid = SHADES.flat().map(color => `shade-${color}`)

  for (const surface of ['desktop', 'terminal', 'vscode', 'mobile'] as const) {
    // A color that is in none of the rows is said at the top, and nothing is ticked.
    await $.command.run(typed('#b5179e'))
    await $.command.run(typed('pick'))
    const pane = await $.ui.mount({ ...PANE, requestId: 'peacock-colors', surface })
    const keys = async () => (await pane.findAll({ type: 'Button' })).map(node => node.key)
    const says = (text: string | RegExp) => pane.find({ type: 'Text', text })
    // No favorites yet, so nothing stands for them.
    expect(await keys(), surface).toEqual([...names, ...grid])
    expect(await says('Your favorites')).toBeUndefined()
    expect(JSON.stringify(await pane.drawn())).not.toContain('✓')
    expect(await says(/^(■ )?#b5179e$/)).toBeDefined()
    expect(await says('Your color saves when you click it.')).toBeDefined()

    await pane.press({ key: 'pick-name-red' })
    expect(await says('Your color saves when you click it.'), surface).toBeDefined()
    expect((await pane.findAll({ type: 'Text', text: /^(■ )?red \(/ })).some(node => node.props.dimColor !== true), surface).toBe(true)
    await pane.press({ key: `shade-${COLORS.slate}` })
    expect((store.get('look:/work/notes-web') as { color: string }).color).toBe(COLORS.slate)

    // Favorites go between the two, by name.
    await $.command.run(typed('favorite save mine'))
    expect(await keys(), surface).toEqual([...names, 'pick-Your favorites-mine', ...grid])
    expect(await says(/^(■ )?mine( ✓)?$/), surface).toBeDefined()
    await $.command.run(typed('favorite remove mine'))
    // Only the app lacks the built-in names in sight: it has a pointer, and a phone may not.
    expect((await says(/^■ teal$/)) === undefined, surface).toBe(surface === 'desktop')
    await pane.unmount()
  }
})

test('the color list says when a click was not saved', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('pick'))
  const pane = await $.ui.mount({ ...PANE, requestId: 'peacock-colors', surface: 'desktop' })
  const says = (text: string | RegExp) => pane.find({ type: 'Text', text })

  await pane.press({ key: 'pick-name-red' })
  expect(toasts).toEqual([])
  trouble = (call, key) => (call === 'set' && key.startsWith('look:') ? BUSY : undefined)
  await pane.press({ key: 'pick-name-blue' })
  expect(toasts).toEqual(["Couldn't save blue. Try again."])
  expect((store.get('look:/work/notes-web') as { color: string }).color).toBe(COLORS.red)
  trouble = () => undefined
  await pane.press({ key: 'pick-name-blue' })
  expect(toasts).toHaveLength(1)
  expect((store.get('look:/work/notes-web') as { color: string }).color).toBe(COLORS.blue)

  await pane.unmount()
})

test('a first pick is used and not called unsaved when only the line on how to pick could not be put away', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  store.set('start', true)
  const pane = await $.ui.mount({ ...PANE, requestId: 'peacock-colors', surface: 'desktop' })
  trouble = (call, key) => (call === 'set' && key === 'start' ? BUSY : undefined)
  await pane.press({ key: 'pick-name-blue' })
  expect(toasts).toEqual([])
  expect((store.get('look:/work/notes-web') as { color: string }).color).toBe(COLORS.blue)
  expect(JSON.stringify(painted.at(-1))).toContain(COLORS.blue)
  expect(store.get('start')).toBe(true)
  // The next pick puts the line away.
  trouble = () => undefined
  await pane.press({ key: 'pick-name-red' })
  expect(store.get('start')).toBe(false)
  await pane.unmount()
})

test('the tick in the color list stands out on every color, a pale favorite too', () => {
  for (const color of [...SHADES.flat(), ...Object.values(COLORS), '#ffff00', '#ffffff', '#000080', '#000000', '#d3d317']) {
    const tick = /stroke="(#[0-9a-f]{6})"/.exec(tileSvg(color, 32, true))?.[1]
    expect(contrast(tick!, color), color).toBeGreaterThanOrEqual(3)
  }
  for (const color of SHADES.flat()) expect(tileSvg(color, 32, true)).toContain('#ffffff')
  expect(tileSvg('#ffff00', 32, false)).not.toContain('stroke')
})

test('a favorite with a very long name is cut at the edge of the color list, and its label has all of it', async ($, on) => {
  const store = engine(on)
  on('session.version', () => ({ value: { version: '2.1.358', base: '2.1.358' } }) as never)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const long = 'the very long name of a client who pays well'
  store.set('favorites', { [long]: '#b5179e', sun: '#ffff00' })
  const pane = await $.ui.mount({ ...PANE, props: { ...PANE.props, bodyColumns: 30 }, requestId: 'peacock-colors', surface: 'desktop' })
  const drawn = JSON.stringify(await pane.drawn())
  expect(drawn).toContain('"wrap":"truncate-end"')
  expect(drawn).toContain(`"label":"${long}"`)
  await pane.press({ key: `pick-Your favorites-${long}` })
  expect((store.get('look:/work/notes-web') as { color: string }).color).toBe('#b5179e')
  await pane.unmount()
})

test('a color settled while the app moves the session is saved for the project', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  movedFrom = '/home/me/.claude/spares/spare-Ab12Cd'
  whileAsked = () => {
    movedFrom = undefined
  }
  const reply = (await $.command.run(typed('ffff00'))).text
  whileAsked = () => {}
  expect(reply).toMatch(/notes-web is now #d3d317/)
  expect((store.get('look:/work/notes-web') as { color: string }).color).toBe('#d3d317')
  expect([...store.keys()].some(key => key.startsWith('look:/home/me'))).toBe(false)
})

test('a favorite does not take the name of a named color', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  // One an older version saved still works, and can be removed.
  store.set('favorites', { teal: '#123456' })
  await $.command.run(typed('#b5179e'))
  expect((await $.command.run(typed('favorite save Teal'))).text).toMatch(/teal is a named color already/)
  expect(store.get('favorites')).toEqual({ teal: '#123456' })
  await $.command.run(typed('favorite teal'))
  expect((store.get('look:/work/notes-web') as { color: string }).color).toBe('#123456')
  await $.command.run(typed('favorite remove teal'))
  expect(store.get('favorites')).toEqual({})
})

test('in the app the grid is squares, twelve across, in any width of panel', async ($, on) => {
  engine(on)
  on('session.version', () => ({ value: { version: '2.1.358', base: '2.1.358' } }) as never)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('teal'))

  await $.command.run(typed('favorite save mine'))

  for (const bodyColumns of [0, 20, 31, 42, 49, 120]) {
    const pane = await $.ui.mount({ ...PANE, props: { ...PANE.props, bodyColumns }, requestId: 'peacock-colors', surface: 'desktop' })
    // The app shrinks a row to fit only when nothing in it has a width of its own, and it grows no wider than the drawing.
    const rows = (await pane.findAll({ type: 'Box' })).filter(node => String(node.key ?? '').startsWith('row-'))
    expect(rows.length).toBe(8)
    for (const row of rows) expect(row.props.flexWrap).toBe('nowrap')
    const over = (await pane.findAll({ type: 'Box' })).filter(node => String(node.key ?? '').startsWith('over-'))
    expect(over.length).toBe(96)
    for (const node of over) expect([node.props.flexShrink, node.props.minWidth]).toEqual([1, 0])
    const pictures = (await pane.findAll({ type: 'Svg' })).map(node => node.props as { source: string; width?: number; height?: number })
    const tiles = pictures.filter(({ width }) => width === undefined)
    expect(tiles.length).toBe(96)
    for (const { source, height } of tiles) {
      expect(height).toBeUndefined()
      expect(source).toContain('width="32" height="32"')
    }
    for (const { width, height } of pictures) expect(width).toBe(height)
    await pane.unmount()
  }
})

test('the tabs of the board and the color list say what each one is', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  for (const words of ['board', 'b', 'pick', 'color', 'c']) await $.command.run(typed(words))
  expect(tabs).toEqual(['Board', 'Board', 'Colors', 'Colors', 'Colors'])
})

test('/peacock pick lists the built-in colors and the favorites to click', async ($, on) => {
  const store = engine(on)
  // Beneath the mod: it hears a command only when the mod's own hook didn't answer it.
  let selfRun = 0
  on('command.run', () => {
    selfRun += 1

    return { text: '' }
  })
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const color = (): string => (store.get('look:/work/notes-web') as { color: string }).color
  await $.command.run(typed('color #7a4fd6'))
  await $.command.run(typed('favorite save work'))

  expect((await $.command.run(typed('pick'))).text).toMatch(/color list is ready/)
  const pane = await $.ui.mount({ ...PANE, requestId: 'peacock-colors', surface: 'desktop' })
  const said = async () => (await pane.findAll({ type: 'Text', text: /^(■ )?([a-z]+ \()?#[0-9a-f]{6}\)?$/ })).filter(node => node.props.dimColor !== true).map(node => node.text).join('')
  const before = logs.length
  await pane.press({ key: `shade-${COLORS.green}` })
  expect(color()).toBe(COLORS.green)
  // The list says so itself, stays open to try another, and adds nothing to the chat.
  expect(await said()).toContain(`green (${COLORS.green})`)
  expect(logs.length).toBe(before)
  expect(selfRun).toBe(0)
  expect(closed).not.toContain('peacock-colors')
  await pane.press({ key: 'pick-Your favorites-work' })
  expect(color()).toBe('#7a4fd6')
  expect(await said()).toContain('#7a4fd6')
  await pane.unmount()
})

test('pointing at a color in the list shows its name or hex value, in a row kept free for it', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })

  for (const surface of ['desktop', 'terminal', 'vscode', 'mobile'] as const) {
    const pane = await $.ui.mount({ ...PANE, requestId: 'peacock-colors', surface })
    const drawn = JSON.stringify(await pane.drawn())

    for (const color of SHADES.flat()) {
      // The color and its line share a hover, so the pointer on one shows the other.
      expect(drawn.split(`"scope":"shade-${color}"`).length - 1, color).toBe(2)
      const name = Object.keys(COLORS).find(one => COLORS[one] === color)
      const over = await pane.find({ key: `over-shade-${color}` })
      const line = await pane.find({ key: `name-shade-${color}` })
      expect(over, color).toBeDefined()
      expect(line?.props.display, color).toBe('none')
      expect(line?.props.position, color).toBe('absolute')
      expect(line?.text, color).toBe(name === undefined ? color : `${name} (${color})`)
    }
    await pane.unmount()
  }
})

test('in the app, pointing at a named color shows its name beside the heading', async ($, on) => {
  engine(on)
  on('session.version', () => ({ value: { version: '2.1.358', base: '2.1.358' } }) as never)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const pane = await $.ui.mount({ ...PANE, requestId: 'peacock-colors', surface: 'desktop' })
  const drawn = JSON.stringify(await pane.drawn())

  for (const [name, color] of Object.entries(COLORS)) {
    // The square, the line around it and the name light up together, and not the same color in the grid.
    expect(drawn.split(`"scope":"pick-name-${name}"`).length - 1, name).toBe(3)
    expect((await pane.find({ key: `name-pick-name-${name}` }))?.text).toBe(`${name} (${color})`)
    expect((await pane.find({ key: `pick-name-${name}` }))?.props.label).toMatch(new RegExp(`^${name} \\(${color}\\)`))
  }
  await pane.unmount()
})

test('the color list has each built-in color by name, and a click uses it', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })

  for (const surface of ['desktop', 'terminal', 'vscode', 'mobile'] as const) {
    const pane = await $.ui.mount({ ...PANE, requestId: 'peacock-colors', surface })
    for (const [name, color] of Object.entries(COLORS)) {
      await pane.press({ key: `pick-name-${name}` })
      expect((store.get('look:/work/notes-web') as { color: string }).color, name).toBe(color)
      // The tick is on this one alone, in the grid and in the names, and the top says which it is.
      const shown = (await pane.findAll({ type: 'Text', text: `${surface === 'desktop' ? '' : '■ '}${name} (${color})` })).filter(node => node.props.dimColor !== true)
      expect(shown.length, `${name} on ${surface}`).toBe(1)
      const ticked = (await pane.findAll({ type: 'Button' })).filter(node => JSON.stringify(node).includes('✓')).map(node => node.key)
      expect(ticked, name).toEqual([`pick-name-${name}`, `shade-${color}`])
    }
    await pane.unmount()
  }
})

test('of several colors clicked quickly, the last one is used, painted and shown', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const pane = await $.ui.mount({ ...PANE, requestId: 'peacock-colors', surface: 'desktop' })
  for (const order of [['green', 'red', 'blue'], ['blue', 'green'], ['red', 'red', 'olive', 'teal']]) {
    await Promise.all(order.map(name => pane.press({ key: `pick-name-${name}` })))
    const color = COLORS[order.at(-1)!]
    expect((store.get('look:/work/notes-web') as { color: string }).color).toBe(color)
    expect(JSON.stringify(painted.at(-1))).toContain(color)
    expect((await pane.find({ key: `shade-${color}` }))?.props.label).toMatch(/✓$/)
  }
  expect(closed).not.toContain('peacock-colors')
  await pane.unmount()
})

test('the color list says why a pick does not show, while paused or with every color place off', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('teal'))
  const pane = await $.ui.mount({ ...PANE, requestId: 'peacock-colors', surface: 'desktop' })
  const why = async () => (await pane.findAll({ type: 'Text', text: /is paused|places? that shows? a color is off/ })).map(node => node.text).join('')
  expect(await why()).toBe('')
  await $.command.run(typed('pause'))
  await pane.press({ key: 'pick-name-red' })
  expect(await why()).toMatch(/is paused.*\/peacock resume/)
  await $.command.run(typed('resume'))
  await pane.press({ key: 'pick-name-blue' })
  expect(await why()).toBe('')
  for (const place of ['accent', 'band', 'messages', 'border', 'headings', 'tools', 'backdrop', 'pet']) {
    await $.command.run(typed(`hide ${place}`))
  }
  await pane.press({ key: 'pick-name-red' })
  expect(await why()).toMatch(/\/peacock show accent/)
  await pane.unmount()
})

test('an open color list follows favorites and the color, changed here or in another session', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('#7a4fd6'))
  const pane = await $.ui.mount({ ...PANE, requestId: 'peacock-colors', surface: 'desktop' })
  const row = (key: string) => pane.find({ key: key.startsWith('#') ? `shade-${key}` : `pick-${key}` })
  const isTicked = async (key: string): Promise<boolean> => JSON.stringify(await row(key)).includes('✓')

  // Saved here. It holds the color in use, so it has the tick.
  await $.command.run(typed('favorite save new'))
  expect(await row('Your favorites-new')).toBeDefined()
  expect(await pane.find({ type: 'Text', text: 'Your favorites' })).toBeDefined()
  expect(await isTicked('Your favorites-new')).toBe(true)

  // The project's color changes: the tick moves.
  await $.command.run(typed('green'))
  expect(await isTicked(COLORS.green!)).toBe(true)
  expect(await isTicked('Your favorites-new')).toBe(false)

  // Replaced here, under the same name: it takes the new color, and the tick with it.
  await $.command.run(typed('favorite save new'))
  expect(await isTicked('Your favorites-new')).toBe(true)

  // A no to the question leaves it, and a yes takes it out.
  saysYes = false
  await $.command.run(typed('favorite remove new'))
  expect(await row('Your favorites-new')).toBeDefined()
  saysYes = true
  await $.command.run(typed('favorite remove new'))
  expect(await row('Your favorites-new')).toBeUndefined()

  // Another session saves, replaces and removes one, then changes the color: each shows at the next check-in.
  store.set('favorites', { theirs: '#123456' })
  await tick()
  expect(await row('Your favorites-theirs')).toBeDefined()
  expect(await isTicked('Your favorites-theirs')).toBe(false)
  store.set('favorites', { theirs: COLORS.green })
  await tick()
  expect(await isTicked('Your favorites-theirs')).toBe(true)
  store.set('look:/work/notes-web', { color: COLORS.blue })
  await tick()
  expect(await isTicked(COLORS.blue!)).toBe(true)
  expect(await isTicked('Your favorites-theirs')).toBe(false)
  store.delete('favorites')
  await tick()
  expect(await row('Your favorites-theirs')).toBeUndefined()

  // Another session changes the one a question here is about: nothing is deleted, and the list shows what it holds now.
  await $.command.run(typed('favorite save new'))
  expect(await isTicked('Your favorites-new')).toBe(true)
  whileAsked = () => store.set('favorites', { new: '#654321' })
  expect((await $.command.run(typed('favorite remove new'))).text).toMatch(/Nothing was deleted: another session/)
  whileAsked = () => {}
  expect(await isTicked('Your favorites-new')).toBe(false)

  // Cleared, the project has no color, so nothing has the tick.
  await $.command.run(typed('clear'))
  expect(await isTicked(COLORS.blue!)).toBe(false)
  await $.command.run(typed('clear all'))
  expect(await row('Your favorites-new')).toBeUndefined()
  await pane.unmount()
})

test('a favorite saved or removed while paused leaves Peacock paused, and the check-in settles after it', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('green'))
  await $.command.run(typed('pause'))
  const pane = await $.ui.mount({ ...PANE, requestId: 'peacock-colors', surface: 'desktop' })
  await $.command.run(typed('favorite save new'))
  expect(await pane.find({ key: 'pick-Your favorites-new' })).toBeDefined()
  expect(painted.at(-1)).toBeNull()
  expect(store.get('off')).toBe(true)
  // Nothing changed since, so the check-in paints nothing again.
  const before = painted.length
  await tick()
  await tick()
  expect(painted.length).toBe(before)
  await pane.unmount()
})

test('a mistyped word gets a did-you-mean hint', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const said = async (args: string): Promise<string> => (await $.command.run(typed(args))).text ?? ''

  expect(await said('pic')).toMatch(/doesn't know "pic"\. Did you mean \/peacock pick\?/)
  expect(await said('bord')).toMatch(/Did you mean \/peacock board\?/)
  expect(await said('sho messages')).toMatch(/Did you mean \/peacock show messages\?/)
  expect(await said('purpel')).toMatch(/Did you mean \/peacock purple\?/)
  expect(await said('color gren')).toMatch(/Did you mean \/peacock color green\?/)
  expect(await said('show mesages')).toMatch(/Did you mean \/peacock show messages\?/)
  // Nothing close: the whole list, as before.
  expect(await said('zzzz')).toMatch(/doesn't know "zzzz"\.\n\nDefault means how a new install starts\. A single letter is a shortcut: `\/peacock b` is `\/peacock board`\.\n\n\*\*Color\*\*/)
})

test('a change made in another session is picked up at the next 15-second check', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('blue'))
  const light = (): Record<string, string> => (painted.at(-1) as { colors: { inputs: { light: Record<string, string> } } }).colors.inputs.light
  const count = painted.length

  // Nothing changed: the check draws nothing new.
  await tick()
  expect(painted.length).toBe(count)

  // Another session in this project chose green.
  store.set('look:/work/notes-web', { color: COLORS.green })
  await tick()
  expect(light()['role-accent-450']).toBe(COLORS.green)

  // Another session turned Peacock off, then on.
  store.set('off', true)
  await tick()
  expect(painted.at(-1)).toBeNull()
  store.set('off', false)
  await tick()
  expect(light()['role-accent-450']).toBe(COLORS.green)
})

test('a reply that names a color shows a dot in that color', async ($, on) => {
  engine(on)
  // A pale or dark color is asked about, and kept here.
  choice = 1
  on('ui.render', { component: 'CommandOutput' }, (_, e) => ({ type: 'Text', props: {}, children: [(e.props as { text: string }).text] }) as never)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const row = async (args: string) => {
    const { text } = await $.command.run(typed(args))

    return $.ui.mount({ plugin: 'peacock', component: 'CommandOutput', props: { command: 'peacock', args, text, isErrored: false }, surface: 'desktop' } as never)
  }

  // A reply the status follows has one dot, the status's own, beside the hex.
  const chosen = await row('green')
  expect((await chosen.findAll({ type: 'Text', text: '●' })).length).toBe(1)
  expect((await chosen.find({ type: 'Text', text: '●' }))?.props.color).toBe(COLORS.green)
  await chosen.unmount()

  // A reply with no status after it keeps its dot.
  const kept = await row('favorite save leaf')
  expect((await kept.find({ type: 'Text', text: '●' }))?.props.color).toBe(COLORS.green)
  await kept.unmount()

  // The status shows a dot in the color beside its hex, and draws its lines itself.
  const status = await row('status')
  expect((await status.find({ type: 'Text', text: '●' }))?.props.color).toBe(COLORS.green)
  // The mod's name in front of a reply is dropped, with or without the status.
  const named = await $.ui.mount({ plugin: 'peacock', component: 'CommandOutput', props: { command: 'peacock', args: 'status', text: `peacock: ${(await $.command.run(typed('status'))).text}`, isErrored: false }, surface: 'desktop' } as never)
  expect(await named.find({ text: 'peacock:' } as never)).toBeFalsy()
  await named.unmount()
  const plain = await $.ui.mount({ plugin: 'peacock', component: 'CommandOutput', props: { command: 'peacock', args: 'help', text: `peacock: ${(await $.command.run(typed('help'))).text}`, isErrored: false }, surface: 'desktop' } as never)
  expect(await plain.find({ text: 'peacock:' } as never)).toBeFalsy()
  expect(await plain.find({ text: '/peacock pick' } as never)).toBeTruthy()
  await plain.unmount()

  // The title is plain until the headings place is on, then takes the project's color.
  expect((await status.find({ type: 'Text', text: 'Peacock status' }))?.props.color).toBeUndefined()
  const titled = await row('show headings')
  expect(await drawsIn(titled, COLORS.green, 'Peacock status')).toBe(true)
  await titled.unmount()
  // A color too pale to read on the light page gets a darker shade of it in the title; its dot stays exact.
  await $.command.run(typed('color #ffff00'))
  const pale = await row('status')
  expect(await drawsIn(pale, '#ffff00', 'Peacock status')).toBe(true)
  expect((await pale.find({ type: 'Text', text: '●' }))?.props.color).toBe('#ffff00')
  await pale.unmount()
  await $.command.run(typed('green'))
  await $.command.run(typed('hide headings'))
  expect((await status.find({ type: 'Text', text: '★' }))?.props.color).toBe(COLORS.green)
  expect(await status.find({ type: 'Text', text: `green (${COLORS.green})` })).toBeDefined()
  expect(await status.find({ type: 'Text', text: 'On' })).toBeDefined()
  expect(await status.find({ type: 'Text', text: 'accent, band, icon' })).toBeDefined()
  await status.unmount()

  // Help and a mistyped color name colors only as examples, so they get no dot.
  const help = await row('help')
  expect(await help.find({ type: 'Text', text: '●' })).toBeUndefined()
  await help.unmount()
  const wrong = await row('color nope')
  expect(await wrong.find({ type: 'Text', text: '●' })).toBeUndefined()
  await wrong.unmount()
})

test('an old status keeps what it said, and its title follows the color and the headings place', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('green'))
  const { text } = await $.command.run(typed('show headings'))
  const old = await $.ui.mount({ plugin: 'peacock', component: 'CommandOutput', props: { command: 'peacock', args: 'show headings', text, isErrored: false }, surface: 'desktop' } as never)
  // The title's color: the one of these it is in, or none.
  const TITLES = [COLORS.green!, '#b42581', '#ffff00', '#21b59d', '#c9661a']
  const titleOf = async (ui: typeof old) => {
    const ink = (await seen(ui)).find(node => node.text === 'Peacock status')?.props.color

    return ink === undefined ? undefined : TITLES.find(color => isInk(ink, color)) ?? ink
  }
  const title = () => titleOf(old)
  // The title a status printed now has.
  const newest = async () => {
    const { text: now } = await $.command.run(typed('status'))
    const fresh = await $.ui.mount({ plugin: 'peacock', component: 'CommandOutput', props: { command: 'peacock', args: 'status', text: now, isErrored: false }, surface: 'desktop' } as never)
    const color = await titleOf(fresh)
    await fresh.unmount()

    return color
  }
  const kept = async () => {
    expect((await old.find({ type: 'Text', text: '●' }))?.props.color).toBe(COLORS.green)
    expect(await old.find({ type: 'Text', text: `green (${COLORS.green})` })).toBeDefined()
  }
  expect(await title()).toBe(COLORS.green)

  await $.command.run(typed('color #b42581'))
  const pink = await title()
  expect(pink).toBe('#b42581')
  expect(pink).toBe(await newest())
  await kept()

  // Too pale to read in light mode, and kept all the same: shades of the new color.
  choice = 1
  await $.command.run(typed('color #ffff00'))
  choice = 0
  expect(await title()).toBe('#ffff00')

  await $.command.run(typed('color #21b59d'))
  const teal = await title()
  expect(teal).toBe(await newest())
  expect(teal).not.toBe(pink)
  await $.command.run(typed('hide headings'))
  expect(await title()).toBeUndefined()
  await $.command.run(typed('show headings'))
  expect(await title()).toBe(teal)
  await $.command.run(typed('pause'))
  expect(await title()).toBeUndefined()
  await $.command.run(typed('resume'))
  expect(await title()).toBe(teal)
  await $.command.run(typed('clear'))
  expect(await title()).toBeUndefined()
  await kept()

  // Changed in another session: the title follows at this one's next check.
  store.set('look:/work/notes-web', { color: '#c9661a' })
  await tick()
  expect(await title()).toBe(await newest())
  expect(await title()).toBeDefined()
  expect(await title()).not.toBe(teal)
  await kept()

  // A damaged color reads as none.
  store.set('look:/work/notes-web', { color: 42 })
  await tick()
  expect(await title()).toBeUndefined()
  await kept()
  await old.unmount()
})

test('headings and tools take a color given for each mode, and are off until shown', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('green'))
  const style = (): Record<string, { color: string }> | undefined => (painted.at(-1) as { style?: Record<string, { color: string }> }).style
  expect(style()).toBeUndefined()

  expect((await $.command.run(typed('show headings tools'))).text).toMatch(/Turned on headings, tools/)
  expect(store.get('places')).toEqual(['accent', 'band', 'icon', 'headings', 'tools', 'no-nudges'])
  // Both read a color given for each mode, so each mode gets a readable shade.
  expect(style()).toEqual({ Heading: { color: 'text-user-message' }, ToolUse: { color: 'text-user-message' }, UserMessage: { color: 'text-primary' } })

  await $.command.run(typed('hide tools'))
  expect(style()).toEqual({ Heading: { color: 'text-user-message' }, UserMessage: { color: 'text-primary' } })

  // Tools alone still get the per-mode color.
  await $.command.run(typed('hide headings'))
  await $.command.run(typed('show tools'))
  expect(style()).toEqual({ ToolUse: { color: 'text-user-message' }, UserMessage: { color: 'text-primary' } })
})

test('over a backdrop or a pet, headings and tool rows keep their color on a solid fill, and lose the fill with it', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('green'))
  await $.command.run(typed('show headings tools'))
  const style = (): unknown => (painted.at(-1) as { style?: unknown }).style
  const color = 'text-user-message'
  const solid = { backgroundColor: 'bg-assistant-message', padding: 0 }
  const words = { UserMessage: { color: 'text-primary' } }
  const plain = { Heading: { color }, ToolUse: { color }, ...words }
  const filled = { Heading: { color }, AssistantMessage: solid, ToolUse: { color, ...solid }, ...words }
  expect(style()).toEqual(plain)

  // At every strength: the app counts any scene as unreadable behind words.
  for (const strength of ['soft', 'bold']) {
    await $.command.run(typed(`backdrop firefly ${strength}`))
    expect(style(), strength).toEqual(filled)
  }
  await $.command.run(typed('hide backdrop'))
  expect(style()).toEqual(plain)

  // A pet by itself is drawn in the backdrop too.
  await $.command.run(typed('pet redpanda'))
  expect(style()).toEqual(filled)

  // Either one alone gets it.
  await $.command.run(typed('hide headings'))
  expect(style()).toEqual({ AssistantMessage: solid, ToolUse: { color, ...solid }, ...words })
  await $.command.run(typed('show headings'))
  await $.command.run(typed('hide tools'))
  expect(style()).toEqual({ Heading: { color }, AssistantMessage: solid, ...words })
  await $.command.run(typed('hide headings'))
  expect(style()).toBeUndefined()

  // Paused, nothing of it is left.
  await $.command.run(typed('show headings tools'))
  await $.command.run(typed('pause'))
  expect(painted.at(-1)).toBeNull()
  await $.command.run(typed('resume'))
  expect(style()).toEqual(filled)
})

test('the solid fill behind headings and tool rows is the page\'s own color, with any backdrop or pet', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('purple'))
  await $.command.run(typed('show headings tools'))
  const fill = (): (string | undefined)[] => {
    const { inputs } = (painted.at(-1) as { colors: { inputs: Record<'light' | 'dark', Record<string, string>> } }).colors

    return [inputs.light['bg-assistant-message'], inputs.dark['bg-assistant-message']]
  }
  expect(fill()).toEqual([undefined, undefined])

  for (const args of ['backdrop firefly bold', 'backdrop bubbles soft', 'pet redpanda', 'hide backdrop']) {
    await $.command.run(typed(args))
    expect(fill(), args).toEqual(['#fcfcfb', '#151515'])
  }
})

test('a backdrop draws only its shapes, so the page keeps the color of the app or the theme', async () => {
  const color = COLORS.green!
  for (const scene of Object.keys(SCENES) as Scene[]) {
    for (const strength of Object.keys(STRENGTHS) as Strength[]) {
      for (const isThread of [false, true]) {
        for (const pet of [undefined, 'cat'] as const) {
          const svg = sceneSvg({ scenery: { scene, strength }, pet, color }, isThread)
          // No rectangle and no fill across the window, in the drawing or as its style.
          expect(svg, `${scene}, ${strength}`).not.toMatch(/<rect|background/)
        }
      }
    }
  }
})

test('headings and tool rows stand out from the fill, in every color', { timeoutMs: 20_000 }, async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('purple'))
  await $.command.run(typed('show headings tools'))
  await $.command.run(typed('backdrop firefly'))
  const inputs = (): Record<'light' | 'dark', Record<string, string>> => (painted.at(-1) as { colors: { inputs: Record<'light' | 'dark', Record<string, string>> } }).colors.inputs

  // The app wants 3:1.

  for (const name of [...Object.keys(COLORS), '#ffff00', '#000000', '#ffffff']) {
    await $.command.run(typed(name))
    for (const mode of ['light', 'dark'] as const) {
      expect(contrast(inputs()[mode]['text-user-message']!, inputs()[mode]['bg-assistant-message']!), `${name}, ${mode}`).toBeGreaterThanOrEqual(3)
    }
  }
})

test('headings and tool rows are the color as chosen where it can be read, and a shade of it where it cannot', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('show headings'))
  const shade = (mode: 'light' | 'dark'): string => (painted.at(-1) as { colors: { inputs: Record<string, Record<string, string>> } }).colors.inputs[mode]!['text-user-message']!

  // Blue reads on a light page, so the heading is blue itself; on a dark page it is a lighter blue.
  await $.command.run(typed('blue'))
  expect(shade('light')).toBe(COLORS.blue)
  expect(shade('dark')).not.toBe(COLORS.blue)

  // Orange is too light for a heading on a light page, so the heading is a darker orange.
  await $.command.run(typed('orange'))
  expect(shade('light')).not.toBe(COLORS.orange)
})

test('page is no longer a place: a list saved with it is drawn without it, and the next change drops it', async ($, on) => {
  const store = engine(on)
  store.set('look:/work/notes-web', { color: COLORS.green })
  store.set('places', ['accent', 'band', 'icon', 'page', 'no-nudges'])
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const theme = JSON.stringify(painted.at(-1))
  // The page's own gray in each mode, with no green in it.
  const inputs = (painted.at(-1) as { colors: { inputs: Record<string, Record<string, string>> } }).colors.inputs
  expect([inputs.light!['gray-10'], inputs.dark!['gray-850']]).toEqual(['#fcfcfb', '#151515'])
  expect((await $.command.run(typed('status'))).text).toContain('- Places on: accent, band, icon\n')
  store.set('places', ['accent', 'band', 'icon', 'no-nudges'])
  await $.command.run(typed('status'))
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  expect(JSON.stringify(painted.at(-1))).toBe(theme)

  store.set('places', ['accent', 'band', 'icon', 'page', 'no-nudges'])
  await $.command.run(typed('show messages'))
  expect(store.get('places')).toEqual(['accent', 'band', 'icon', 'messages', 'no-nudges'])

  // With nothing else on, the app keeps its own look.
  store.set('places', ['page', 'no-icon', 'no-nudges'])
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  expect(painted.at(-1)).toBeNull()
  expect((await $.command.run(typed('status'))).text).toContain('Places on: none')
})

test('page is answered like any word that was never a place', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('show headings'))
  const before = store.get('places')
  const run = async (args: string): Promise<string> => (await $.command.run(typed(args))).text ?? ''

  expect(await run('show page')).toMatch(/^Peacock can't color "page"\. The places are: accent, .*\.$/)
  for (const args of ['show page', 'hide page', 'show PAGE', 'hide pages', 'show page page', 'show messages page', 'hide page outline', 'show page mesages', 'page', 'page on', 'help page']) {
    expect(await run(args)).toBe((await run(args.replace(/page/gi, 'flag'))).replace(/flag/g, /page/i.exec(args)![0]))
  }
  expect(store.get('places')).toEqual(before)
  // It isn't listed or offered anywhere.
  for (const args of ['show', 'help', 'status', 'show nonsense']) {
    expect(await run(args)).not.toMatch(/`page`|\bpage,|, page\b|\/peacock (show|hide) (\w+ )*page\b/)
  }
})

test('border draws a border in the color around your own bubbles', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('green'))
  expect((await $.command.run(typed('show border'))).text).toMatch(/Turned on border/)
  expect((painted.at(-1) as { style?: unknown }).style).toEqual({ UserMessage: { borderColor: COLORS.green, borderWidth: 1 } })
})

// Whether the band has a line around it, and your messages, in the desktop app.
const lines = async ($: TestEngine): Promise<{ band: unknown; messages: unknown }> => {
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  // The band is the box that can have a line around it. On a new install the line on how to pick a color is above it.
  const band = (await ui.findAll({ type: 'Box' })).map(node => node.props.borderColor).find(color => color !== undefined)
  await ui.unmount()

  return { band, messages: (painted.at(-1) as { style?: { UserMessage?: { borderColor?: unknown } } } | null | undefined)?.style?.UserMessage?.borderColor }
}

test('border turns the lines around the band and your messages on and off together, and leaves the band hidden if it is', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('green'))
  expect(await lines($)).toEqual({ band: undefined, messages: undefined })
  await $.command.run(typed('show border'))
  expect(await lines($)).toEqual({ band: COLORS.green, messages: COLORS.green })
  await $.command.run(typed('pause'))
  expect(await lines($)).toEqual({ band: undefined, messages: undefined })
  await $.command.run(typed('resume'))
  await $.command.run(typed('hide band'))
  expect(await lines($)).toEqual({ band: undefined, messages: COLORS.green })
  await $.command.run(typed('show band'))
  await $.command.run(typed('hide border'))
  expect(await lines($)).toEqual({ band: undefined, messages: undefined })
})

test('the backdrop is off until a scene is picked, then rides with the colors, soft to begin with', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('green'))
  expect((painted.at(-1) as { backdrop?: unknown }).backdrop).toBeUndefined()
  expect((await $.command.run(typed('backdrop'))).text).toContain(PICK_ONE)

  expect((await $.command.run(typed('backdrop bubbles'))).text).toMatch(/bubbles backdrop, soft/)
  const hex = COLORS.green!.slice(1)
  expect((painted.at(-1) as { backdrop?: unknown }).backdrop).toEqual({ scene: `peacock-bubbles-soft-${hex}` })

  expect((await $.command.run(typed('backdrop bubbles bold'))).text).toMatch(/bubbles backdrop, bold[\s\S]*Backdrop: bubbles, bold/)
  // Bold frosts the app's panels less, so the scene shows through them.
  expect((painted.at(-1) as { backdrop?: unknown }).backdrop).toEqual({ scene: `peacock-bubbles-bold-${hex}`, glass: { blur: 0, opacity: 0.4 } })

  expect((await $.command.run(typed('backdrop firefly'))).text).toMatch(/firefly backdrop, bold/)
  expect((await $.command.run(typed('backdrop firefly loud'))).text).toMatch(/doesn't know the backdrop/)
  expect((await $.command.run(typed('backdrop bubbls'))).text).toMatch(/Did you mean \/peacock backdrop bubbles/)

  expect((await $.command.run(typed('backdrop bubbles soft'))).text).toMatch(/bubbles backdrop, soft/)
  expect((painted.at(-1) as { backdrop?: unknown }).backdrop).toEqual({ scene: `peacock-bubbles-soft-${hex}` })
  expect((await $.command.run(typed('hide backdrop'))).text).toMatch(/Turned off backdrop/)
  expect((await $.command.run(typed('backdrop'))).text).toMatch(/The backdrop is off\. \/peacock backdrop bubbles turns it on/)
  expect((painted.at(-1) as { backdrop?: unknown }).backdrop).toBeUndefined()
})

const PICK_ONE = 'notes-web has no backdrop yet: pick one with /peacock backdrop bubbles, /peacock backdrop firefly or /peacock backdrop snowflakes.'

test('there is no backdrop until one is picked, and show backdrop says how to pick', async ($, on) => {
  const store = engine(on)
  const backdrop = (): unknown => (painted.at(-1) as { backdrop?: unknown }).backdrop
  store.set('look:/work/notes-web', { color: COLORS.green })
  await $.session.start(start)

  for (const args of ['show backdrop', SHOW_EVERY, 'backdrop']) {
    expect((await $.command.run(typed(args))).text, args).toContain(PICK_ONE)
    expect(backdrop(), args).toBeUndefined()
  }
  expect((await $.command.run(typed('status'))).text).not.toContain('Backdrop:')
  // Hiding asks for nothing.
  expect((await $.command.run(typed('hide backdrop'))).text).not.toContain('no backdrop yet')

  // Picking one turns it on. Then there is nothing left to ask.
  expect((await $.command.run(typed('backdrop firefly'))).text).toMatch(/Backdrop: firefly, soft/)
  expect((await $.command.run(typed('show backdrop'))).text).not.toContain('no backdrop yet')
  expect(backdrop()).toBeDefined()
})

for (const gone of ['waves', 'aurora']) {
  test(`${gone} is gone: a project that used it shows no backdrop, keeps its pet, and is asked to pick one`, async ($, on) => {
    const store = engine(on)
    const hex = COLORS.green!.slice(1)
    const saved = { color: COLORS.green, scene: gone, strength: 'bold', pet: 'dog' }
    const backdrop = (): unknown => (painted.at(-1) as { backdrop?: { scene: string } }).backdrop?.scene
    store.set('places', ['accent', 'band', 'backdrop', 'pet'])
    store.set('look:/work/notes-web', saved)
    await $.session.start(start)
    expect(backdrop()).toBe(`peacock-dog-${hex}`)

    // It reads as if none had been picked, and its name is a word like any other.
    for (const args of ['backdrop', 'show backdrop']) {
      const { text } = await $.command.run(typed(args))
      expect(text, args).toContain(PICK_ONE)
      expect(text, args).not.toContain(gone)
    }
    expect((await $.command.run(typed(`backdrop ${gone}`))).text).toContain(`doesn't know the backdrop "${gone}"`)
    expect(store.get('look:/work/notes-web')).toEqual(saved)
    // It is offered nowhere.
    expect((await $.command.run(typed('help'))).text).not.toContain(gone)

    // Another scene takes its place, at the strength it had.
    await $.command.run(typed('backdrop bubbles'))
    expect(backdrop()).toBe(`peacock-bubbles-bold-dog-${hex}`)
  })
}

test('the backdrop scene is drawn on the desktop and phone, and in light and dark mode', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const scene = `peacock-bubbles-bold-${COLORS.green!.slice(1)}`
  const ui = await $.ui.mount({ plugin: 'peacock', component: 'Backdrop', surface: 'desktop', props: { scene, plugin: 'peacock', glass: { blur: 16, opacity: 0.7 } } } as never)
  const drawn = await ui.find({ type: 'Svg' })
  expect(drawn).toBeDefined()
  await ui.unmount()

  const color = COLORS.green!
  for (const svg of [
    ...(Object.keys(SCENES) as Scene[]).map(scene => sceneSvg({ scenery: { scene, strength: 'bold' }, color })),
    ...(Object.keys(PETS) as Pet[]).map(pet => sceneSvg({ pet, color })),
  ]) {
    // One drawing for both modes: what differs in dark switches inside it. A firefly is lit the same in both.
    expect(/prefers-color-scheme: dark/.test(svg)).toBe(!svg.includes('class="ff"'))
    expect(svg).toContain(COLORS.green!)
    // Pure vector, and well under the size the app takes.
    expect(svg).not.toMatch(/<image|data:|href="http/)
    expect(svg.length).toBeLessThan(10_000)
  }
})

// Each snowflake in a drawing: where it is, how long it takes to fall, how far into the fall it starts, and its size.
const flakes = (svg: string): { x: number; y: number; fall: number; delay: number; scale: number }[] =>
  [...svg.matchAll(/<g transform="translate\((\d+) 0\)"><g class="fall" style="transform:translateY\((\d+)px\);animation-duration:(\d+)s;animation-delay:-([\d.]+)s">.*?scale\(([\d.]+)\)/g)].map(m => ({ x: Number(m[1]), y: Number(m[2]), fall: Number(m[3]), delay: Number(m[4]), scale: Number(m[5]) }))

test('snowflakes fall slowly, start all over the window, and stand still in the same places', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('green'))
  expect((await $.command.run(typed('backdrop snowflakes bold'))).text).toMatch(/snowflakes backdrop, bold/)
  expect((painted.at(-1) as { backdrop?: unknown }).backdrop).toEqual({ scene: `peacock-snowflakes-bold-${COLORS.green!.slice(1)}`, glass: { blur: 0, opacity: 0.4 } })
  expect((await $.command.run(typed('backdrop snowflake'))).text).toMatch(/Did you mean \/peacock backdrop snowflakes/)
  // The longest name the theme can carry, with a pet.
  const drawn = { scenery: { scene: 'snowflakes', strength: 'bold' }, pet: 'redpanda', color: COLORS.green! } as const
  expect(sceneName(drawn).length).toBeLessThan(65)
  expect(parseSceneName(sceneName(drawn))).toEqual(drawn)

  for (const isThread of [false, true]) {
    const all = flakes(sceneSvg({ scenery: { scene: 'snowflakes', strength: 'soft' }, color: COLORS.green! }, isThread))
    expect(all.length).toBe(16)
    for (const { y, fall, delay } of all) {
      expect(fall).toBeGreaterThan(30)
      // Where the fall has got to when the scene opens is where the flake stands with no motion, so nothing jumps.
      expect(Math.abs((delay / fall) * 1080 - 40 - y)).toBeLessThan(1)
    }
    expect(sceneSvg({ scenery: { scene: 'snowflakes', strength: 'soft' }, color: COLORS.green! }, isThread)).toContain('@media (prefers-reduced-motion: reduce){.fall,.drift{animation:none}}')
    // With no motion there are some in each third of the window.
    for (const top of [0, 333, 666]) {
      expect(all.filter(({ y }) => y >= top && y < top + 334).length).toBeGreaterThan(3)
    }
  }
})

test('backdrop shapes stay in view when a project thread cuts off the sides of the scene', async () => {
  // In a measured thread, x from about 204 to 1396 of the 1600-wide scene was in view; a narrow one showed about 570 to 1030.
  const at = {
    bubbles: [...sceneSvg({ scenery: { scene: 'bubbles', strength: 'bold' }, color: COLORS.green! }, true).matchAll(/<circle class="b" cx="(\d+)"[^>]* r="(\d+)"/g)].map(m => ({ x: Number(m[1]), reach: Number(m[2]) })),
    // A firefly's wings reach about 20 units at scale 1, and it drifts up to 24.
    firefly: [...sceneSvg({ scenery: { scene: 'firefly', strength: 'bold' }, color: COLORS.green! }, true).matchAll(/<g transform="translate\((\d+) \d+\) rotate\(-?\d+\) scale\(([\d.]+)\)"/g)].map(m => ({ x: Number(m[1]), reach: 20 * Number(m[2]) + 24 })),
    // A snowflake's arms reach 10 at scale 1, and it drifts up to 16.
    snowflakes: flakes(sceneSvg({ scenery: { scene: 'snowflakes', strength: 'bold' }, color: COLORS.green! }, true)).map(({ x, scale }) => ({ x, reach: 10 * scale + 16 })),
  }

  for (const shapes of Object.values(at)) {
    expect(shapes.length).toBeGreaterThan(4)
    expect(shapes.filter(({ x, reach }) => x - reach < 204 || x + reach > 1396)).toEqual([])
    expect(shapes.filter(({ x, reach }) => x - reach > 570 && x + reach < 1030).length).toBeGreaterThan(1)
  }

  // The app cuts about 202 points off each side of a thread at any width, so a pet's right edge sits further in than that,
  // measured in points from the scene's right edge.
  for (const [pet, width] of [['cat', 88], ['dog', 130], ['penguin', 95], ['redpanda', 140]] as const) {
    const left = Number(/<svg x="100%" y="100%" overflow="visible"><g class="sb"><g transform="translate\(-([\d.]+) /.exec(sceneSvg({ pet, color: COLORS.green! }, true))?.[1])
    expect(left - width).toBeGreaterThan(204)
    expect(left - width).toBeLessThan(230)
  }
})

test('in an ordinary session the backdrop shapes keep to the open sides, clear of the band', async () => {
  // Measured in a window 1512 by 897 points with the sidebar open: the band and the message box end 195 points from the
  // right edge, and the band starts 195 points from the bottom, higher than a pet's feet. So a pet has to sit beside them.
  for (const [pet, width] of [['cat', 88], ['dog', 130], ['penguin', 95], ['redpanda', 140]] as const) {
    const left = Number(/<svg x="100%" y="100%" overflow="visible"><g class="sb"><g transform="translate\(-([\d.]+) /.exec(sceneSvg({ pet, color: COLORS.green! }))?.[1])
    expect(left).toBeLessThan(195)
    expect(left - width).toBeGreaterThan(0)
  }

  // Two of the fireflies and most bubbles sit right of the band's end (x 1394 of the 1600-wide scene) or left of the text.
  const bugs = [...sceneSvg({ scenery: { scene: 'firefly', strength: 'bold' }, color: COLORS.green! }).matchAll(/<g transform="translate\((\d+) \d+\) rotate/g)].map(m => Number(m[1]))
  const spots = [...sceneSvg({ scenery: { scene: 'bubbles', strength: 'bold' }, color: COLORS.green! }).matchAll(/<circle class="b" cx="(\d+)"/g)].map(m => Number(m[1]))
  expect(bugs.filter(x => x > 1394).length).toBe(2)
  expect(spots.filter(x => x > 1394 || x < 200).length).toBe(10)
  // So do most snowflakes, and the ones that fall behind the text are small.
  const snow = flakes(sceneSvg({ scenery: { scene: 'snowflakes', strength: 'bold' }, color: COLORS.green! }))
  expect(snow.filter(({ x }) => x > 1394 || x < 200).length).toBe(11)
  expect(snow.filter(({ x, scale }) => x > 460 && x < 1394 && scale > 0.8)).toEqual([])
})

test('the pets move in short bursts, with rests between', async () => {
  const cat = sceneSvg({ pet: 'cat', color: COLORS.green! })
  const dog = sceneSvg({ pet: 'dog', color: COLORS.green! })

  // Each moving part has its keyframes, and starts and ends its loop at rest, so it never jumps.
  for (const [svg, names] of [[cat, ['swish', 'ear', 'drowse']], [dog, ['wag', 'lift']], [sceneSvg({ pet: 'penguin', color: COLORS.green! }), ['waddle', 'fl', 'fr', 'wl', 'wr', 'tip']], [sceneSvg({ pet: 'redpanda', color: COLORS.green! }), ['breathe', 'nod', 'shut', 'open', 'peek', 'brush', 'flick', 'zed']]] as const) {
    for (const name of names) {
      const frames = new RegExp(`@keyframes ${name}\\{(.*?\\})\\}`).exec(svg)?.[1] ?? ''
      expect(svg).toContain(`animation:${name} `)
      const rest = /^0%[^{]*\{([^}]*)\}/.exec(frames)?.[1]
      expect(rest).toBeDefined()
      expect(/100%\{([^}]*)\}/.exec(frames)?.[1] ?? rest).toBe(rest!)
    }
  }
  // Only the cat has the slow blink, and it wins over the blink both pets share.
  expect(cat).toContain('.cat .eyes{animation:drowse')
  expect(dog).not.toContain('drowse')
})

test('nothing drawn in the backdrop or the band moves when reduced motion is on', async () => {
  const color = COLORS.green!
  // What the drawing says for less motion, joined: which parts stop.
  const stopped = (svg: string): string => [...svg.matchAll(/@media \(prefers-reduced-motion: reduce\)\{([^{}]*)\{(?:animation-play-state:paused!important|animation:none)\}\}/g)].map(m => m[1]).join(',')
  // The parts that move, by the class in their rule. A pet's own are all inside .p, which stops everything in it.
  const moving = (svg: string): string[] => [...new Set([...svg.replace(/@keyframes \w+\{(?:[^{}]*\{[^{}]*\})*\}/g, '').matchAll(/([^{}]*)\{[^{}]*animation:(?!none)[^{}]*\}/g)].map(m => m[1]!.replace(/^.*>/, '')))]

  for (const isThread of [false, true]) {
    for (const scene of Object.keys(SCENES) as Scene[]) {
      const svg = sceneSvg({ scenery: { scene, strength: 'soft' }, color }, isThread)
      expect(moving(svg).length).toBeGreaterThan(0)
      expect(moving(svg).filter(part => !stopped(svg).split(',').includes(part))).toEqual([])
      for (const pet of Object.keys(PETS) as Pet[]) {
        // A pet on a scene: each stops its own.
        expect(stopped(sceneSvg({ scenery: { scene, strength: 'soft' }, pet, color }, isThread))).toBe(`${stopped(svg)},.p *`)
      }
    }
  }
  for (const pet of Object.keys(PETS) as Pet[]) {
    for (const svg of [sceneSvg({ pet, color }), petSvg(pet, color)]) {
      expect(stopped(svg)).toBe('.p *')
      // Nothing is drawn outside .p, so nothing that moves is missed.
      expect(svg.replace(/<style>.*<\/style>/, '')).toMatch(/^<svg [^>]*>(<svg [^>]*>(<g class="sb">)?<g transform="[^"]*">)?<g class="p( cat)?">/)
    }
  }
})

test('the backdrop picks its layout by whether the session is a project thread', async ($, on) => {
  engine(on)
  let flag: string | undefined
  on('env.get', (_, e) => ({ value: (e as { name: string }).name === 'CLAUDE_CODE_PROJECTS_SESSION' ? flag : undefined }))
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const scene = `peacock-cat-${COLORS.green!.slice(1)}`

  for (const [value, isThread] of [[undefined, false], ['0', false], ['1', true]] as const) {
    flag = value
    const ui = await $.ui.mount({ plugin: 'peacock', component: 'Backdrop', surface: 'desktop', props: { scene, plugin: 'peacock', glass: { blur: 0, opacity: 0.4 } } } as never)
    const drawn = (await ui.find({ type: 'Svg' })) as { props: { source: string } } | undefined
    expect(drawn?.props.source).toBe(sceneSvg({ pet: 'cat', color: COLORS.green! }, isThread))
    await ui.unmount()
  }
})

// What the theme was last sent: null for the app's own look.
const lastTheme = (): string[] | null => (painted.at(-1) === null ? null : Object.keys(painted.at(-1) as object).sort())

test('only a place that needs the theme\'s colors replaces the app theme the person chose', async ($, on) => {
  const store = engine(on)
  store.set('look:/work/notes-web', { color: 'green' })
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const run = async (args: string): Promise<unknown> => $.command.run(typed(args))

  // Drawn by the mod itself, or nothing to draw: a backdrop with no scene picked, a pet with none picked.
  for (const places of ['backdrop', 'pet', 'backdrop pet band icon nudges']) {
    await run(HIDE_EVERY)
    await run(`show ${places}`)
    expect([places, lastTheme()]).toEqual([places, null])
  }

  // These draw something of their own, over the person's colors.
  await run(HIDE_EVERY)
  await run('show border')
  expect(painted.at(-1)).toEqual({ style: { UserMessage: { borderColor: COLORS.green, borderWidth: 1 } } })
  await run(HIDE_EVERY)
  await run('backdrop bubbles')
  expect(lastTheme()).toEqual(['backdrop'])
  await run('show border')
  expect(lastTheme()).toEqual(['backdrop', 'style'])
  await run(HIDE_EVERY)
  await run('pet cat')
  expect(lastTheme()).toEqual(['backdrop'])

  for (const place of ['accent', 'messages', 'headings', 'tools']) {
    await run(HIDE_EVERY)
    await run(`show ${place}`)
    expect([place, lastTheme()?.includes('colors')]).toEqual([place, true])
    // Turned off again with the band still on: the app's own look comes back.
    await run('show band')
    await run(`hide ${place}`)
    expect([place, lastTheme()]).toEqual([place, null])
  }
})

test('a build that takes no style or no backdrop gets what is left, and the app\'s own look when nothing is', async ($, on) => {
  const store = engine(on)
  store.set('look:/work/notes-web', { color: 'green' })
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })

  for (const [without, places, left] of [
    [['style'], 'border', null],
    [['style', 'backdrop'], 'border backdrop', null],
    [['style'], 'border backdrop', ['backdrop']],
    [['style', 'backdrop'], 'accent border backdrop', ['colors']],
  ] as const) {
    refusedInTheme = []
    await $.command.run(typed('backdrop bubbles'))
    await $.command.run(typed(HIDE_EVERY))
    await $.command.run(typed('show accent'))
    refusedInTheme = [...without]
    await $.command.run(typed(`show ${places}`))

    if (!places.includes('accent')) {
      await $.command.run(typed('hide accent'))
    }
    expect([places, lastTheme()]).toEqual([places, left])
  }
})

test('messages draws a bar in the color beside your messages in the terminal', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'terminal', isInteractive: true })
  await $.command.run(typed('green'))
  const MESSAGE = (surface: string, kind = 'composer') => ({ plugin: 'peacock', component: 'UserMessage', surface, props: { text: 'hello', origin: { kind }, isExpanded: true } }) as never
  const bar = async (ui: Awaited<ReturnType<typeof $.ui.mount>>) => (await ui.findAll({ type: 'Box' })).some(b => b.props.backgroundColor === COLORS.green)

  await $.command.run(typed('show messages'))
  let ui = await $.ui.mount(MESSAGE('terminal'))
  expect(await bar(ui)).toBe(true)
  await ui.unmount()

  // Not on someone else's message, and not on the desktop, which colors your bubbles its own way.
  ui = await $.ui.mount(MESSAGE('terminal', 'task-notification'))
  expect(await bar(ui)).toBe(false)
  await ui.unmount()
  ui = await $.ui.mount(MESSAGE('desktop'))
  expect(await bar(ui)).toBe(false)
  await ui.unmount()

  await $.command.run(typed('hide messages'))
  ui = await $.ui.mount(MESSAGE('terminal'))
  expect(await bar(ui)).toBe(false)
  await ui.unmount()
})

test('favorites are listed one per line', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('#7a4fd6'))
  await $.command.run(typed('favorite save grape'))
  await $.command.run(typed('teal'))
  await $.command.run(typed('favorite save sea'))
  expect((await $.command.run(typed('favorites'))).text).toBe('Your favorites:\n\n- `grape`: #7a4fd6\n- `sea`: #0a7c74\n\nUse one with /peacock favorite <name>.')
})

test('favorites does everything favorite does', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('blue'))
  // Without a name, save changes nothing and says what is missing.
  expect((await $.command.run(typed('favorites save'))).text).toMatch(/Give a name/)
  expect(store.has('favorites')).toBe(false)
  expect((await $.command.run(typed('favorites save  Client   Work '))).text).toMatch(/Saved .* as "client work"/)
  expect(store.get('favorites')).toEqual({ 'client work': COLORS.blue })

  // With nothing after it, either word lists.
  const list = (await $.command.run(typed('favorites'))).text
  expect(list).toMatch(/^Your favorites:/)
  expect((await $.command.run(typed('favorite'))).text).toBe(list)
  expect((await $.command.run(typed('favorites  '))).text).toBe(list)

  await $.command.run(typed('teal'))
  expect((await $.command.run(typed('favorites client work'))).text).toMatch(/now uses "client work"/)
  expect(store.get('look:/work/notes-web')).toEqual({ color: COLORS.blue })
  expect((await $.command.run(typed('favorites nope'))).text).toBe('No favorite named "nope". You have: client work.')

  // Deleting and replacing still ask first, typed or from Claude.
  await $.command.run(typed('teal'))
  asks.length = 0

  try {
    saysYes = false
    expect((await $.command.run(typed('favorites remove client work'))).text).toBe('Nothing was deleted.')
    expect(await claudeRuns($, 'favorites save client work')).toMatch(/Nothing was saved/)
    expect(asks).toHaveLength(2)
    expect(store.get('favorites')).toEqual({ 'client work': COLORS.blue })
  } finally {
    saysYes = true
  }

  expect((await $.command.run(typed('favorites remove client work'))).text).toBe('Removed "client work".')
  expect(store.get('favorites')).toEqual({})
})

test('there is one command, with a hint', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  expect(registered.map(spec => [spec.name, spec.aliases])).toEqual([['peacock', undefined]])
  expect(registered[0]!.argumentHint).toContain('status')
})

test('/peacock status says what is set right now', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('teal'))
  await $.command.run(typed('show headings'))
  const text = (await $.command.run(typed('status'))).text ?? ''
  // The color and the icon share a line.
  expect(text).toMatch(/^- Color: teal \(#0a7c74\) · Icon: \S+$/m)
  expect(text).not.toContain('- Icon:')
  expect(text).not.toContain('Peacock:')
  expect(text).not.toContain('Project:')
  expect(text).toContain('- Places on: accent, band, icon, headings')
  expect(text).toContain('- Places off: messages, border, tools')

  await $.command.run(typed('pause'))
  expect((await $.command.run(typed('status'))).text).toContain('- Peacock: paused')
})

test('the status shows the running version beside its title, without a line of its own', async ($, on) => {
  engine(on)
  on('ui.render', { component: 'CommandOutput' }, (_, e) => ({ type: 'Text', props: {}, children: [(e.props as { text: string }).text] }) as never)
  const start = { cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true } as const
  const reply = async (args: string): Promise<string> => (await $.command.run(typed(args))).text ?? ''
  const draw = (text: string, surface: string) =>
    $.ui.mount({ plugin: 'peacock', component: 'CommandOutput', props: { command: 'peacock', args: 'status', text, isErrored: false }, surface } as never)
  await $.session.start(start)
  await reply('teal')

  const shown = await reply('status')
  expect(shown.split('\n')[0]).toBe('**Peacock status** · 9.8.7')
  // A reply that says what changed carries it too.
  expect(await reply('show headings')).toContain('\n\n**Peacock status** · 9.8.7\n\n- Color: ')
  for (const surface of ['terminal', 'desktop']) {
    const ui = await draw(shown, surface)
    expect(await ui.find({ type: 'Text', text: 'Peacock status' })).toBeDefined()
    expect((await ui.find({ type: 'Text', text: '· 9.8.7' }))?.props.dimColor).toBe(true)
    await ui.unmount()
  }

  // An update on disk isn't the version running, until the mod starts again.
  manifest = '{"version":"10.0.0"}'
  expect(await reply('status')).toContain('· 9.8.7\n')
  await $.session.start(start)
  expect(await reply('status')).toContain('· 10.0.0\n')

  // No version to be had: just the title, and nothing else changes.
  for (const bad of [undefined, 'not json', 'null', '{}', '{"version":7}']) {
    manifest = bad
    await $.session.start(start)
    const bare = await reply('status')
    expect(bare.split('\n')[0]).toBe('**Peacock status**')
    expect(bare.split('\n').length).toBe((await reply('show headings')).split('\n').length - 2)
    const ui = await draw(bare, 'desktop')
    expect(await ui.find({ type: 'Text', text: /^· / })).toBeUndefined()
    expect(await ui.find({ type: 'Text', text: 'Peacock status' })).toBeDefined()
    await ui.unmount()
  }
})

test('the status is drawn as a small table, with thin lines in the apps and none in the terminal', async ($, on) => {
  engine(on)
  on('ui.render', { component: 'CommandOutput' }, (_, e) => ({ type: 'Text', props: {}, children: [(e.props as { text: string }).text] }) as never)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  for (const args of ['teal', 'icon ★', 'backdrop bubbles soft', 'pet penguin', 'hide activity']) await $.command.run(typed(args))
  const { text = '' } = await $.command.run(typed('status'))
  // A reply from an older version, in a conversation that is still open, is drawn the same way.
  const old = '**Peacock status** · 0.7.0\n\n- Color: blue (#2f6fd0) · Icon: ○\n- Places on: accent, page\n- Places off: none\n- Pet: dog, bold'

  for (const surface of ['desktop', 'vscode', 'terminal'] as const) {
    const draw = async (said: string) => {
      const ui = await $.ui.mount({ plugin: 'peacock', component: 'CommandOutput', props: { command: 'peacock', args: 'status', text: said, isErrored: false }, surface } as never)
      const texts = await ui.findAll({ type: 'Text' })
      const lines = (await ui.findAll({ type: 'Box' })).filter(box => box.props.backgroundColor === 'promptBorder')
      await ui.unmount()

      return { said: texts.map(one => one.text), sizes: new Set(texts.slice(2).map(one => one.props.size)), lines: lines.length }
    }
    const now = await draw(text)
    expect(now.said).toEqual(['Peacock status', '· 9.8.7', 'Color', '●', `teal (${COLORS.teal})`, 'Icon', '★', 'Activity', 'off; /peacock show activity turns it on', 'On', 'accent, band, icon, backdrop, pet', 'Off', 'messages, border, headings, tools, nudges', 'Backdrop', 'bubbles, soft', 'Pet', 'penguin'])
    expect([...now.sizes]).toEqual(['footnote'])
    expect(now.lines).toBe(surface === 'terminal' ? 0 : 6)
    expect((await draw(old)).said).toEqual(['Peacock status', '· 0.7.0', 'Color', '●', 'blue (#2f6fd0)', 'Icon', '○', 'On', 'accent, page', 'Off', 'none', 'Pet', 'dog, bold'])
  }
})

test('a command that changes something says what it did, then shows the status', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const status = async (): Promise<string> => (await $.command.run(typed('status'))).text ?? ''

  const shown = (await $.command.run(typed('show headings'))).text ?? ''
  // The line about having no color stays first, above what the command did.
  const [noColor, ...block] = (await status()).split('\n\n')
  expect(shown).toBe([noColor, 'Turned on headings.', ...block].join('\n\n'))
  expect(shown).toContain('- Places on: accent, band, icon, headings')

  const colored = (await $.command.run(typed('teal'))).text ?? ''
  expect(colored).toMatch(/^notes-web is now teal \(#0a7c74\)\./)
  expect(colored.endsWith(await status())).toBe(true)

  const paused = (await $.command.run(typed('pause'))).text ?? ''
  expect(paused).toContain('- Peacock: paused')
})

test('the places list is a list, one place per line', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const text = (await $.command.run(typed('show'))).text ?? ''
  expect(text).toContain('\n\n- **on** `accent`:')
  expect(text).toContain('\n- **off** `tools`:')
})

test('each shortcut letter does exactly what its whole command does', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('teal'))
  await $.command.run(typed('favorite save leaf'))
  const say = async (words: string) => (await $.command.run(typed(words))).text ?? ''

  for (const [letter, word] of [['b', 'board'], ['s', 'status'], ['c', 'color'], ['color', 'pick'], ['h', 'help'], ['f', 'favorites'], ['f leaf', 'favorites leaf']] as const) {
    const whole = await say(word)
    expect(whole, word).not.toContain("doesn't know")
    expect(await say(letter), letter).toBe(whole)
    // A phone starts a word with a capital.
    if (letter !== 'color') expect(await say(letter.charAt(0).toUpperCase() + letter.slice(1)), `${letter} as a capital`).toBe(whole)
  }

  // c with a color after it sets that color, as /peacock color does, and says the same when it can't.
  for (const color of ['blue', '#b5179e', 'Green', 'bleu', 'nonsense', 'blue now', '#12']) {
    await $.command.run(typed('red'))
    const whole = await say(`color ${color}`)
    await $.command.run(typed('red'))
    expect(await say(`c ${color}`), color).toBe(whole)
    expect(await say(`C ${color}`), color).toBe(whole)
  }
  await $.command.run(typed('c blue'))
  expect(await say('status')).toContain('blue (#2f6fd0)')

  // Words after the other letters do what they do after the whole command.
  for (const [letter, word] of [['b', 'board'], ['s', 'status'], ['h', 'help']] as const) {
    expect(await say(`${letter} blue`), letter).toBe(await say(`${word} blue`))
  }
  expect(await say('status')).toContain('blue (#2f6fd0)')
  expect(await say('f save sea')).toContain('sea')
  expect(await say('f')).toContain('`sea`: #2f6fd0')
  await $.command.run(typed('red'))
  expect(await say('f sea')).toContain('#2f6fd0')

  // No other letter is a command, and a letter is one only as the first word.
  for (const letter of 'adegijklmnopqrtuvwxyz') {
    expect(await say(letter), letter).toContain(`doesn't know "${letter}"`)
  }
  expect(await say('icon b')).toContain('now shows b')
  expect(await say('show s')).toBe((await say('show z')).replaceAll('"z"', '"s"'))
  // The help has each letter in the row of its own command, and no rows of their own.
  const help = await say('help')
  expect(help.match(/^- `[^`]+` or `[a-z]`/gm)).toEqual(['color <name or hex>` or `c', 'favorites` or `f', 'board` or `b', 'status` or `s', 'help` or `h'].map(row => `- \`/peacock ${row}\``))
  expect(help).not.toContain('Shortcuts')
})

test('the prompt box offers the next word of the command', async ($, on) => {
  engine(on)
  on('prompt.autocomplete', () => ({ suggestions: [] }))
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const offer = async (text: string) => {
    const start = text.lastIndexOf(' ') + 1

    // The test types leave this call out, though the test engine answers it.
    const prompt = $.prompt as unknown as { autocomplete: (e: { text: string; cursor: number; token: string; start: number }) => Promise<{ suggestions: { text: string; label?: string }[] }> }

    return (await prompt.autocomplete({ text, cursor: text.length, token: text.slice(start), start })).suggestions
  }

  // Just the command: every next word, written after it.
  const bare = await offer('/peacock')
  expect(bare.map(row => row.label)).toContain('status')
  expect(bare.find(row => row.label === 'status')!.text).toBe('/peacock status')
  expect(await offer('/preen')).toEqual([])

  // A word begun: the commands and colors that start that way.
  expect((await offer('/peacock s')).map(row => row.text)).toEqual(['status', 'surprise', 'show', 'slate'])
  // A shortcut letter: the command it stands for comes first.
  expect((await offer('/peacock b'))[0]!.text).toBe('board')
  expect((await offer('/peacock c'))[0]!.text).toBe('color')
  expect((await offer('/peacock f'))[0]!.text).toBe('favorites')
  expect((await offer('/peacock c')).map(row => row.text)).toEqual(['color', 'clear', 'cyan'])
  // After show or hide: the places.
  expect((await offer('/peacock hide b')).map(row => row.text)).toEqual(['band', 'border', 'backdrop'])
  expect((await offer('/peacock hide a')).map(row => row.text)).toEqual(['accent', 'activity'])
  expect((await offer('/peacock show band a')).map(row => row.text)).toEqual(['accent'])
  // Any other draft is left alone.
  expect(await offer('hello pea')).toEqual([])
})

// The mod is never told which mode the app is in: one theme carries a light set and a dark set, and the app
// uses the one that matches. So each check below is made twice, once on each set.
for (const mode of ['light', 'dark'] as const) {
  const PAGE = { light: '#f9f9f7', dark: '#20201f' }[mode]
  // The band, where words in the accent are hardest to read.
  const BAND_ON = { light: '#f0f0ef', dark: '#212121' }[mode]

  test(`in ${mode} mode, every built-in color is drawn as chosen and its words can be read`, async ($, on) => {
    engine(on)
    await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
    await $.command.run(typed('show messages border headings tools'))
    const set = (): Record<string, string> => (painted.at(-1) as { colors: { inputs: Record<string, Record<string, string>> } }).colors.inputs[mode]!

    for (const [name, color] of Object.entries(COLORS)) {
      await $.command.run(typed(name))
      const now = set()
      // The accent's fill is the color itself, never a shifted one.
      expect(now['role-accent-450'], `${name} accent fill`).toBe(color)
      // Words in the accent can be read on the band, and headings on this mode's page.
      expect(contrast(now[mode === 'light' ? 'role-accent-600' : 'role-accent-300']!, BAND_ON), `${name} accent words`).toBeGreaterThanOrEqual(4.5)
      expect(contrast(now['text-user-message']!, PAGE), `${name} headings and tool rows`).toBeGreaterThanOrEqual(4.5)
      // A color that reads in this mode is exact there.
      if (contrast(color, BAND_ON) >= 4.5) {
        expect(now[mode === 'light' ? 'role-accent-600' : 'role-accent-300'], `${name} links`).toBe(color)
      }
      // The bubble and page tints are set for this mode.
      expect(now['bg-user-message'], `${name} bubble tint`).toMatch(/^#[0-9a-f]{6}$/)
      // Tool rows read the per-mode color; the bubble border takes the color as chosen, in either mode.
      expect((painted.at(-1) as { style: { ToolUse: { color: string }; UserMessage: { borderColor: string } } }).style).toMatchObject({ ToolUse: { color: 'text-user-message' }, UserMessage: { borderColor: color } })
    }
  })
}

test('a built-in name such as constructor is not a color, a place or a favorite', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })

  for (const word of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
    expect(parseColor(word)).toBeUndefined()
    expect(isPlace(word)).toBe(false)

    expect((await $.command.run(typed(word))).text).toMatch(/doesn't know/)
    expect((await $.command.run(typed(`color ${word}`))).text).toMatch(/doesn't know the color/)
    expect((await $.command.run(typed(`show ${word}`))).text).toMatch(/can't color/)
    expect((await $.command.run(typed(`favorite ${word}`))).text).toMatch(/No favorite named/)
    expect((await $.command.run(typed(`favorite remove ${word}`))).text).toMatch(/No favorite named/)
  }
  // Nothing was saved for the project, and nothing was asked.
  expect(store.has('look:/work/notes-web')).toBe(false)
  expect(store.has('places')).toBe(false)
})

test('a saved value that is not a color or an icon is passed over', async ($, on) => {
  const store = engine(on)
  store.set('look:/work/notes-web', { color: {}, glyph: 7 })
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })

  const said = await $.command.run(typed('status'))
  expect(said.text).toMatch(/Color: none set for this project/)
  expect(said.text).toMatch(/Icon: none set/)
})

test('a folder name is written in a reply as plain words', () => {
  expect(inReply('notes-web')).toBe('notes-web')
  expect(inReply('my_project.v2')).toBe('my_project.v2')
  expect(inReply('[click](http://example.test)')).toBe('\\[click\\](http://example.test)')
  expect(inReply('**loud**')).toBe('\\*\\*loud\\*\\*')
  expect(inReply('_lean_')).toBe('\\_lean\\_')
  expect(inReply('`code`')).toBe('\\`code\\`')
})

test('a project has no color until one is set', async ($, on) => {
  const store = engine(on)
  painted.length = 0
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })

  // Nothing is drawn: no band, and the app keeps its own colors.
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await band.find({ type: 'Text', text: /^notes-web$/ })).toBeUndefined()
  await band.unmount()
  expect(painted.at(-1)).toBeNull()

  // It names the way to color every project too, once.
  const bare = (await $.command.run(typed(''))).text ?? ''
  expect(bare).toMatch(/^\*\*⚠️ This project has no color.* `\/peacock auto on` to give every project a color\./)
  expect(bare.split('\n\n**Color**')[0]?.match(/auto on/g)).toHaveLength(1)
  expect((await $.command.run(typed('status'))).text).toMatch(/Color: none set for this project/)
  expect((await $.command.run(typed('favorite save work'))).text).toMatch(/has no color to save yet/)
  expect(store.has('favorites')).toBe(false)

  // The board still lists the session, plainly.
  await $.command.run(typed('board'))
  const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await board.find({ type: 'Text', text: /^notes-web$/ })).toBeDefined()
  expect((await board.find({ type: 'Text', text: /^notes-web$/ }))?.props.color).toBeUndefined()
  expect(await marksOf(board)).toHaveLength(1)
  // It is grouped by its status, like any other.
  expect(await board.find({ type: 'Text', text: /^Idle · 1/ })).toBeDefined()
  await board.unmount()

  // Setting a color is what gives the project its look.
  const said = await $.command.run(typed('blue'))
  expect(said.text).toMatch(/notes-web is now blue/)
  expect(said.text).toMatch(/Color: blue \(#2f6fd0\)/)
  const shown = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await shown.find({ type: 'Text', text: /^notes-web$/ })).toBeDefined()
  await shown.unmount()
  expect(painted.at(-1)).not.toBeNull()

  // And clearing it takes the look away again.
  await $.command.run(typed('clear'))
  expect((await $.command.run(typed('status'))).text).toMatch(/Color: none set for this project/)
  expect(painted.at(-1)).toBeNull()
})

test('/peacock auto gives every project a look without asking, and is off to begin with', async ($, on) => {
  const store = engine(on)
  painted.length = 0
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })

  expect((await $.command.run(typed('auto'))).text).toMatch(/Automatic colors are off/)
  expect((await $.command.run(typed('auto maybe'))).text).toMatch(/doesn't know "auto maybe"/)
  expect(store.has('auto')).toBe(false)

  const turnedOn = await $.command.run(typed('auto on'))
  expect(turnedOn.text).toMatch(/Automatic colors are on/)
  expect(turnedOn.text).toMatch(/Color: [a-z]+ \(#[0-9a-f]{6}\)/)
  expect(turnedOn.text).toMatch(/Automatic colors: on for every project/)
  expect(store.get('auto')).toBe(true)
  expect(painted.at(-1)).not.toBeNull()
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await band.find({ type: 'Text', text: /^notes-web$/ })).toBeDefined()
  await band.unmount()

  const turnedOff = await $.command.run(typed('auto off'))
  expect(turnedOff.text).toMatch(/Color: none set for this project/)
  expect(turnedOff.text).not.toMatch(/Automatic colors: on/)
  expect(painted.at(-1)).toBeNull()

  // A color the person set stays when automatic colors are off.
  await $.command.run(typed('teal'))
  expect((await $.command.run(typed('auto off'))).text).toMatch(/Color: teal/)
  expect(painted.at(-1)).not.toBeNull()
})

test('what a session needs from you is said once', () => {
  const waits = (waitingFor?: string) => statusText({ status: 'waiting', ...(waitingFor === undefined ? {} : { waitingFor }) })

  expect(waits('input needed')).toBe('needs your input')
  expect(waits('permission prompt')).toBe('needs your permission')
  // No reason given, as from an older version.
  expect(waits()).toBe('needs your input')
  // Any other reason is said as Claude Code gives it.
  expect(waits('goal proposal')).toBe('needs you: goal proposal')
})

test('a time shows one unit, rounded down', () => {
  const MIN = 60_000
  const HOUR = 60 * MIN
  const lasted = (ms: number) => elapsedText(5_000, 5_000 + ms)

  expect(lasted(0)).toBe('just now')
  expect(lasted(MIN - 1)).toBe('just now')
  expect(lasted(MIN)).toBe('1m')
  expect(lasted(HOUR - 1)).toBe('59m')
  expect(lasted(HOUR + 20 * MIN)).toBe('1h')
  expect(lasted(3 * HOUR + 58 * MIN)).toBe('3h')
  expect(lasted(24 * HOUR - 1)).toBe('23h')
  expect(lasted(24 * HOUR)).toBe('1d')
  expect(lasted(50 * HOUR)).toBe('2d')
  // A clock set back never shows a time below zero, and a line with no start shows no time.
  expect(lasted(-HOUR)).toBe('just now')
  expect(elapsedText(undefined, 5_000)).toBeUndefined()
})

test('the band shows how long the status has lasted, and starts over when it changes', async ($, on) => {
  const store = engine(on)
  store.set('auto', true)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })

  for (const surface of ['terminal', 'desktop'] as const) {
    clock = 1_000_000
    await $.session.state({ status: 'busy' })
    await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
    const ui = await $.ui.mount({ ...BAND, surface })
    const text = async (match: RegExp) => ui.find({ type: 'Text', text: match })
    // At full strength, with no color: colors belong to the projects.
    expect((await text(/^just now$/))?.props).toMatchObject({ tabular: true })
    expect((await text(/^just now$/))?.props.color).toBeUndefined()
    expect((await text(/^just now$/))?.props.dimColor).toBeUndefined()

    // The same status reported again, even for another reason, doesn't start the time over.
    clock += 20 * 60_000
    await $.session.state({ status: 'waiting', waitingFor: 'input needed' })
    expect(await text(/^20m$/)).toBeDefined()
    expect(store.get('session:s-1')).toMatchObject({ status: 'waiting', since: 1_000_000 })

    // A new status does, and working is quiet, like idle.
    await $.session.state({ status: 'busy' })
    expect(await text(/^20m$/)).toBeUndefined()
    expect((await text(/^just now$/))?.props.color).toBeUndefined()
    expect((await text(/^just now$/))?.props.dimColor).toBe(true)
    expect((await text(/^working$/))?.props.color).toBeUndefined()
    expect((await text(/^working$/))?.props.dimColor).toBe(true)
    expect(store.get('session:s-1')).toMatchObject({ status: 'busy', since: clock })

    await $.session.state({ status: 'idle' })
    expect((await text(/^just now$/))?.props.dimColor).toBe(true)
    await ui.unmount()
  }
})

test('the times keep counting at the 15-second check while nothing else changes', async ($, on) => {
  engine(on).set('auto', true)
  let writes = 0
  on('state.set', { plugin: 'peacock', key: 'now' }, (_, e, next) => {
    writes += 1

    return next(e)
  })
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await band.find({ type: 'Text', text: /^just now$/ })).toBeDefined()
  expect(await board.find({ type: 'Text', text: /^now$/ })).toBeDefined()

  clock += 3 * 60_000
  await tick()
  expect(await band.find({ type: 'Text', text: /^3m$/ })).toBeDefined()
  expect(await board.find({ type: 'Text', text: /^3m$/ })).toBeDefined()

  // A check-in that changes no time on show has nothing to draw again.
  const before = writes
  expect(before).toBeGreaterThan(0)
  clock += 15_000
  await tick()
  expect(writes).toBe(before)
  expect(await band.find({ type: 'Text', text: /^3m$/ })).toBeDefined()
  await band.unmount()
  await board.unmount()
})

test('the board puts the longest wait first, then working, then idle, each with its time', async ($, on) => {
  const store = engine(on)
  store.set('details', true)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  clock = 100_000_000
  const ago = (minutes: number) => clock - minutes * 60_000
  const other = (id: string, name: string, more: object) => store.set(`session:${id}`, { id, name, root: `/work/${name}`, color: '#c9661a', glyph: '▲', at: clock, ...more })
  // By name alone these would come out in another order.
  other('s-2', 'a-short', { status: 'waiting', waitingFor: 'input needed', since: ago(2) })
  other('s-3', 'b-long', { status: 'waiting', waitingFor: 'input needed', since: ago(80) })
  // A session on an earlier version saves no start time: it is still listed, with no time.
  other('s-4', 'c-older', { status: 'waiting', waitingFor: 'input needed' })
  other('s-5', 'd-idle', { status: 'idle', since: ago(238) })
  other('s-6', 'e-busy', { status: 'busy', since: ago(6) })
  await $.command.run(typed('green'))

  const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const texts = (await seen(board)).map(node => node.text)
  expect(texts.filter(text => /^[a-e]-/.test(text))).toEqual(['b-long', 'a-short', 'c-older', 'e-busy', 'd-idle'])
  // Each under its own group, which says the status once for all of them.
  expect(texts.filter(text => /^((Needs you|Working|Idle|working|idle) .*|e-busy|a-short|d-idle)$/.test(text))).toEqual(['Needs you · 3 ⌄', 'a-short', 'Working · 1 ⌄', 'e-busy', 'Idle · 2 ⌄', 'd-idle'])
  const after = (name: string) => texts[texts.indexOf(name) + 1]
  expect(after('b-long')).toBe('1h')
  expect(after('a-short')).toBe('2m')
  // With no time, the next words are what it needs.
  // An older version's row says how to bring it up to date, then what it needs.
  expect(texts.slice(texts.indexOf('c-older') + 1, texts.indexOf('c-older') + 3)).toEqual(['update Peacock', 'Needs your input'])
  expect(after('e-busy')).toBe('6m')
  expect(after('d-idle')).toBe('3h')
  await board.unmount()
})

test('a damaged start time or a status from a newer version keeps the longest wait at the top', async ($, on) => {
  const store = engine(on)
  store.set('details', true)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  clock = 100_000_000
  const other = (id: string, name: string, more: object) => store.set(`session:${id}`, { id, name, root: `/work/${name}`, color: '#c9661a', glyph: '▲', at: clock, ...more })
  const waits = { status: 'waiting', waitingFor: 'input needed' }
  other('s-2', 'a-text', { ...waits, since: '99000000' })
  other('s-3', 'b-null', { ...waits, since: null })
  other('s-4', 'c-short', { ...waits, since: clock - 2 * 60_000 })
  other('s-5', 'd-newer', { status: 'failed', since: clock - 9 * 60_000 })
  other('s-6', 'e-long', { ...waits, since: clock - 10 * 60_000 })
  // The clock was set back after this one started waiting.
  other('s-7', 'f-ahead', { ...waits, since: clock + 60 * 60_000 })
  await $.command.run(typed('green'))

  const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const texts = (await seen(board)).map(node => node.text)
  expect(texts.filter(text => /^[a-f]-/.test(text))).toEqual(['e-long', 'c-short', 'f-ahead', 'a-text', 'b-null', 'd-newer'])
  // No time: the next words are what it needs.
  expect(texts[texts.indexOf('a-text') + 2]).toBe('Needs your input')
  expect(texts[texts.indexOf('f-ahead') + 1]).toBe('now')
  await board.unmount()
})

test('in a narrow window the band stays one line inside its border: the color code goes first, then the time, then the name is cut', async ($, on) => {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('blue'))
  await $.command.run(typed('show border'))
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })

  type Part = { type: string; text: string; props: Record<string, unknown>; children: Part[] }
  for (const surface of ['terminal', 'desktop'] as const) {
    for (const icon of ['show', 'hide'] as const) {
      await $.command.run(typed(`${icon} icon`))
      const ui = await $.ui.mount({ ...BAND, surface })
      const boxes = (await ui.findAll({ type: 'Box' })) as unknown as Part[]
      // One line tall. What doesn't fit wraps below it, a whole row away, where it is hidden.
      const line = boxes.find(box => box.props.flexWrap === 'wrap')
      expect(line?.props).toMatchObject({ height: 1, overflow: 'hidden', rowGap: 1, flexShrink: 1, minWidth: 0 })
      // The last part wraps first, so the order is what decides what goes. Neither of these is ever cut in half.
      const [, time, code] = boxes.filter(box => ['just now', COLORS.blue].includes(box.text) || box === line)
      expect([time?.text, code?.text]).toEqual(['just now', COLORS.blue])
      expect([time?.props.flexShrink, code?.props.flexShrink]).toEqual([0, 0])
      // The name gives way long before what the session needs, and both end in "…" and not at the border.
      const name = boxes.find(box => box.text === 'notes-web')
      const needs = boxes.find(box => box.text === 'needs your permission')
      expect(name?.props).toMatchObject({ flexShrink: 10_000, minWidth: 6 })
      expect(needs?.props).toMatchObject({ flexShrink: 1, minWidth: 0 })
      for (const text of ['notes-web', 'needs your permission']) {
        expect((await ui.find({ type: 'Text', text }))?.props.wrap).toBe('truncate-end')
      }
      await ui.unmount()
    }
  }
})

test('in a narrow board, a long title is cut before its time, and a thin line goes from the mark to what the session needs', async ($, on) => {
  const store = engine(on)
  store.set('auto', true)
  store.set('details', true)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  await $.command.run(typed('board'))

  const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const boxes = await board.findAll({ type: 'Box' })
  // What leads the row gives way, and the time beside it doesn't.
  const lead = boxes.find(box => box.props.justifyContent === 'space-between' && box.text === 'notes-web\u00a0(this session)now')
  expect(lead?.props.flexWrap).toBeUndefined()
  expect(boxes.some(box => box.text === 'notes-web' && box.props.flexShrink === 1 && box.props.minWidth === 0)).toBe(true)
  expect(boxes.some(box => box.text === 'now' && box.props.flexShrink === 0)).toBe(true)
  expect((await board.find({ type: 'Text', text: 'notes-web' }))?.props.wrap).toBe('truncate-end')
  // The words beside the name stay whole: the name is what gives way.
  expect(boxes.some(box => box.text === '\u00a0(this session)' && box.props.flexShrink === 0)).toBe(true)
  // The line below the mark is two pictures with nothing to say: a stem cut to the row's height, and the corner.
  const hooks = (await board.findAll({ type: 'Svg' })).filter(one => !isMark(one))
  expect(hooks.map(one => [one.props.width, one.props.height, one.props.alt])).toEqual([[18, 600, ''], [18, 20, '']])
  // Space between the rows shows where each starts and ends.
  expect(boxes.some(box => !box.text.startsWith('Needs you ·') && box.text.endsWith('Waiting for your answer') && box.props.flexDirection === 'column' && box.props.gap === 'sm')).toBe(true)
  await board.unmount()

  // A terminal draws no picture, so there the line is in characters. An idle session has nothing under it, and no line.
  const { board: plain, texts } = await readBoard($, 'terminal')
  expect(texts).toContain('╰─')
  await plain.unmount()
  await $.session.state({ status: 'idle' })
  for (const surface of ['desktop', 'terminal'] as const) {
    const { board: idle, texts: words } = await readBoard($, surface)
    expect(words).not.toContain('╰─')
    expect(surface === 'desktop' ? (await idle.findAll({ type: 'Svg' })).filter(one => !isMark(one)) : []).toEqual([])
    await idle.unmount()
  }
})

test('a title of a group is a card only where Claude Code can draw one', async ($, on) => {
  expect(['2.1.358', '2.1.359', '2.2.0', '3.0.0', '2.1.358-dev.1'].every(version => isVersionFrom(version, '2.1.358'))).toBe(true)
  expect(['2.1.357', '2.1.333', '2.0.999', '1.9.400', '', 'soon', '2.1'].some(version => isVersionFrom(version, '2.1.358'))).toBe(false)

  engine(on)
  let version: string | undefined
  on('session.version', () => {
    if (version === undefined) {
      throw new Error('unknown')
    }

    return { value: { version, base: version } } as never
  })
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  // An older version, or none that can be read: the board is all there, with an ordinary button.
  for (const known of [undefined, '2.1.333']) {
    version = known
    const { board, texts } = await readBoard($)
    expect(texts).toContain('Idle · 1 ⌄')
    expect(texts).toContain('notes-web')
    const group = (await board.findAll({ type: 'Button' })).find(node => node.key === 'board-group-Idle')
    expect(JSON.stringify(group?.children)).not.toContain('Box')
    await board.unmount()
  }
})

// Without this, a test that needs a card would end early and pass, having looked at nothing.
test('this Claude Code draws cards, so no test of one is skipped: it takes 2.1.358 or later', async ($, on) => {
  engine(on)
  expect(await cardProbe(on)($)).toBe(true)
})

test('where Claude Code can draw a card, a group title has room around it and an arrow level with it', async ($, on) => {
  engine(on)
  on('session.version', () => ({ value: { version: '2.1.358', base: '2.1.358' } }) as never)
  if (!(await cardProbe(on)($))) {
    return
  }
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const { board, texts } = await readBoard($)
  // The app's own arrow is a picture with nothing to say.
  expect(texts).toContain('Idle · 1')
  // The app's box around it keeps off the words, and the room is the same as at the sides of every row.
  const title = (await board.findAll({ type: 'Button' })).find(node => node.key === 'board-group-Idle')
  expect(JSON.stringify(title)).toContain('"paddingX":1,"paddingY":"xs"')
  expect((await board.findAll({ type: 'Box' })).some(node => String(node.key).startsWith('board-s-') && node.props.paddingX === 1)).toBe(true)
  const arrow = async () => (await board.findAll({ type: 'Svg' })).filter(node => node.props.width === 12).map(node => [node.props.width, node.props.alt, node.props.source])
  const open = await arrow()
  expect(open).toHaveLength(1)
  await board.press({ key: 'board-group-Idle' })
  const shut = await arrow()
  expect(shut).toHaveLength(1)
  expect(shut).not.toEqual(open)
  await board.unmount()
  // A terminal draws no picture.
  const { board: plain, texts: words } = await readBoard($, 'terminal')
  expect(words).toContain('Idle · 1 ›')
  await plain.unmount()
})

test('a group folds and opens again, and a long Idle group shows its newest', async ($, on) => {
  const store = engine(on)
  clock = 100_000_000
  const other = (id: string, name: string, more: object = {}) => store.set(`session:${id}`, { id, name, root: `/work/${name}`, color: '#c9661a', glyph: '▲', status: 'idle', at: clock, ...more })
  other('ask', 'asks', { status: 'waiting', since: clock })
  other('busy', 'works', { status: 'busy', since: clock })
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  // This session has been idle for longer than any other.
  const me = store.get('session:s-1') as object
  for (let at = 1; at <= 5; at += 1) {
    other(`i-${at}`, `idle-${at}`, { since: clock + at * 60_000 })
  }
  clock += 10 * 60_000
  for (const key of [...store.keys()].filter(key => key.startsWith('session:'))) {
    store.set(key, { ...(store.get(key) as object), at: clock })
  }
  expect(me).toBeDefined()
  await $.command.run(typed('board'))
  const names = async (surface: 'desktop' | 'terminal' = 'desktop') => {
    const { board, texts } = await readBoard($, surface)
    // An ordinary button, so it looks like one before the pointer is on it.
    const more = (await board.findAll({ type: 'Button' })).filter(node => node.key === 'board-more' && node.props.plain === undefined).map(node => String(node.props.label))
    await board.unmount()

    return [...texts.filter(text => /^(asks|works|idle-\d|notes-web|(Working|Idle) ·.*)$/.test(text)), ...more]
  }
  const press = async (key: string) => {
    const { board } = await readBoard($)
    await board.press({ key })
    await board.unmount()
  }
  // Six: "Show more" would take the room of the one it hides, so all show, the last to finish first.
  expect(await names()).toEqual(['asks', 'Working · 1 ⌄', 'works', 'Idle · 6 ⌄', 'idle-5', 'idle-4', 'idle-3', 'idle-2', 'idle-1', 'notes-web'])
  // Two more, one with a damaged time: five show, and this session is always one of them.
  other('i-6', 'idle-6', { since: clock })
  other('i-7', 'idle-7', { since: 'soon' })
  await tick()
  const cut = ['asks', 'Working · 1 ⌄', 'works', 'Idle · 8 ⌄', 'idle-6', 'idle-5', 'idle-4', 'idle-3', 'notes-web', 'Show more · 3']
  expect(await names()).toEqual(cut)
  await press('board-more')
  const all = await names('terminal')
  expect(all).toContain('idle-7')
  expect(all).toContain('idle-1')
  expect(all.at(-1)).toBe('Show less')
  await press('board-more')
  expect(await names()).toEqual(cut)

  await press('board-group-Idle')
  expect(await names()).toEqual(['asks', 'Working · 1 ⌄', 'works', 'Idle · 8 ›'])
  await press('board-group-Working')
  expect(await names()).toEqual(['asks', 'Working · 1 ›', 'Idle · 8 ›'])
  // Where a surface draws only a button's label, it says the same.
  const { board } = await readBoard($)
  expect((await board.findAll({ type: 'Button' })).map(node => node.props.label)).toEqual(['Needs you · 1, open', 'Working · 1, folded', 'Idle · 8, folded'])
  await board.unmount()
  await press('board-group-Idle')
  await press('board-group-Working')
  expect(await names()).toEqual(cut)
  // Nothing of it is saved.
  expect(JSON.stringify([...store.entries()])).not.toMatch(/folded|isAllIdle/)
})

test('the board is grouped by what each session needs, with a color or without, and says when it is paused', async ($, on) => {
  const store = engine(on)
  const other = (id: string, name: string, more: object) => store.set(`session:${id}`, { id, name, root: `/work/${name}`, color: '#c9661a', glyph: '▲', status: 'idle', at: 999_000, ...more })
  other('s-2', 'payments-api', {})
  other('s-3', 'scratch', { isPlain: true, status: 'waiting', waitingFor: 'input needed' })
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('green'))
  await $.command.run(typed('board'))

  for (const surface of ['desktop', 'terminal'] as const) {
    const { board, texts } = await readBoard($, surface)
    // A session that waits is first, also with no color. A group with nobody in it isn't there.
    expect(texts.filter(text => /^((Needs you|Working|Idle) .*|scratch|payments-api|notes-web)$/.test(text))).toEqual(['Needs you · 1 ⌄', 'scratch', 'Idle · 2 ⌄', 'notes-web', 'payments-api'])
    // The title, then the sessions.
    expect([texts[0], texts[1]]).toEqual(['Sessions', 'Needs you · 1 ⌄'])
    expect(texts.join()).not.toMatch(/is paused/)
    await board.unmount()
  }

  await $.command.run(typed('pause'))
  const { board, texts } = await readBoard($)
  expect(texts.indexOf('Peacock for Claude is paused, so no colors show.')).toBeGreaterThan(texts.indexOf('payments-api'))
  await board.unmount()
})

// What Claude's tool answers, as text, for the words after /peacock.
type Caller = { tool: { call: (e: never) => Promise<unknown> } }
const claudeRuns = async ($: Caller, args: string): Promise<string> => JSON.stringify(await $.tool.call({ tool: 'mcp__peacock__peacock', args } as never))

// The person sends Claude a message, which is when the mod lists its tool.
const says = ($: { prompt: { submit: (e: never) => Promise<unknown> } }, text: string): Promise<unknown> => $.prompt.submit({ text, wait: false, origin: { kind: 'composer' } } as never)

test('a command Claude runs that fails is told to Claude, and the next one works', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/work/notes-web', surface: 'desktop', isInteractive: true })
  await says($, 'make Peacock teal')
  refusesSaves = true

  try {
    expect(await claudeRuns($, 'color teal')).toMatch(/isError.*could not run that command/)
  } finally {
    refusesSaves = false
  }
  expect(await claudeRuns($, 'color teal')).toMatch(/notes-web is now teal/)
  expect(store.get('look:/work/notes-web')).toMatchObject({ color: '#0a7c74' })
})

test('Claude can run Peacock for Claude from plain words, and it is on to begin with', async ($, on) => {
  const store = engine(on)
  tools.length = 0
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })

  // A start and a command list no tool: that kept the desktop app's spinner going. The first message does, once.
  await $.command.run(typed('ask'))
  expect(tools).toEqual([])
  await says($, 'make Peacock teal')
  await says($, 'now blue')

  // On to begin with, with nothing saved and nothing said in the status.
  expect(tools.map(tool => tool.name)).toEqual(['peacock'])
  expect(tools[0]!.description).toContain('backdrop <scene>')
  expect(tools[0]!.description).not.toMatch(/clear all|peacock ask/)
  // It is for requests about Peacock for Claude only.
  expect(tools[0]!.description).toContain('only when they name Peacock')
  expect(store.has('ask')).toBe(false)
  expect((await $.command.run(typed('ask'))).text).toMatch(/plain words is on/)
  expect((await $.command.run(typed('status'))).text).not.toMatch(/Ask Claude/)

  // Claude asks for a color and an icon, as the person would type them.
  expect(await claudeRuns($, 'color teal')).toMatch(/notes-web is now teal/)
  await claudeRuns($, '/peacock icon 🚀')
  expect(store.get('look:/work/notes-web')).toEqual({ color: '#0a7c74', glyph: '🚀' })

  // Kept for the person: Claude can't wipe everything or turn its own access on or off.
  store.set('favorites', { work: '#2f6fd0' })
  expect(await claudeRuns($, 'clear all')).toMatch(/Only the person can run/)
  expect(store.get('favorites')).toEqual({ work: '#2f6fd0' })
  expect(await claudeRuns($, 'ask off')).toMatch(/Only the person can run/)
  expect(store.has('ask')).toBe(false)
})

test('asking in plain words while ask is off offers to turn it on', async ($, on) => {
  const store = engine(on)
  tools.length = 0
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })

  // Off: the tool stays, in one short line, and the status says so.
  const said = await $.command.run(typed('ask off'))
  expect(said.text).toMatch(/Claude can no longer run Peacock for Claude/)
  expect(said.text).toMatch(/- Ask Claude: off/)
  await says($, 'make Peacock teal')
  expect(tools).toHaveLength(1)
  expect(tools[0]!.description).not.toContain('\n')
  expect(tools[0]!.description).toContain('only when the person names Peacock')
  expect(tools[0]!.description.length).toBeLessThan(300)

  try {
    // Claude can't turn it on by itself, and that asks nothing.
    asks.length = 0
    expect(await claudeRuns($, 'ask on')).toMatch(/Only the person can run/)
    expect(asks).toEqual([])

    // No: nothing changes, and it stays off.
    saysYes = false
    expect(await claudeRuns($, 'color teal')).toMatch(/Nothing was changed/)
    expect(asks).toHaveLength(1)
    expect(store.get('ask')).toBe(false)
    expect(store.has('look:/work/notes-web')).toBe(false)
  } finally {
    saysYes = true
  }

  // Yes: two changes asked for together get one question, and both are made.
  asks.length = 0
  const [color] = await Promise.all([claudeRuns($, 'color teal'), claudeRuns($, 'backdrop firefly')])
  expect(asks).toHaveLength(1)
  expect(color).toMatch(/notes-web is now teal/)
  expect(store.get('ask')).toBe(true)
  expect(store.get('look:/work/notes-web')).toEqual({ color: '#0a7c74', scene: 'firefly', strength: 'soft' })
  await says($, 'thanks')
  expect(tools.at(-1)!.description).toContain('backdrop <scene>')

  // On now, so the next one just runs.
  await claudeRuns($, 'color blue')
  expect(asks).toHaveLength(1)
})

test('ask turned off before stays off at start, and through clear all', async ($, on) => {
  const store = engine(on)
  store.set('ask', false)
  tools.length = 0
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await says($, 'hello')
  expect(tools).toHaveLength(1)
  expect(tools[0]!.description).toContain('It is off')

  await $.command.run(typed('clear all'))
  expect(store.get('ask')).toBe(false)
})

test('a session that takes no tools from mods still gets its colors', async ($, on) => {
  const store = engine(on)
  store.set('look:/work/notes-web', { color: '#0a7c74' })
  painted.length = 0
  refusesTools = true
  try {
    await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
    expect(painted.at(-1)).not.toBeNull()
    expect(painted).not.toHaveLength(0)
    await says($, 'hello')
    // The refusal stops nothing that comes after it: this session has been written in, so it shows who else waits.
    store.set('nudges', true)
    expect(await nudgeSeen($, store)()).toEqual(['Asks: Which simulator should I use?'])
    expect((await $.command.run(typed('blue'))).text).toMatch(/notes-web is now blue/)
  } finally {
    refusesTools = false
  }
})

test('saving over a favorite asks first, typed or from Claude', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('teal'))
  asks.length = 0
  await $.command.run(typed('favorite save work'))
  // The same color again replaces nothing, so it asks nothing.
  await $.command.run(typed('favorite save work'))
  expect(asks).toEqual([])
  await $.command.run(typed('blue'))

  try {
    saysYes = false
    expect((await $.command.run(typed('favorite save work'))).text).toMatch(/Nothing was saved. "work" is still #0a7c74/)
    expect(await claudeRuns($, 'favorite save work')).toMatch(/Nothing was saved/)
    expect(asks).toHaveLength(2)
    expect(store.get('favorites')).toEqual({ work: '#0a7c74' })
  } finally {
    saysYes = true
  }

  expect(await claudeRuns($, 'favorite save work')).toMatch(/Saved/)
  expect(store.get('favorites')).toEqual({ work: COLORS.blue })
})

// Two installed copies: this one's store is what engine() returns, and the others are files beside it.
const copies = (on: TestOn, files: Record<string, { mtimeMs: number; text: string }>) => {
  const folder = '/home/ada/.claude/plugins/store'
  on('env.get', (_, e) => ({ value: (e as { name: string }).name === 'HOME' ? '/home/ada' : undefined }))
  on('fs.list', (_, e) => {
    if ((e as { path?: string }).path !== folder) {
      throw new Error('ENOENT')
    }

    return { value: Object.entries(files).map(([name, { mtimeMs, text }]) => ({ name, kind: 'file', size: text.length, mtimeMs, isLink: false })) } as never
  })
  disk = path => files[path.slice(folder.length + 1)]?.text
}
const start = { cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true } as const

test('a second copy brings over the colors saved by the first, once, and replaces nothing', async ($, on) => {
  const store = engine(on)
  store.set('look:/work/mine', { color: '#5c63d6', scene: 'bubbles', strength: 'bold' })
  store.set('ask', false)
  copies(on, {
    'peacock_old-1.json': { mtimeMs: 1, text: JSON.stringify({ 'look:/work/notes-web': { color: '#c2372f' }, 'look:/work/older': { color: '#1f8a4c' } }) },
    'peacock_github-2.json': {
      mtimeMs: 2,
      text: JSON.stringify({
        'look:/work/notes-web': { color: '#0a7c74', scene: 'bubbles' },
        'look:/work/mine': { color: '#0a7c74' },
        places: ['accent', 'band', 'backdrop'],
        favorites: { work: '#2f6fd0' },
        ask: true,
        'session:s-9': { id: 's-9', at: 999_999 },
      }),
    },
    'another-plugin_x.json': { mtimeMs: 3, text: JSON.stringify({ 'look:/work/notes-web': { color: '#000000' } }) },
  })
  await $.session.start(start)

  // The newest copy wins, an older one fills the gaps, and other plugins' files are not read.
  expect(store.get('look:/work/notes-web')).toEqual({ color: '#0a7c74', scene: 'bubbles' })
  expect(store.get('look:/work/older')).toEqual({ color: '#1f8a4c' })
  expect(store.get('places')).toEqual(['accent', 'band', 'backdrop'])
  expect(store.get('favorites')).toEqual({ work: '#2f6fd0' })
  // What was set here stays, and the other copy's sessions are not this copy's.
  expect(store.get('look:/work/mine')).toEqual({ color: '#5c63d6', scene: 'bubbles', strength: 'bold' })
  expect(store.get('ask')).toBe(false)
  expect(store.has('session:s-9')).toBe(false)

  // A color cleared afterwards stays cleared in the next session.
  store.delete('look:/work/notes-web')
  await $.session.start(start)
  expect(store.has('look:/work/notes-web')).toBe(false)
})

// The app's own places for a pet, and the app's layout as measured on screenshots.
async function petPlaces($: TestEngine, on: TestOn) {
  engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  // One spot beside the message box, as in the app: the old one goes when the sizes change.
  let spot: { unmount: () => Promise<void> } | undefined
  const beside = async (floatColumns: number, maxColumns: number): Promise<void> => {
    await spot?.unmount()
    spot = await $.ui.mount({ plugin: 'peacock', component: 'BesidePrompt', surface: 'desktop', props: { maxColumns, floatRows: 14, floatColumns, isWorking: false, view: {} } } as never)
  }
  const source = async (scene: string): Promise<string> => {
    const ui = await $.ui.mount({ plugin: 'peacock', component: 'Backdrop', surface: 'desktop', props: { scene: `peacock-${scene}${isPet(scene) ? '' : '-bold'}-${COLORS.green!.slice(1)}`, plugin: 'peacock', glass: { blur: 0, opacity: 0.4 } } } as never)
    const drawn = await ui.find({ type: 'Svg' })
    await ui.unmount()

    return String(drawn?.props.source)
  }
  // Where the pet's left edge is in a window this wide, in points from the window's left edge, as a browser reads the
  // drawing: counted from the right edge, or from the left in a window wider than the drawing names.
  const inWindow = (svg: string, width: number): number => {
    const right = Number(/<svg x="100%" y="100%" overflow="visible"><g class="sb"><g transform="translate\(-([\d.]+) /.exec(svg)?.[1])
    const [, from, moved] = /@media \(min-width:(\d+)px\)\{\.sb\{transform:translateX\(calc\(([\d.]+)px - 100vw\)\)\}\}/.exec(svg) ?? []

    return from !== undefined && width >= Number(from) ? Number(moved) - right : width - right
  }

  const band = () => $.ui.mount({ plugin: 'peacock', component: 'AbovePrompt', surface: 'desktop', props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 80, scroll: { offset: 0, bodyRows: 10 }, view: {} } } as never)
  const inBand = async (): Promise<number> => (await (await band()).findAll({ type: 'Svg' })).filter(svg => String(svg.props.source).includes('class="eyes"')).length
  const panel = async (bodyColumns: number) => $.ui.mount({ ...PANE, props: { ...PANE.props, bodyColumns }, surface: 'desktop' })
  // The app, as measured on screenshots: the list of sessions, the chat and a side panel share the window. The message
  // box is in the middle of the chat, 770 points wide or what fits. The app gives widths in columns of its own text
  // size, rounded down, and no points. A pet shows large in the room beside the box, or small in the band, and never
  // behind the chat, the box or a panel.
  const lay = async (pet: 'cat' | 'dog' | 'penguin' | 'redpanda', window: number, list: number, side: number, column: number, isTold = true): Promise<boolean> => {
    const chat = window - list - side
    const box = Math.min(770, chat - 64)
    const gap = (chat - box) / 2
    const which = `${pet} in ${window}, list ${list}, panel ${side}, column ${column}`
    await beside(Math.floor(chat / column), Math.max(0, Math.floor((gap - 16) / column)))
    // The app draws a docked pane again when the widths change.
    const docked = side > 0 && isTold ? await panel(Math.floor((side - 48) / column)) : undefined
    const svg = await source(pet)
    const isLarge = svg.includes('class="eyes"')
    expect(await inBand(), which).toBe(isLarge ? 0 : 1)
    if (isLarge) {
      const left = inWindow(svg, window)
      expect(left, which).toBeGreaterThanOrEqual(list + chat - gap + 8)
      expect(left + PET_WIDTH[pet], which).toBeLessThanOrEqual(list + chat)
    } else {
      // Only where there is no room to speak of.
      expect(gap, which).toBeLessThan(PET_WIDTH[pet] + 32 + 12)
    }
    await docked?.unmount()

    return isLarge
  }

  return { beside, source, inWindow, band, inBand, lay }
}

test('the cat and dog sit next to the message box, whatever the window, side panel or list of sessions', async ($, on) => {
  const { beside, source, inWindow, band, inBand } = await petPlaces($, on)
  expect((await $.command.run(typed('green'))).text).toMatch(/green/)
  expect((await $.command.run(typed('pet cat'))).text).toMatch(/cat/)

  // Before the app has said how wide the chat is, a pet is where it always was, near the window's right edge.
  expect(await source('cat')).toBe(sceneSvg({ pet: 'cat', color: COLORS.green! }))
  expect((await source('cat')).includes('<svg x="100%" y="100%"')).toBe(true)

  // Each case was measured in the app: the chat's part in columns, the room beside the message box in columns, the
  // window's width in points, and where the message box ends, in points from the left edge of the chat's part.
  // A full window (1512 points), the list of sessions open, no panel: the box ends at 1013 and the gap is 245 wide.
  await beside(160, 29)
  const first = await source('cat')
  // Clear of the message box and its shadow, with room to spare at its right.
  for (const pet of ['cat', 'dog'] as const) {
    expect(inWindow(await source(pet), 1512) - 254 - 1013).toBeGreaterThanOrEqual(20)
    expect(inWindow(await source(pet), 1512) - 254 - 1013).toBeLessThan(50)
  }

  // The same window made about half as wide (1209 points), no panel: 121 columns and 10 beside the box, a gap of 95
  // points. This is the case that used to read as an open panel and put the cat behind the chat. The big cat has no
  // room, so the backdrop draws none and the band draws a small one. Never both.
  const away = async (pet: 'cat' | 'dog') => {
    expect(await source(pet)).toBe(sceneSvg({ pet, color: COLORS.green! }, false, { isAway: true }))
    expect((await source(pet)).includes('class="eyes"')).toBe(false)
  }
  await beside(121, 10)
  await away('cat')
  expect(await inBand()).toBe(1)
  // Going back to the full window gives the first place again: nothing is remembered from the smaller one.
  await beside(160, 29)
  expect(await source('cat')).toBe(first)
  expect(await inBand()).toBe(0)

  // A panel of about 280 points open in the full window: 124 columns and 11 beside the box. No room: in the band.
  await beside(124, 11)
  await away('cat')
  expect(await inBand()).toBe(1)
  // A narrower panel leaves 13 columns, a gap of 118 points: not quite the cat's 120. One more column and it fits,
  // next to the box. The dog is wider and needs 162 points.
  await beside(128, 13)
  await away('cat')
  await beside(130, 14)
  expect(await inBand()).toBe(0)
  await away('dog')
  await beside(140, 19)
  expect(await inBand()).toBe(0)

  // A pane that is not docked beside the chat is no side panel.
  await beside(192, 47)
  const open = await source('cat')
  const inline = await $.ui.mount({ ...PANE, props: { ...PANE.props, placement: 'inline' }, surface: 'desktop' })
  expect(await source('cat')).toBe(open)
  await inline.unmount()

  // With the band off, the small one sits by itself on top of the message box, and only while the big one has no room.
  expect((await $.command.run(typed('hide band'))).text).toMatch(/band/)
  await beside(103, 2)
  await away('cat')
  const alone = await band()
  expect(await inBand()).toBe(1)
  expect((await seen(alone)).length).toBe(0)
  await beside(160, 29)
  expect(await inBand()).toBe(0)
  expect((await $.command.run(typed('show band'))).text).toMatch(/band/)
  // A scene that fills the window stays as it is.
  expect(await source('bubbles')).toBe(sceneSvg({ scenery: { scene: 'bubbles', strength: 'bold' }, color: COLORS.green! }))
  await beside(160, 29)
  expect((await (await band()).findAll({ type: 'Svg' })).length).toBe(0)
})

test('the pet is never behind the chat or a panel in the two layouts that hid it, or with one of the app\'s own panels open', async ($, on) => {
  const { lay } = await petPlaces($, on)
  await $.command.run(typed('green'))
  // The window that put the dog behind the chat, a blur at the right end of the nudge: text a little larger, so a
  // column is 7.2 points and not the 7.86 it was taken to be.
  await $.command.run(typed('pet dog'))
  expect(await lay('dog', 1380, 253, 0, 7.2)).toBe(true)
  // The board open at the right and the list closed, which once sent the pet behind the board.
  expect(await lay('dog', 1512, 0, 308, 7.86)).toBe(true)
  await $.command.run(typed('pet cat'))
  // One of the app's own panels, which nothing tells of, with the list open.
  for (const side of [281, 392, 620]) {
    for (const column of [6, 7.2, 7.86, 9.4]) {
      await lay('cat', 2056, 254, side, column, false)
    }
  }
})

// Every pet, at every text size, from a small window to a very wide one.
for (const pet of ['cat', 'dog', 'penguin', 'redpanda'] as const) {
  for (const column of [6, 7.2, 7.86, 9.4]) {
    test(`the ${pet} is in clear view in every window, with the list and a side panel open or closed, where a column is ${column} points`, async ($, on) => {
      const { lay } = await petPlaces($, on)
      await $.command.run(typed('green'))
      await $.command.run(typed(`pet ${pet}`))
      let large = 0
      for (const window of [1000, 1209, 1380, 1512, 1728, 2560]) {
        for (const [list, side] of [[0, 0], [254, 0], [330, 0], [0, 281], [254, 281], [0, 392], [254, 620]] as const) {
          if (window - list - side >= 420) {
            large += (await lay(pet, window, list, side, column)) ? 1 : 0
          }
        }
      }
      expect(large).toBeGreaterThan(15)
    })
  }
}

test('a project thread keeps its own place for the cat, whatever the chat\'s width', async ($, on) => {
  engine(on)
  on('env.get', (_, e) => ({ value: (e as { name: string }).name === 'CLAUDE_CODE_PROJECTS_SESSION' ? '1' : undefined }))
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })

  for (const [floatColumns, maxColumns] of [[160, 29], [124, 2]] as const) {
    await $.ui.mount({ plugin: 'peacock', component: 'BesidePrompt', surface: 'desktop', props: { maxColumns, floatRows: 14, floatColumns, isWorking: false, view: {} } } as never)
  }
  const ui = await $.ui.mount({ plugin: 'peacock', component: 'Backdrop', surface: 'desktop', props: { scene: `peacock-cat-${COLORS.green!.slice(1)}`, plugin: 'peacock', glass: { blur: 0, opacity: 0.4 } } } as never)
  expect((await ui.find({ type: 'Svg' }))?.props.source).toBe(sceneSvg({ pet: 'cat', color: COLORS.green! }, true))
})

// ---- Nudges: the card above the message box when another session needs the person. ----
const asking = { id: 's-2', name: 'web', root: '/w', color: COLORS.blue, glyph: '○', status: 'waiting', since: 940_000, at: 1_000_000, canTell: true }
const simulator = { id: 'toolu_9', text: 'Which simulator should I use?', options: ['iPhone 16', 'iPad Air'] }
const nudgeTexts = async (ui: Parameters<typeof seen>[0]) => (await seen(ui)).map(node => node.text)

test('nudges are off to begin with, and turned on they draw another session\'s question above the band, and nothing on it answers', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  await $.command.run(typed('green'))
  store.set('session:s-2', { ...asking, doing: { text: 'Asks: Which simulator should I use?', question: simulator } })
  await $.prompt.submit({ text: 'hello' } as never)
  await tick()
  let band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await band.find({ type: 'Button', key: 'peacock-nudge-hide-0' })).toBeUndefined()
  await band.unmount()
  expect((await $.command.run(typed('status'))).text).toMatch(/Places on: accent, band, icon\n[^]*nudges/)

  // One command, from a new install. It turns on nothing else.
  const shown = await $.command.run(typed('show nudges'))
  expect(shown.text).toMatch(/^Turned on nudges\.\n/)
  expect(store.has('details')).toBe(false)
  // One nudge is two lines: what the session is about, and what it needs with its project. Nothing on it answers.
  for (const surface of ['desktop', 'terminal'] as const) {
    const band = await $.ui.mount({ ...BAND, surface })
    const texts = await nudgeTexts(band)
    expect(texts).toContain('web')
    expect(texts).toContain('1m')
    expect(texts).toContain('Asks: Which simulator should I use?')
    expect(texts.some(text => text.includes('iPhone 16'))).toBe(false)
    expect((await band.findAll({ type: 'Button' })).map(node => node.props.label)).toEqual(['Hide web'])
    // The band's own row is still there, under the nudge.
    expect(texts).toContain('notes-web')
    await band.unmount()
  }
  // A survey holds the band, or the person collapsed it: the card stays out of the way.
  for (const props of [{ hasSurvey: true }, { isCollapsed: true }]) {
    band = await $.ui.mount({ ...BAND, props: { ...BAND.props, ...props }, surface: 'desktop' })
    expect(await band.find({ type: 'Button', key: 'peacock-nudge-hide-0' })).toBeUndefined()
    await band.unmount()
  }

  // Hidden again: nothing draws, and nothing of the nudges' own is saved.
  store.set('session:s-2', { ...asking, doing: { text: 'Asks: Again?', question: { ...simulator, id: 'toolu_10', text: 'Again?' } } })
  await tick()
  // One nudge or many: either word works.
  expect((await $.command.run(typed('hide nudge'))).text).toMatch(/Turned off nudges\./)
  band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await band.find({ type: 'Button', key: 'peacock-nudge-hide-0' })).toBeUndefined()
  await band.unmount()
  expect([...store.keys()].filter(key => /nudge|answer/.test(key))).toEqual(['nudges'])
})

// What a nudge says, looked for anew, with another session waiting. Empty while there is none.
const nudgeSeen = ($: TestEngine, store: Map<string, unknown>) => async (): Promise<string[]> => {
  store.set('session:s-2', { ...asking, waitingFor: 'permission prompt', doing: { text: 'Asks: Which simulator should I use?', question: simulator } })
  await tick()
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const texts = (await band.find({ type: 'Button', key: 'peacock-nudge-hide-0' })) === undefined ? [] : await nudgeTexts(band)
  await band.unmount()

  return texts.filter(text => /^(Asks|Needs)/.test(text))
}

// What was saved before nudges and the board's details were apart, and whether nudges showed then. That is what stays.
for (const [details, places, isNudging] of [
  [undefined, undefined, false],
  [undefined, ['accent', 'band', 'nudges'], false],
  [true, undefined, true],
  [true, ['accent', 'band'], true],
  [true, ['accent', 'band', 'no-nudges'], false],
  [false, undefined, false],
  [false, ['accent', 'band', 'nudges'], false],
  ['yes', 7, false],
] as const) {
  test(`nudges and the board's details never turn each other on or off: ${JSON.stringify([details ?? null, places ?? null])}`, async ($, on) => {
    const store = engine(on)
    await $.session.start(start)
    await $.command.run(typed('status'))
    const nudge = nudgeSeen($, store)
    const reset = () => {
      store.delete('nudges')
      for (const [key, value] of [['details', details], ['places', places]] as const) {
        value === undefined ? store.delete(key) : store.set(key, value)
      }
    }
    reset()
    expect((await nudge()).length > 0).toBe(isNudging)
    // Details off and on again, or another place turned on, leaves nudges as they were.
    for (const words of ['hide activity', 'show activity', 'show messages', 'hide activity']) {
      await $.command.run(typed(words))
      expect((await nudge()).length > 0, words).toBe(isNudging)
    }
    // And nudges leave the details as they were.
    reset()
    await $.command.run(typed('show nudges'))
    expect((await nudge()).length > 0).toBe(true)
    await $.command.run(typed('hide nudges'))
    expect(await nudge()).toEqual([])
    expect(store.get('details')).toBe(details)
  })
}

test('with the details hidden a nudge says only what the session waits for, never the question', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  await $.command.run(typed('status'))
  const nudge = nudgeSeen($, store)
  store.set('details', false)
  store.set('nudges', true)
  expect(await nudge()).toEqual(['Needs your permission'])
  store.delete('details')
  expect(await nudge()).toEqual(['Asks: Which simulator should I use?'])
  // Clearing everything is starting over: nudges off.
  await $.command.run(typed('clear all'))
  expect(store.has('nudges')).toBe(false)
  expect(await nudge()).toEqual([])
})

test('a nudge never shows what it should not: a new session, this session, a stale or damaged line, a paused mod', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  store.set('look:/work/notes-web', { color: COLORS.green })
  store.set('details', true)
  const row = { ...asking, doing: { text: 'Asks: Which simulator should I use?', question: simulator } }
  const shows = async (): Promise<boolean> => {
    await tick()
    const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
    const has = (await band.find({ type: 'Button', key: 'peacock-nudge-hide-0' })) !== undefined
    await band.unmount()

    return has
  }
  store.set('session:s-2', row)
  // A session the person hasn't written in yet stays as the app drew it.
  expect(await shows()).toBe(false)
  // A command is writing in it too: the app doesn't send one as a message, so a session used only for commands counts.
  await $.command.run(typed('status'))
  expect(await shows()).toBe(true)
  // Its session stopped checking in: left by a crash.
  store.set('session:s-2', { ...row, at: clock - 61_000 })
  expect(await shows()).toBe(false)
  store.delete('session:s-2')
  // This session's own question is its own dialog.
  store.set('session:s-1', { ...(store.get('session:s-1') as object), status: 'waiting', doing: row.doing })
  expect(await shows()).toBe(false)
  // Damaged, or from a newer version.
  for (const doing of [null, 7, 'text', [], {}, { text: 9 }, { text: ' \n ' }]) {
    store.set('session:s-2', { ...asking, doing })
    expect(await shows(), JSON.stringify(doing)).toBe(false)
  }
  for (const bad of [null, 7, 'row', { id: 's-2' }, { ...row, name: 7 }]) {
    store.set('session:s-2', bad)
    expect(await shows(), JSON.stringify(bad)).toBe(false)
  }
  // Busy, or idle without having finished anything: nobody is waited on.
  store.set('session:s-2', { ...asking, status: 'busy', doing: { text: 'Running a command' } })
  expect(await shows()).toBe(false)
  store.set('session:s-2', { ...asking, status: 'idle', doing: { text: 'Ready for your next message' } })
  expect(await shows()).toBe(false)
  store.set('session:s-2', { ...asking, status: 'idle', doing: { text: 'You stopped it' } })
  expect(await shows()).toBe(false)
  // The mod paused.
  store.set('session:s-2', row)
  expect(await shows()).toBe(true)
  await $.command.run(typed('pause'))
  expect(await shows()).toBe(false)
})

test('a nudge says what a session waits for, and never has a button that answers', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  await $.command.run(typed('green'))
  await $.command.run(typed('show nudges'))
  await $.prompt.submit({ text: 'hello' } as never)
  const card = async (doing: unknown, more: Record<string, unknown> = {}) => {
    store.set('session:s-2', { ...asking, ...more, doing })
    await tick()
    const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
    const texts = await nudgeTexts(band)
    const buttons = (await band.findAll({ type: 'Button' })).map(node => node.props.label)
    const marks = (await band.findAll({ type: 'Svg' })).filter(node => String(node.props.source).includes('#cc8500')).map(() => 'needs you')
    const icons = [...texts.filter(text => text === '○' || text === '·'), ...marks].join()
    await band.unmount()

    return { texts, buttons, icons }
  }
  // Permission is asked for there, never given from here: nothing but Hide.
  let seen = await card({ text: 'Asks to run a command: install the test packages' })
  expect(seen.texts).toContain('Asks to run a command: install the test packages')
  expect(seen.buttons).toEqual(['Hide web'])
  seen = await card({ text: 'Waiting for your answer' })
  expect(seen.texts).toContain('Waiting on you')
  // A session that has only finished its reply doesn't need you: no nudge, however fresh.
  seen = await card({ text: 'Finished, ready for your next message' }, { status: 'idle', since: clock - 60_000 })
  expect(seen.buttons).toEqual([])
  expect(seen.texts.join(' ')).not.toMatch(/Ready for your reply|Finished/)
  // A question shows as the board says it, never with its answers, also when an older version marked it answerable.
  seen = await card({ text: 'Asks: Which simulator should I use?', question: { ...simulator, canAnswer: true, multi: true, more: 2 } })
  expect(seen.buttons).toEqual(['Hide web'])
  expect(seen.texts).toContain('Asks: Which simulator should I use?')
  expect(seen.texts.some(text => /iPhone|Possible answers/.test(text))).toBe(false)
  // The board's mark for one that needs you, whatever the project's icon and color, and with icons hidden too.
  expect(seen.icons).toBe('needs you')
  seen = await card({ text: 'Asks: Which?', question: simulator }, { isPlain: true })
  expect(seen.icons).toBe('needs you')
  await $.command.run(typed('hide icon'))
  seen = await card({ text: 'Asks: Which?', question: simulator })
  expect(seen.icons).toBe('needs you')
  // Very long, with control characters: cut and cleaned by the time it is drawn.
  seen = await card({ text: `Asks: Deploy${' now'.repeat(400)}\u001b[31m`, question: { id: 'q', text: 'x', options: ['Ok'] } })
  expect(seen.texts.every(text => text.length <= 200 && !text.includes('\u001b'))).toBe(true)
  expect(seen.buttons).toEqual(['Hide web'])
})
// ---- End of the nudges' tests. ----

test('a pet has its own setting and shows with a backdrop or without one', async ($, on) => {
  const store = engine(on)
  const hex = COLORS.green!.slice(1)
  const backdrop = () => (painted.at(-1) as { backdrop?: unknown }).backdrop
  await $.session.start(start)
  await $.command.run(typed('green'))
  expect(backdrop()).toBeUndefined()
  expect((await $.command.run(typed('pet'))).text).toMatch(/notes-web has no pet yet/)
  // Shown before one is picked: nothing is drawn, and the reply says how to pick.
  expect((await $.command.run(typed('show pet'))).text).toMatch(/has no pet yet: pick one with \/peacock pet cat, or see them all/)
  expect(backdrop()).toBeUndefined()

  // By itself.
  expect((await $.command.run(typed('pet dog'))).text).toMatch(/now has a pet dog\.[\s\S]*^- Pet: dog$/m)
  expect(backdrop()).toEqual({ scene: `peacock-dog-${hex}`, glass: { blur: 0, opacity: 0.4 } })
  // On a backdrop. The frost follows the backdrop.
  expect((await $.command.run(typed('backdrop bubbles bold'))).text).toMatch(/^- Backdrop: bubbles, bold · Pet: dog$/m)
  expect(backdrop()).toEqual({ scene: `peacock-bubbles-bold-dog-${hex}`, glass: { blur: 0, opacity: 0.4 } })
  // One at a time: another pet replaces it.
  await $.command.run(typed('pet cat'))
  expect(backdrop()).toEqual({ scene: `peacock-bubbles-bold-cat-${hex}`, glass: { blur: 0, opacity: 0.4 } })

  // Each hides and comes back without the other.
  await $.command.run(typed('hide pet'))
  expect(backdrop()).toEqual({ scene: `peacock-bubbles-bold-${hex}`, glass: { blur: 0, opacity: 0.4 } })
  expect((await $.command.run(typed('pet'))).text).toMatch(/hidden\. \/peacock show pet brings back the cat/)
  expect((await $.command.run(typed('show pet'))).text).not.toMatch(/has no pet/)
  await $.command.run(typed('hide backdrop'))
  expect(backdrop()).toEqual({ scene: `peacock-cat-${hex}`, glass: { blur: 0, opacity: 0.4 } })
  expect((await $.command.run(typed('hide pet'))).text).toMatch(/Turned off pet/)
  expect(backdrop()).toBeUndefined()
  expect(store.get('look:/work/notes-web')).toEqual({ color: COLORS.green, scene: 'bubbles', strength: 'bold', pet: 'cat' })

  // Words it doesn't know change nothing.
  expect((await $.command.run(typed('pet dgo'))).text).toMatch(/doesn't know the pet "dgo"/)
  expect((await $.command.run(typed('pet dog loud'))).text).toMatch(/doesn't know the pet "dog loud"/)
  expect(backdrop()).toBeUndefined()
})

test('a pet in a project with no color shows by itself, in cyan, and changes nothing else', async ($, on) => {
  const store = engine(on)
  const beside = (floatColumns: number, maxColumns: number) =>
    $.ui.mount({ plugin: 'peacock', component: 'BesidePrompt', surface: 'desktop', props: { maxColumns, floatRows: 14, floatColumns, isWorking: false, view: {} } } as never)
  const plain = `peacock-cat-${COLORS.cyan!.slice(1)}`
  await $.session.start(start)
  expect(painted.at(-1)).toBeNull()

  // The pet is the whole theme: no colors and no style, so the accent, the text and the page stay the app's own.
  const said = (await $.command.run(typed('pet cat'))).text
  expect(said).toMatch(/now has a pet cat\. It shows in the desktop app\. It is cyan until this project has a color/)
  expect(said).toMatch(/Color: none set for this project/)
  expect(painted.at(-1)).toEqual({ backdrop: { scene: plain, glass: { blur: 0, opacity: 0.4 } } })
  // No color is saved for the project, and no place is turned off.
  expect(store.get('look:/work/notes-web')).toEqual({ pet: 'cat' })
  expect(store.get('places')).toEqual(['accent', 'band', 'icon', 'pet', 'no-nudges'])

  // With room beside the message box there is no band. Without, the small pet sits there by itself, in the same cyan.
  const wide = await beside(160, 29)
  const none = await $.ui.mount({ ...BAND, surface: 'desktop' } as never)
  expect(await none.findAll({ type: 'Svg' })).toEqual([])
  expect(await none.find({ type: 'Text', text: /^notes-web$/ })).toBeUndefined()
  await none.unmount()
  await wide.unmount()
  const narrow = await beside(103, 2)
  const small = await $.ui.mount({ ...BAND, surface: 'desktop' } as never)
  const drawn = await small.findAll({ type: 'Svg' })
  expect(drawn.map(svg => svg.props.source)).toEqual([petSvg('cat', PLAIN_PET)])
  expect(await seen(small)).toEqual([])
  await small.unmount()
  await narrow.unmount()

  // A backdrop that is on still waits for a color. Hiding or pausing takes the pet away.
  store.set('places', ['accent', 'band', 'backdrop', 'pet'])
  await $.session.start(start)
  expect(painted.at(-1)).toEqual({ backdrop: { scene: plain, glass: { blur: 0, opacity: 0.4 } } })
  await $.command.run(typed('pause'))
  expect(painted.at(-1)).toBeNull()
  await $.command.run(typed('resume'))
  await $.command.run(typed('hide pet backdrop'))
  expect(painted.at(-1)).toBeNull()
  await $.command.run(typed('show pet'))
  expect(painted.at(-1)).toEqual({ backdrop: { scene: plain, glass: { blur: 0, opacity: 0.4 } } })

  // Once the project has a color, the pet takes it, and the band and the accent come with it as always.
  await $.command.run(typed('green'))
  expect((painted.at(-1) as { backdrop: { scene: string } }).backdrop.scene).toBe(`peacock-cat-${COLORS.green!.slice(1)}`)
  expect(painted.at(-1)).toHaveProperty('colors')
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await band.find({ type: 'Text', text: /^notes-web$/ })).toBeDefined()
  await band.unmount()

  // Changing pets in a project with a color says nothing about cyan.
  expect((await $.command.run(typed('pet dog'))).text).not.toMatch(/cyan/)
})

test('a pet is always bold, and a strength an older version saved for it changes nothing', async ($, on) => {
  const store = engine(on)
  const key = 'look:/work/notes-web'
  const hex = COLORS.green!.slice(1)
  const pet = async (): Promise<string | undefined> => /^- .*Pet: (.*)$/m.exec(String((await $.command.run(typed('status'))).text))?.[1]
  const backdrop = (): unknown => (painted.at(-1) as { backdrop?: unknown }).backdrop
  store.set('places', ['accent', 'pet'])

  for (const petStrength of [undefined, 'soft', 'medium', 'bold', 'loud', 7]) {
    store.set(key, { color: COLORS.green, pet: 'penguin', petStrength })
    await $.session.start(start)
    expect(await pet(), String(petStrength)).toBe('penguin')
    expect(backdrop(), String(petStrength)).toEqual({ scene: `peacock-penguin-${hex}`, glass: { blur: 0, opacity: 0.4 } })
  }
  // A strength after the pet is a word it does not know, and the pet stays as it was.
  for (const args of ['pet dog soft', 'pet cat bold', 'pet penguin medium', 'pet red panda soft']) {
    expect((await $.command.run(typed(args))).text, args).toContain('Peacock doesn\'t know the pet "')
    expect(await pet(), args).toBe('penguin')
  }
  expect((await $.command.run(typed('pet'))).text).not.toMatch(/soft|medium|bold|level|strength/i)
})

test('a backdrop has two strengths, and one saved at the old medium draws soft', async ($, on) => {
  const store = engine(on)
  const key = 'look:/work/notes-web'
  const saved = { color: COLORS.green, scene: 'bubbles', strength: 'medium' }
  const backdrop = (): unknown => (painted.at(-1) as { backdrop?: unknown }).backdrop
  store.set('places', ['accent', 'backdrop'])
  store.set(key, saved)
  await $.session.start(start)
  expect(backdrop()).toEqual({ scene: `peacock-bubbles-soft-${COLORS.green!.slice(1)}` })
  expect((await $.command.run(typed('status'))).text).toContain('Backdrop: bubbles, soft')
  const { text } = await $.command.run(typed('backdrop bubbles medium'))
  expect(text).toMatch(/doesn't know the backdrop "bubbles medium"[^]*Strengths: `soft`, `bold`\./)
  expect(store.get(key)).toEqual(saved)
  // Another scene saves the strength it draws at.
  await $.command.run(typed('backdrop firefly'))
  expect(store.get(key)).toEqual({ color: COLORS.green, scene: 'firefly', strength: 'soft' })
})

test('the red panda and the penguin chick can be picked, and the red panda goes by its real name', async ($, on) => {
  engine(on)
  const hex = COLORS.green!.slice(1)
  const backdrop = (): unknown => (painted.at(-1) as { backdrop?: unknown }).backdrop
  await $.session.start(start)
  await $.command.run(typed('green'))
  // One word in the command and in the theme's name, two in a sentence. Typed as two words it works the same.
  for (const name of ['redpanda', 'red panda', 'Red-Panda']) {
    await $.command.run(typed('pet cat'))
    expect((await $.command.run(typed(`pet ${name}`))).text).toMatch(/now has a pet red panda\.[\s\S]*^- Pet: red panda$/m)
    expect(backdrop()).toEqual({ scene: `peacock-redpanda-${hex}`, glass: { blur: 0, opacity: 0.4 } })
  }
  expect((await $.command.run(typed('pet penguin'))).text).toMatch(/now has a pet penguin\.[\s\S]*^- Pet: penguin$/m)
  expect(backdrop()).toEqual({ scene: `peacock-penguin-${hex}`, glass: { blur: 0, opacity: 0.4 } })
  expect((await $.command.run(typed('pet red dog'))).text).toMatch(/doesn't know the pet "red dog"/)

  // With no room beside the message box, each goes in the band, small.
  await $.ui.mount({ plugin: 'peacock', component: 'BesidePrompt', surface: 'desktop', props: { maxColumns: 2, floatRows: 14, floatColumns: 103, isWorking: false, view: {} } } as never)
  for (const [name, alt] of [['penguin', 'A small penguin'], ['redpanda', 'A small red panda']] as const) {
    await $.command.run(typed(`pet ${name}`))
    const band = await $.ui.mount({ ...BAND, surface: 'desktop' } as never)
    const drawn = await band.findAll({ type: 'Svg' })
    expect(drawn.map(svg => svg.props.alt)).toEqual([alt])
    await band.unmount()
  }
})

test('every scene and pet can be named to the app and read back, in 64 characters', async () => {
  const levels = Object.keys(STRENGTHS) as Strength[]
  const color = '#1f8a4c'

  for (const scene of Object.keys(SCENES) as Scene[]) {
    for (const pet of Object.keys(PETS) as Pet[]) {
      for (const strength of levels) {
        for (const drawn of [{ scenery: { scene, strength }, color }, { pet, color }, { scenery: { scene, strength }, pet, color }]) {
          const name = sceneName(drawn)
          expect(name).toMatch(/^[a-z0-9-]{1,64}$/)
          expect(parseSceneName(name)).toEqual(drawn)
        }
      }
    }
  }
  for (const bad of ['peacock-1f8a4c', 'peacock-dog-bold-1f8a4c', 'peacock-dog-cat-1f8a4c', 'peacock-dog-bubbles-soft-1f8a4c', 'peacock-bubbles-1f8a4c', 'peacock-bubbles-medium-1f8a4c', 'peacock-bubbles-loud-1f8a4c', 'peacock-waves-soft-1f8a4c', 'peacock-aurora-soft-1f8a4c', 'peacock-bubbles-soft-dog-bold-1f8a4c']) {
    expect(parseSceneName(bad)).toBeUndefined()
  }
})

test('a pet on a scene draws both, moves with the side panel, and keeps the big firefly off it', async ($, on) => {
  engine(on)
  await $.session.start(start)
  await $.command.run(typed('green'))
  await $.command.run(typed('backdrop firefly'))
  await $.command.run(typed('pet dog'))
  const source = async (): Promise<string> => {
    const { scene } = (painted.at(-1) as { backdrop: { scene: string } }).backdrop
    const ui = await $.ui.mount({ plugin: 'peacock', component: 'Backdrop', surface: 'desktop', props: { scene, plugin: 'peacock', glass: { blur: 0, opacity: 0.4 } } } as never)
    const drawn = await ui.find({ type: 'Svg' })
    await ui.unmount()

    return String(drawn?.props.source)
  }
  const beside = (floatColumns: number, maxColumns: number) => $.ui.mount({ plugin: 'peacock', component: 'BesidePrompt', surface: 'desktop', props: { maxColumns, floatRows: 14, floatColumns, isWorking: false, view: {} } } as never)
  const both = await source()
  expect(both).toBe(sceneSvg({ scenery: { scene: 'firefly', strength: 'soft' }, pet: 'dog', color: COLORS.green! }))
  expect(both).toContain('class="lit"')
  expect(both).toContain('class="eyes"')

  // With no room for it the pet goes to the band, small, and the scene stays.
  await beside(160, 29)
  await beside(103, 2)
  const alone = await source()
  expect(alone).toContain('class="lit"')
  expect(alone).not.toContain('class="eyes"')
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' } as never)
  expect((await band.findAll({ type: 'Svg' })).length).toBe(1)
  await band.unmount()
  // With the band off it sits by itself on top of the message box, and a hidden pet sits nowhere.
  await $.command.run(typed('hide band'))
  const onTop = await $.ui.mount({ ...BAND, surface: 'desktop' } as never)
  expect((await onTop.findAll({ type: 'Svg' })).length).toBe(1)
  expect(await onTop.find({ type: 'Text', text: /notes-web/ })).toBeUndefined()
  await onTop.unmount()
  await $.command.run(typed('hide pet'))
  const none = await $.ui.mount({ ...BAND, surface: 'desktop' } as never)
  expect((await none.findAll({ type: 'Svg' })).length).toBe(0)
  await none.unmount()

  // The big firefly sits low on the right by itself, and well above a pet, in a session and in a thread.
  for (const isThread of [false, true]) {
    const big = (svg: string): number => Number(/<g class="ff"><g transform="translate\(\d+ (\d+)\)/.exec(svg)?.[1])
    expect(big(sceneSvg({ scenery: { scene: 'firefly', strength: 'bold' }, color: COLORS.green! }, isThread))).toBe(760)
    expect(big(sceneSvg({ scenery: { scene: 'firefly', strength: 'bold' }, pet: 'dog', color: COLORS.green! }, isThread))).toBe(470)
  }
  // The two halves share one stylesheet, so no animation may be named twice.
  for (const scene of Object.keys(SCENES) as Scene[]) {
    for (const pet of Object.keys(PETS) as Pet[]) {
      const svg = sceneSvg({ scenery: { scene, strength: 'bold' }, pet, color: COLORS.green! })
      const names = [...svg.matchAll(/@keyframes (\w+)/g)].map(m => m[1])
      expect(new Set(names).size).toBe(names.length)
      expect(svg.length).toBeLessThan(20_000)
    }
  }
})

test('the prompt box offers the pets, and strengths for a backdrop only', async ($, on) => {
  engine(on)
  on('prompt.autocomplete', () => ({ suggestions: [] }))
  await $.session.start(start)
  // The test types leave this call out, though the test engine answers it.
  const prompt = $.prompt as unknown as { autocomplete: (e: { text: string; cursor: number; token: string; start: number }) => Promise<{ suggestions: { text: string }[] }> }
  const offer = async (text: string): Promise<string[]> => (await prompt.autocomplete({ text, cursor: text.length, token: '', start: text.length })).suggestions.map(row => row.text)
  expect(await offer('/peacock pet ')).toEqual(['cat', 'dog', 'penguin', 'redpanda'])
  expect(await offer('/peacock pet dog ')).toEqual([])
  expect(await offer('/peacock backdrop bubbles ')).toEqual(['soft', 'bold'])
  expect(await offer('/peacock backdrop ')).toEqual(['bubbles', 'firefly', 'snowflakes'])
  // The plural is offered the same.
  expect(await offer('/peacock pets re')).toEqual(await offer('/peacock pet re'))
  expect(await offer('/peacock pets re')).toContain('redpanda')
})

test('a favorite saved in another session while a question is open is not lost', async ($, on) => {
  const store = engine(on)
  store.set('favorites', { work: '#111111', old: '#222222' })
  await $.session.start(start)
  await $.command.run(typed('blue'))

  try {
    // Another session saves one while this one waits for the answer.
    whileAsked = () => void store.set('favorites', { ...(store.get('favorites') as object), theirs: '#333333' })
    expect((await $.command.run(typed('favorite remove old'))).text).toMatch(/Removed "old"/)
    expect(store.get('favorites')).toEqual({ work: '#111111', theirs: '#333333' })
    whileAsked = () => void store.set('favorites', { ...(store.get('favorites') as object), more: '#444444' })
    expect((await $.command.run(typed('favorite save work'))).text).toMatch(/Saved/)
    expect(store.get('favorites')).toEqual({ work: COLORS.blue, theirs: '#333333', more: '#444444' })

    // The answer was about the color in the question. A color saved under that name since then is neither replaced nor deleted.
    whileAsked = () => void store.set('favorites', { theirs: '#555555' })
    expect((await $.command.run(typed('favorite remove theirs'))).text).toMatch(/Nothing was deleted.*#555555/)
    whileAsked = () => void store.set('favorites', { theirs: '#666666' })
    expect((await $.command.run(typed('favorite save theirs'))).text).toMatch(/Nothing was saved.*#666666/)
    expect(store.get('favorites')).toEqual({ theirs: '#666666' })
  } finally {
    whileAsked = () => {}
  }

  await Promise.all([$.command.run(typed('favorite save one')), $.command.run(typed('favorite save two'))])
  expect(store.get('favorites')).toEqual({ theirs: '#666666', one: COLORS.blue, two: COLORS.blue })
})

test('two changes at the same moment are both kept', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  await Promise.all([$.command.run(typed('blue')), $.command.run(typed('icon ★'))])
  expect(store.get('look:/work/notes-web')).toEqual({ color: COLORS.blue, glyph: '★' })

  // The person types one while Claude runs another.
  await Promise.all([claudeRuns($, 'pet dog'), $.command.run(typed('green')), $.command.run(typed('backdrop bubbles'))])
  expect(store.get('look:/work/notes-web')).toEqual({ color: COLORS.green, glyph: '★', pet: 'dog', scene: 'bubbles', strength: 'soft' })
  expect(store.get('places')).toEqual(['accent', 'band', 'icon', 'backdrop', 'pet', 'no-nudges'])

  await Promise.all([$.command.run(typed('show headings')), claudeRuns($, 'show messages'), $.command.run(typed('hide band'))])
  expect(store.get('places')).toEqual(['accent', 'icon', 'messages', 'headings', 'backdrop', 'pet', 'no-nudges'])
})

test('a damaged file from one copy holds back no other copy, and what was cleared stays cleared', async ($, on) => {
  const store = engine(on)
  const files = {
    'peacock_damaged-1.json': { mtimeMs: 3, text: '{ "look:' },
    'peacock_github-2.json': { mtimeMs: 2, text: JSON.stringify({ 'look:/work/notes-web': { color: '#c2372f' } }) },
  }
  copies(on, files)
  await $.session.start(start)
  expect(store.get('look:/work/notes-web')).toEqual({ color: '#c2372f' })

  await $.command.run(typed('clear'))
  await $.session.start(start)
  expect(store.has('look:/work/notes-web')).toBe(false)

  // The damaged one is still tried again. Once it is read it brings what is new, and still not what was cleared.
  files['peacock_damaged-1.json'].text = JSON.stringify({ 'look:/work/notes-web': { color: '#1f8a4c' }, 'look:/work/other': { color: '#0a7c74' } })
  await $.session.start(start)
  expect(store.has('look:/work/notes-web')).toBe(false)
  expect(store.get('look:/work/other')).toEqual({ color: '#0a7c74' })
  expect(store.get('brought')).toBe(true)
})

test('a damaged line from another session breaks no command and no board', async ($, on) => {
  const store = engine(on)
  store.set('session:x', { id: 'x', at: 999_999, status: 'idle' })
  store.set('session:y', { id: 'y', at: 999_999, status: 'idle' })
  // A newer version could save a status this one doesn't know: it reads as idle.
  store.set('session:z', { id: 'z', at: 999_999, status: 'gone', name: 'z', color: '#123456', glyph: '●', root: '/z' })
  store.set('session:good', { id: 'good', at: 999_999, status: 'busy', name: 'good', color: '#123456', glyph: '●', root: '/good' })
  // Written before the computer's clock was set back: its session is gone, but it would never look old.
  store.set('session:late', { id: 'late', at: 9_000_000_000_000, status: 'busy', name: 'late', color: '#123456', glyph: '●', root: '/late' })
  await $.session.start(start)
  expect((await $.command.run(typed('blue'))).text).toMatch(/notes-web is now blue/)
  await $.command.run(typed('board'))
  const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await board.find({ type: 'Text', text: /^good$/ })).toBeDefined()
  expect(await board.find({ type: 'Text', text: /^notes-web$/ })).toBeDefined()
  expect(await board.find({ type: 'Text', text: /^late$/ })).toBeUndefined()
  expect((await board.findAll({ type: 'Text', text: /^(Working|Idle) ·/ })).length).toBe(2)
  await board.unmount()
  expect(store.has('session:late')).toBe(false)
})

test('a damaged favorite is passed over, and the others still work', async ($, on) => {
  const store = engine(on)
  store.set('favorites', { bad: 5, worse: { a: 1 }, junk: 'nope', good: '#123456' })
  await $.session.start(start)
  const ui = await $.ui.mount({ ...PANE, requestId: 'peacock-colors', surface: 'desktop' })
  expect(await drawsIn(ui, '#123456')).toBe(true)
  expect(await drawsIn(ui, COLORS.blue)).toBe(true)
  await ui.unmount()
  expect((await $.command.run(typed('favorite bad'))).text).toMatch(/No favorite named "bad". You have: good\./)
  expect((await $.command.run(typed('favorites'))).text).not.toMatch(/bad|worse|junk/)
  expect((await $.command.run(typed('favorite good'))).text).toMatch(/now uses "good" \(#123456\)/)
  // Its name is free to save over, without a word about another session. One nobody named is left as it is.
  expect((await $.command.run(typed('favorite save bad'))).text).toMatch(/Saved #123456 as "bad"/)
  expect((await $.command.run(typed('favorite remove worse'))).text).toMatch(/No favorite named "worse"/)
  expect(store.get('favorites')).toEqual({ bad: '#123456', worse: { a: 1 }, junk: 'nope', good: '#123456' })
})

test('a gray, black or white project gets gray tints, not red ones', async ($, on) => {
  engine(on)
  // A pale or dark color is asked about, and kept here.
  choice = 1
  await $.session.start(start)
  await $.command.run(typed('show messages'))
  // How far a color is from gray: 0 is gray, 255 is as strong as it gets.
  const tinge = (hex: string): number => {
    const parts = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16))

    return Math.max(...parts) - Math.min(...parts)
  }
  const bubbles = async (color: string): Promise<string[]> => {
    await $.command.run(typed(color))
    const { light, dark } = (painted.at(-1) as { colors: { inputs: Record<'light' | 'dark', Record<string, string>> } }).colors.inputs

    return [light['bg-user-message']!, dark['bg-user-message']!, light['text-user-message']!, dark['text-user-message']!]
  }

  // The last three are gray to the eye, one step off in a channel.
  for (const color of ['#808080', '#000000', '#ffffff', '#818080', '#fffefe', '#010100']) {
    for (const tint of await bubbles(color)) {
      expect(tinge(tint), `${color} drew ${tint}`).toBeLessThanOrEqual(4)
    }
  }
  // A real color keeps its tint as it was.
  expect((await bubbles('blue')).slice(0, 2)).toEqual(['#d0ddf1', '#243c60'])
  // Slate has nearly blue's hue. Its bubbles are quieter, as it is, but not gray.
  for (const [mode, tint] of (await bubbles('slate')).slice(0, 2).entries()) {
    expect(tinge(tint)).toBeLessThan(tinge(['#d0ddf1', '#243c60'][mode]!) / 2)
    expect(tinge(tint)).toBeGreaterThan(8)
  }
  // It is the only built-in color that is dull enough for that.
  for (const [name, color] of Object.entries(COLORS)) {
    const parts = [1, 3, 5].map(at => parseInt(color.slice(at, at + 2), 16))
    const isDull = (Math.max(...parts) - Math.min(...parts)) / (255 - Math.abs(Math.max(...parts) + Math.min(...parts) - 255)) < 0.4
    expect(isDull, name).toBe(name === 'slate')
  }
  expect((await $.command.run(typed('SLATE'))).text).toContain('is now slate (#64748b)')
})

test('clear names everything it will forget, and clears a project that has only a pet or a backdrop', async ($, on) => {
  const store = engine(on)
  const key = 'look:/work/notes-web'
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })

  // The question names the pet and the backdrop too, and a no keeps them all.
  for (const args of ['blue', 'icon ★', 'backdrop bubbles bold', 'pet cat']) {
    await $.command.run(typed(args))
  }
  const before = store.get(key)
  const places = store.get('places')
  saysYes = false
  expect((await $.command.run(typed('clear'))).text).toBe('Nothing was cleared.')
  expect(asks.at(-1)).toBe('Forget everything you set for notes-web: its color, icon, backdrop and pet? It cannot be undone.')
  expect(store.get(key)).toEqual(before)

  // A yes forgets what it named. The places are shared by every project, so they stay.
  saysYes = true
  expect((await $.command.run(typed('clear'))).text).toMatch(/Everything you set for notes-web is forgotten/)
  expect(store.has(key)).toBe(false)
  expect(store.get('places')).toEqual(places)
  expect(painted.at(-1)).toBeNull()

  // Any one choice is enough to clear, and only that one is named.
  const cases: [Record<string, unknown>, string][] = [
    [{ color: '#2f6fd0' }, 'color'],
    [{ glyph: '★' }, 'icon'],
    [{ scene: 'bubbles', strength: 'soft' }, 'backdrop'],
    [{ strength: 'bold' }, 'backdrop'],
    [{ pet: 'cat' }, 'pet'],
  ]

  for (const [saved, named] of cases) {
    store.set(key, saved)
    await $.command.run(typed('clear'))
    expect(asks.at(-1)).toBe(`Forget everything you set for notes-web: its ${named}? It cannot be undone.`)
    expect(store.has(key)).toBe(false)
  }

  // With nothing set, nothing is asked.
  const asked = asks.length
  expect((await $.command.run(typed('clear'))).text).toMatch(/nothing to clear/)
  expect(asks.length).toBe(asked)

  // With automatic colors on, the question says what the project goes back to.
  store.set('auto', true)
  store.set(key, { pet: 'cat' })
  await $.command.run(typed('clear'))
  expect(asks.at(-1)).toBe('Forget everything you set for notes-web: its pet? Its color and icon will be the automatic ones. It cannot be undone.')
})

test('reset leaves only the places it starts with and this project without a backdrop or pet, and its reply undoes it', async ($, on) => {
  const store = engine(on)
  const key = 'look:/work/notes-web'
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const run = async (args: string): Promise<string> => (await $.command.run(typed(args))).text ?? ''
  const other = { color: COLORS.red, scene: 'bubbles', strength: 'soft', pet: 'dog' }
  store.set('look:/work/other', other)
  store.set('favorites', { brand: '#b5179e' })

  for (const args of ['green', 'icon ★', 'show border messages nudges', 'backdrop firefly bold', 'pet redpanda', 'hide band']) {
    await run(args)
  }
  const before = [store.get(key), store.get('places'), store.get('nudges')]

  // The question names all of it, and a no keeps it.
  try {
    saysYes = false
    expect(await run('reset')).toBe('Nothing was reset.')
  } finally {
    saysYes = true
  }
  expect(asks.at(-1)).toBe('Go back to how Peacock for Claude starts? This turns off messages, backdrop, pet and nudges and turns on band, in every project. It also forgets the backdrop and pet of notes-web. Colors, icons and favorites are kept.')
  expect([store.get(key), store.get('places'), store.get('nudges')]).toEqual(before)

  const reply = await run('reset')
  expect(reply).toMatch(/Places on: accent, band, icon, border\n/)
  expect(reply).not.toMatch(/- Backdrop:|Pet:/)
  expect(store.get(key)).toEqual({ color: COLORS.green, glyph: '★' })
  expect(store.get('nudges')).toBe(false)
  expect(store.get('look:/work/other')).toEqual(other)
  expect(store.get('favorites')).toEqual({ brand: '#b5179e' })

  // There is nothing left to reset, so nothing is asked.
  const asked = asks.length
  expect(await run('reset')).toMatch(/nothing to reset/)
  expect(asks.length).toBe(asked)

  // The commands in the reply put everything back.
  const undo = [...reply.split('To undo this: ')[1]!.split('\n')[0]!.matchAll(/`\/peacock ([^`]+)`/g)].map(found => found[1]!)
  expect(undo.length).toBe(4)

  for (const args of undo) {
    await run(args)
  }
  expect([store.get(key), store.get('places'), store.get('nudges')]).toEqual(before)
})

test('reset works with only one thing to reset, old and damaged choices, and a new install', async ($, on) => {
  const store = engine(on)
  const key = 'look:/work/notes-web'
  await $.session.start(start)
  const run = async (args: string): Promise<string> => (await $.command.run(typed(args))).text ?? ''

  // Only places, then only this project's own.
  await run('show headings')
  await run('reset')
  expect(asks.at(-1)).toBe('Go back to how Peacock for Claude starts? This turns off headings and turns on border, in every project. Colors, icons and favorites are kept.')
  store.set(key, { pet: 'cat' })
  expect(await run('reset')).toContain('The pet of notes-web is forgotten.')
  expect(asks.at(-1)).toBe('Go back to how Peacock for Claude starts? This forgets the pet of notes-web. Colors, icons and favorites are kept.')
  expect(store.has(key)).toBe(false)
  // A strength an older version saved for the pet goes with it.
  store.set(key, { pet: 'dog', petStrength: 'soft' })
  await run('reset')
  expect(store.has(key)).toBe(false)

  // A scene that is gone doesn't come back at the next start.
  for (const scene of ['aurora', 'cat']) {
    store.set(key, { color: COLORS.teal, scene, strength: 'bold' })
    await run('reset')
    await $.session.start(start)
    expect(store.get(key)).toEqual({ color: COLORS.teal })
  }

  // Nudges kept from before they had their own switch go off too, and details stay.
  store.delete('nudges')
  store.set('details', true)
  store.set('places', ['accent', 'band'])
  expect(await run('reset')).toMatch(/Places on: accent, band, icon, border\n/)
  expect(store.get('details')).toBe(true)

  // A list of places that isn't one reads as if none were saved. Every place hidden comes back.
  store.set('places', 'damaged')
  expect(await run('reset')).toContain('To undo this: `/peacock hide border`.')
  expect(await run('reset')).toMatch(/nothing to reset/)
  await run(HIDE_EVERY)
  expect(await run('reset')).toContain('To undo this: `/peacock hide accent band icon border`.')
})

test('reset changes nothing with a word after it, while paused, or when a choice changed while it asked', async ($, on) => {
  const store = engine(on)
  const key = 'look:/work/notes-web'
  await $.session.start(start)
  const run = async (args: string): Promise<string> => (await $.command.run(typed(args))).text ?? ''
  await run('green')
  await run('pet cat')
  const saved = store.get(key)
  const places = store.get('places')
  asks.length = 0

  for (const args of ['reset all', 'reset icon', 'reset 🦚']) {
    expect(await run(args)).toMatch(/doesn't know "reset [^]*Nothing changed/)
  }
  await run('pause')
  expect(await run('reset')).toMatch(/paused, so nothing was reset/)
  await run('resume')
  expect(asks).toEqual([])
  expect([store.get(key), store.get('places')]).toEqual([saved, places])

  try {
    whileAsked = () => void store.set(key, { color: COLORS.blue, pet: 'dog' })
    expect(await run('reset')).toMatch(/Nothing was reset: .*changed while the question was open/)
    expect(store.get('places')).toEqual(places)
    whileAsked = () => void store.set('places', ['accent', 'headings'])
    expect(await run('reset')).toMatch(/Nothing was reset/)
    expect(store.get(key)).toEqual({ color: COLORS.blue, pet: 'dog' })
  } finally {
    whileAsked = () => {}
  }
  // Claude may run it too, and the person is still asked.
  expect(await claudeRuns($, 'reset')).toMatch(/back to how it starts/)
  expect(asks.length).toBe(3)
})

test('clear deletes nothing when another session changed the project while the question was open', async ($, on) => {
  const store = engine(on)
  const key = 'look:/work/notes-web'
  await $.session.start(start)
  await $.command.run(typed('blue'))

  try {
    whileAsked = () => void store.set(key, { color: COLORS.blue, pet: 'dog' })
    expect((await $.command.run(typed('clear'))).text).toMatch(/Nothing was cleared: .*changed while the question was open/)
  } finally {
    whileAsked = () => {}
  }
  expect(store.get(key)).toEqual({ color: COLORS.blue, pet: 'dog' })
  // Asked again, it names the pet too.
  expect((await $.command.run(typed('clear'))).text).toMatch(/is forgotten/)
  expect(asks.at(-1)).toContain('its color and pet?')
  expect(store.has(key)).toBe(false)

  // Clear all names them too.
  await $.command.run(typed('clear all'))
  expect(asks.at(-1)).toMatch(/every color, icon, backdrop and pet/)
})

test('an emoji made of several joined ones is one icon', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)

  for (const icon of ['👩‍💻', '👨‍👩‍👧', '🏴‍☠️', '1️⃣', '🧑🏽‍🚀', '❤️', '🇺🇸', '🏴󠁧󠁢󠁥󠁮󠁧󠁿', '👍🏽', 'é', 'e\u0301', '한', 'A', '7', '\uf8ff', '🚀', '★']) {
    expect((await $.command.run(typed(`icon ${icon}`))).text, icon).toContain(`now shows ${icon}.`)
    // It is read back from what was saved.
    expect((await $.command.run(typed('status'))).text).toContain(`Icon: ${icon}`)
  }
  for (const many of ['ab', 'abc', '★★', '🚀🚀', '🚀🚀🚀', '🚀 🚀', '🇺🇸🇬🇧', '★\u200b', '👩‍💻👩‍💻', `e${'\u0301'.repeat(40)}`]) {
    expect((await $.command.run(typed(`icon ${many}`))).text, many).toMatch(/Give one character/)
  }
  expect(store.get('look:/work/notes-web')).toEqual({ glyph: '★' })
})

test('an invisible character is no icon, typed or saved', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  await $.command.run(typed('icon ★'))

  for (const blank of ['\u200b', '\u200d', '\ufe0f', '\u00ad', '\u2060', '\u202e', '\u2800', '\u3164', '\u115f', '\u0301', '\u0007', '\ud800', '\u200b\u200b']) {
    const code = JSON.stringify(blank)
    expect((await $.command.run(typed(`icon ${blank}`))).text, code).toMatch(/Give one character/)
    expect(store.get('look:/work/notes-web'), code).toEqual({ glyph: '★' })
  }
  // One saved by an older version is passed over.
  store.set('look:/work/notes-web', { glyph: '\u200b' })
  expect((await $.command.run(typed('status'))).text).toMatch(/Icon: none set/)
})

test('an icon of two characters saved by an older version still shows', async ($, on) => {
  const store = engine(on)

  for (const glyph of ['ab', '🚀🚀']) {
    store.set('look:/work/notes-web', { glyph })
    await $.session.start(start)
    expect((await $.command.run(typed('status'))).text).toContain(`Icon: ${glyph}`)
    // Another change keeps it.
    await $.command.run(typed('green'))
    expect(store.get('look:/work/notes-web')).toMatchObject({ glyph })
  }
})

test('while a project has no color, each reply about what shows opens with a line that says so', async ($, on) => {
  engine(on)
  await $.session.start(start)
  const warns = /^\*\*⚠️ This project has no color, so some changes won't show until you set one\.\*\*/
  const say = async (args: string): Promise<string> => (await $.command.run(typed(args))).text ?? ''
  const commands = ['', 'status', 'show', 'show messages headings', 'hide headings', 'backdrop bubbles', 'backdrop', 'backdrop bubbles bold', 'show backdrop', 'pet cat', 'icon ★', 'icon reset', 'auto off', 'resume']

  for (const args of commands) {
    const text = await say(args)
    expect(text).toMatch(warns)
    expect(text.split('⚠️').length).toBe(2)
  }
  // Clearing the color brings the line back at once.
  await say('blue')
  expect(await say('clear')).toMatch(warns)

  // An answer that changed nothing, and the full help, don't carry it.
  for (const args of ['help', 'shw', 'blue green', 'show nowhere', 'icon', 'backdrop nowhere']) {
    expect(await say(args)).not.toMatch(/⚠️/)
  }

  // Paused, nothing shows with a color or without, so a color is not the advice.
  expect(await say('pause')).not.toMatch(/⚠️/)
  expect(await say('status')).not.toMatch(/⚠️/)
  await say('resume')

  // The same with every place off. Turning places on brings it back.
  expect(await say(HIDE_EVERY)).not.toMatch(/⚠️/)
  expect(await say('status')).not.toMatch(/⚠️/)
  expect(await say(SHOW_EVERY)).toMatch(warns)

  // It goes with the first color, set or automatic.
  expect(await say('auto on')).not.toMatch(/⚠️/)
  await say('auto off')
  for (const args of ['blue', ...commands]) {
    expect(await say(args)).not.toMatch(/⚠️/)
  }
})

test('the no color line is drawn above the status, on the desktop and in the terminal', async ($, on) => {
  engine(on)
  on('ui.render', { component: 'CommandOutput' }, (_, e) => ({ type: 'Text', props: {}, children: [(e.props as { text: string }).text] }) as never)
  await $.session.start(start)

  for (const args of ['status', 'show messages']) {
    const text = (await $.command.run(typed(args))).text ?? ''
    for (const surface of ['desktop', 'terminal'] as const) {
      const ui = await $.ui.mount({ plugin: 'peacock', component: 'CommandOutput', props: { command: 'peacock', args, text: `peacock: ${text}`, isErrored: false }, surface } as never)
      expect(await ui.find({ type: 'Text', text: /^\*\*⚠️ This project has no color/ })).toBeDefined()
      expect(await ui.find({ type: 'Text', text: 'Peacock status' })).toBeDefined()
      await ui.unmount()
    }
  }
})

test('a hint never offers the command that was just refused', async ($, on) => {
  engine(on)
  await $.session.start(start)
  const hint = async (args: string) => /Did you mean (\/peacock .*?)\? /.exec((await $.command.run(typed(args))).text ?? '')?.[1]
  expect(await hint('purpel please')).toBe('/peacock purple')
  expect(await hint('sho messages')).toBe('/peacock show messages')
})

test('a color with other words asks which color was meant', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  const said = async (args: string) => (await $.command.run(typed(args))).text ?? ''
  const one = (color: string) => `Did you mean /peacock ${color}? Type the color with no other words.`
  const several = (list: string) => `A project has one color at a time. Did you mean ${list}?`

  for (const [args, reply] of [
    ['blue green', several('/peacock blue or /peacock green')],
    ['color blue green', several('/peacock blue or /peacock green')],
    ['BLUE,  green   and #808080', several('/peacock blue, /peacock green or /peacock #808080')],
    ['red orange green teal blue pink', several('/peacock red, /peacock orange, /peacock green or /peacock teal')],
    ['blue blue', one('blue')],
    ['blue, please', one('blue')],
    ['make it blue', one('blue')],
    ['color light blue', one('blue')],
    ['#808080 or so', one('#808080')],
  ] as const) {
    expect(await said(args)).toBe(reply)
  }
  expect(store.has('look:/work/notes-web')).toBe(false)

  // A mistyped command still comes first, and with no color to name the reply is as before.
  expect(await said('bakdrop blue')).toMatch(/Did you mean \/peacock backdrop blue\?/)
  expect(await said('color zzzz zzzz')).toMatch(/doesn't know the color "zzzz zzzz"/)
  expect(await said('blue')).toContain('is now blue')
})

test('a change that could not be saved does not stop the next one', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)

  try {
    refusesSaves = true
    await $.command.run(typed('blue')).catch(() => undefined)
    expect(store.has('look:/work/notes-web')).toBe(false)
  } finally {
    refusesSaves = false
  }

  expect((await $.command.run(typed('green'))).text).toMatch(/notes-web is now green/)
  expect(store.get('look:/work/notes-web')).toEqual({ color: COLORS.green })
})

test('an icon in a project with no color shows without turning on a color', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  painted.length = 0
  const said = (await $.command.run(typed('icon 🚀'))).text ?? ''
  expect(said).toMatch(/now shows 🚀\./)
  expect(said).toMatch(/Color: none set for this project · Icon: 🚀/)
  expect(store.get('look:/work/notes-web')).toEqual({ glyph: '🚀' })
  // The app's theme is never touched.
  expect(painted.every(one => one === null)).toBe(true)

  // The band shows the icon and the name, with no color, no dot and no hex value.
  await $.command.run(typed('show border messages'))
  for (const place of [{ ...BAND, surface: 'desktop' } as never, { ...BAND, surface: 'terminal' } as never]) {
    const ui = await $.ui.mount(place)
    expect(await ui.find({ type: 'Text', text: '🚀' })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /^notes-web$/ })).toBeDefined()
    expect(await ui.find({ type: 'Text', text: /●|#[0-9a-f]{6}/ })).toBeUndefined()
    for (const one of [...(await seen(ui)), ...(await ui.findAll({ type: 'Box' }))]) {
      expect(one.props.color).toBeUndefined()
      expect(one.props.borderColor).toBeUndefined()
    }
    await ui.unmount()
  }
  await $.command.run(typed('board'))
  const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
  // On the board its name is in the app's own text color, with no icon.
  expect((await board.find({ type: 'Text', text: /^notes-web$/ }))?.props.color).toBeUndefined()
  expect(await board.find({ type: 'Text', text: /●|🚀/ })).toBeUndefined()
  await board.unmount()

  // A color the person picks is what brings color, and the icon stays.
  await $.command.run(typed('blue'))
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await drawsIn(band, COLORS.blue, 'notes-web')).toBe(true)
  expect(await band.find({ type: 'Text', text: '🚀' })).toBeDefined()
  await band.unmount()

  // With automatic colors on, the project has its automatic color beside the chosen icon.
  store.set('look:/work/notes-web', { glyph: '★' })
  expect((await $.command.run(typed('auto on'))).text).toMatch(/Color: \w+ \(#[0-9a-f]{6}\) · Icon: ★/)
})

test('an icon that matches the automatic one still shows in every open session', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  // Another session picks the very icon this project would get by itself.
  store.set('look:/work/notes-web', { glyph: autoLook('/work/notes-web').glyph })
  await tick()
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await band.find({ type: 'Text', text: /^notes-web$/ })).toBeDefined()
  await band.unmount()
})

test('what was set and cleared while a copy has a damaged file stays cleared once the file is repaired', async ($, on) => {
  const store = engine(on)
  const files = { 'peacock_damaged-1.json': { mtimeMs: 1, text: '' } }
  copies(on, files)
  await $.session.start(start)
  await $.command.run(typed('blue'))
  await $.command.run(typed('clear'))
  files['peacock_damaged-1.json'].text = JSON.stringify({ 'look:/work/notes-web': { color: '#1f8a4c' }, favorites: { sea: '#0a7c74' } })
  await $.session.start(start)
  expect(store.has('look:/work/notes-web')).toBe(false)
  expect(store.get('favorites')).toEqual({ sea: '#0a7c74' })
})

test('junk in one copy\'s file does not take the place of a healthy choice from another', async ($, on) => {
  const store = engine(on)
  const healthy = { 'look:/work/notes-web': { color: '#1f8a4c' }, favorites: { sea: '#0a7c74' }, places: ['band'], auto: true }
  copies(on, {
    'peacock_new-1.json': { mtimeMs: 2, text: JSON.stringify({ 'look:/work/notes-web': null, favorites: 5, places: 'x', auto: 'yes' }) },
    'peacock_old-2.json': { mtimeMs: 1, text: JSON.stringify(healthy) },
  })
  await $.session.start(start)
  for (const [key, value] of Object.entries(healthy)) {
    expect(store.get(key), key).toEqual(value)
  }
})

test('deleting a favorite never deletes a color its question did not name', async ($, on) => {
  const store = engine(on)
  store.set('favorites', { work: '#111111' })
  await $.session.start(start)
  await $.command.run(typed('blue'))

  try {
    // Another session gives the name this project's own color while the question is open.
    whileAsked = () => void store.set('favorites', { work: COLORS.blue })
    expect((await $.command.run(typed('favorite remove work'))).text).toMatch(/Nothing was deleted/)
  } finally {
    whileAsked = () => {}
  }
  expect(store.get('favorites')).toEqual({ work: COLORS.blue })
})

test('a scene and a pet picked at the same moment are both kept', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  await Promise.all([$.command.run(typed('backdrop bubbles bold')), claudeRuns($, 'pet dog')])
  expect(store.get('look:/work/notes-web')).toEqual({ scene: 'bubbles', strength: 'bold', pet: 'dog' })
})

test('the no color line follows the color as it is now', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  await $.command.run(typed('backdrop bubbles'))
  expect((await $.command.run(typed('backdrop bubbles bold'))).text).toMatch(/⚠️[^]*backdrop, bold\./)
  expect((await $.command.run(typed('status'))).text).toMatch(/⚠️[^]*Backdrop: bubbles, bold$/)
  // Another session sets a color, then clears it, and this one hasn't checked in since.
  store.set('look:/work/notes-web', { color: COLORS.blue })
  expect((await $.command.run(typed('backdrop bubbles'))).text).not.toMatch(/⚠️/)
  store.set('look:/work/notes-web', { scene: 'bubbles' })
  // Status draws nothing, so nothing else has made this session look again.
  expect((await $.command.run(typed('status'))).text).toMatch(/⚠️/)
  expect((await $.command.run(typed('show backdrop'))).text).toMatch(/⚠️/)
})

test('every place can be turned off at once by name, and back on, also while paused', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const run = async (args: string): Promise<string> => (await $.command.run(typed(args))).text ?? ''
  await run('blue')
  await run('show messages headings')

  // Nothing is drawn. The color stays.
  expect(await run(HIDE_EVERY)).toContain('Places on: none')
  expect(store.get('places')).toEqual(['no-icon', 'no-nudges'])
  expect(store.get('look:/work/notes-web')).toEqual({ color: COLORS.blue })
  expect(painted.at(-1)).toBeNull()
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await band.find({ type: 'Text', text: /^notes-web$/ })).toBeUndefined()
  await band.unmount()

  // They are saved in the order they are listed in. A project with no pet is told how to pick one.
  const shown = await run(SHOW_EVERY)
  expect(shown).toMatch(/notes-web has no pet yet/)
  expect(shown).toContain('Places off: none')
  expect(store.get('places')).toEqual(Object.keys(PLACES))
  expect(painted.at(-1)).not.toBeNull()

  // All is no word of its own: it changes nothing, by itself or beside a place.
  for (const words of ['hide all', 'show ALL', 'hide all band', 'hide band all', 'hide everything', 'hide none']) {
    expect(await run(words), words).toMatch(/^Peacock can't color "/)
    expect(store.get('places')).toEqual(Object.keys(PLACES))
  }

  await run('pause')
  expect(await run(HIDE_EVERY)).toMatch(/Saved: turned off accent, band, .*is paused/)
  expect(store.get('places')).toEqual(['no-icon', 'no-nudges'])
  await run('resume')

  // A change made at the same moment is kept after it.
  await Promise.all([$.command.run(typed(HIDE_EVERY)), $.command.run(typed('show band'))])
  expect(store.get('places')).toEqual(['band', 'no-icon', 'no-nudges'])
})

test('a session that starts in a temporary folder uses the project it moves to', async ($, on) => {
  const store = engine(on)
  movedFrom = '/home/me/.claude/spares/spare-jusJK2'
  await $.session.start({ cwd: movedFrom, surface: 'desktop', isInteractive: true })

  // The app moves the session, and the first thing sent is a command.
  movedFrom = undefined
  const first = (await $.command.run(typed('blue'))).text ?? ''
  expect(first).toContain('notes-web is now blue')
  expect(first).toMatch(/Color: blue/)
  expect(store.get('look:/work/notes-web')).toEqual({ color: COLORS.blue })
  expect([...store.keys()].filter(key => key.includes('spare'))).toEqual([])
  expect(store.get('session:s-1')).toMatchObject({ name: 'notes-web', color: COLORS.blue })
})

test('a session that moved shows its project when the first message is sent, with no command', async ($, on) => {
  const store = engine(on)
  movedFrom = '/home/me/.claude/spares/spare-jusJK2'
  store.set('look:/work/notes-web', { color: COLORS.green })
  await $.session.start({ cwd: movedFrom, surface: 'desktop', isInteractive: true })
  expect(store.get('session:s-1')).toMatchObject({ name: 'spare-jusJK2', isPlain: true })

  movedFrom = undefined
  await $.session.state({ status: 'working' } as never)
  expect(store.get('session:s-1')).toMatchObject({ name: 'notes-web', color: COLORS.green })
})

test('the board opened first in a session that moved lists it under its project', async ($, on) => {
  const store = engine(on)
  movedFrom = '/home/me/.claude/spares/spare-jusJK2'
  store.set('look:/work/notes-web', { color: COLORS.green })
  await $.session.start({ cwd: movedFrom, surface: 'desktop', isInteractive: true })

  movedFrom = undefined
  await $.command.run(typed('board'))
  expect(store.get('session:s-1')).toMatchObject({ name: 'notes-web', color: COLORS.green })
  expect(store.get('session:s-1')).not.toHaveProperty('isPlain')
})

// The board as text, one entry for each piece of it, and its buttons.
const readBoard = async ($: Parameters<Extract<Parameters<typeof test>[1], (...args: never[]) => unknown>>[0], surface: 'desktop' | 'terminal' = 'desktop') => {
  const board = await $.ui.mount({ ...PANE, surface })
  const texts = (await seen(board)).map(node => node.text)
  // The titles of groups fold them, so they are buttons too, with no look of one.
  const pressed = (await board.findAll({ type: 'Button' })).filter(node => !/^board-(group-|more)/.test(String(node.key)))
  const buttons = pressed.map(node => node.props.label)

  return { board, texts, buttons }
}

test('the board says what each session is doing without being asked, and /peacock hide activity deletes what was saved', async ($, on) => {
  const store = engine(on)
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.turn.start({ text: 'go', turnId: 't-1' })
  await $.session.state({ status: 'busy' })
  const saved = () => (store.get('session:s-1') as { doing?: { text: string } }).doing?.text

  // On to begin with, with nothing saved as a choice.
  expect(store.has('details')).toBe(false)
  expect(saved()).toBe('Thinking')
  let { board, texts } = await readBoard($)
  expect(texts).toContain('Thinking')
  await board.unmount()

  // The command turns it off, for a paused Peacock for Claude too. Another session's saved line goes as well, at once.
  await $.command.run(typed('pause'))
  store.set('session:s-2', { ...(store.get('session:s-1') as object), id: 's-2', doing: { text: 'Editing secret-plan.md' } })
  const off = await $.command.run(typed('hide activity'))
  expect(off.text).toMatch(/no longer shows activity, and what was saved for it is deleted.*\/peacock show activity turns it on again/)
  expect(off.text).toMatch(/Board activity: off/)
  await $.command.run(typed('resume'))
  expect(store.get('details')).toBe(false)
  expect(JSON.stringify([...store.entries()])).not.toMatch(/doing|secret-plan|Thinking/)
  ;({ board, texts } = await readBoard($))
  expect(texts).not.toContain('Thinking')
  await board.unmount()

  // The plural works too, and capitals. The places are left as they were.
  const places = store.get('places')
  for (const word of ['activities', 'ACTIVITY']) {
    store.set('details', false)
    const shown = await $.command.run(typed(`show ${word}`))
    expect(shown.text).toMatch(/now shows activity(?![^]*Board activity)/)
    expect(store.get('details')).toBe(true)
    expect(saved()).toBe('Thinking')
  }
  // With a place beside it, or every place, details stay as they are.
  expect((await $.command.run(typed('hide activity band'))).text).toMatch(/Nothing changed/)
  await $.command.run(typed(HIDE_EVERY))
  expect(store.get('details')).toBe(true)
  store.set('places', places)
  expect((await $.command.run(typed('hide activty'))).text).toMatch(/Did you mean \/peacock hide activity\?/)
  // Clearing everything is starting over.
  store.set('details', false)
  await $.command.run(typed('clear all'))
  expect(store.has('details')).toBe(false)
})

test('details turned on in one session come from the others within seconds, not at their next check-in', async ($, on) => {
  const store = engine(on)
  const waits: (() => void)[] = []
  on('clock.after', () => new Promise(resolve => { waits.push(() => resolve({ value: undefined } as never)) }))
  const second = async () => {
    waits.splice(0).forEach(end => end())
    await new Promise<void>(resolve => (globalThis as unknown as { setTimeout: (fn: () => void, ms: number) => void }).setTimeout(resolve, 20))
  }
  const other = (more: object) => store.set('session:s-2', { id: 's-2', name: 'shop', root: '/work/shop', color: '#c9661a', glyph: '▲', status: 'busy', canTell: true, at: 999_000, ...more })
  other({})
  store.set('details', false)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  waits.length = 0
  await $.command.run(typed('show activity'))
  let { board, texts } = await readBoard($)
  expect(texts).toContain('Checking…')
  await board.unmount()
  // Nothing yet, so it looks again. Then the line is there, and it stops looking.
  await second()
  expect(waits.length).toBeGreaterThan(0)
  other({ doing: { text: 'Editing cart.ts' } })
  await second()
  ;({ board, texts } = await readBoard($))
  expect(texts).toContain('Editing cart.ts')
  expect(texts).not.toContain('Checking…')
  await board.unmount()
  expect(waits).toHaveLength(0)

  // One that never answers is not asked for ever.
  other({ status: 'waiting' })
  await $.command.run(typed('show activity'))
  let looks = 0
  while (waits.length > 0 && looks < 50) {
    looks += 1
    await second()
  }
  expect(looks).toBe(20)

  // The choice was made in another session: this one follows at its own short look, both ways.
  store.set('details', false)
  await tick()
  expect(store.get('session:s-1')).not.toHaveProperty('doing')
  store.set('details', true)
  await tick()
  expect(store.get('session:s-1')).toHaveProperty('doing')
})

test('turning the line on shows something on every row that is working or waiting, and nothing on an idle one', async ($, on) => {
  const store = engine(on)
  const other = (id: string, more: object) => store.set(`session:${id}`, { id, name: id, root: `/work/${id}`, color: '#c9661a', glyph: '▲', status: 'idle', at: 999_000, ...more })
  other('older', {})
  other('older-plain', { isPlain: true })
  other('older-busy', { status: 'busy' })
  other('newer', { canTell: true, status: 'busy' })
  other('odd', { canTell: true, status: 'waiting', doing: 7 })
  other('idle', { canTell: true, doing: { text: 'Finished, ready for your next message' } })
  other('idle-newer', { canTell: true })
  store.set('details', false)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  // Said before it is turned on too, so the first look after the press already tells the two kinds apart.
  expect(store.get('session:s-1')).toMatchObject({ canTell: true })
  expect(store.get('session:s-1')).not.toHaveProperty('doing')

  let { board, texts } = await readBoard($)
  expect(texts.filter(text => /Checking|Ready/.test(text))).toEqual([])
  logs.length = 0
  await board.unmount()
  await $.command.run(typed('show activity'))
  ;({ board, texts } = await readBoard($))
  // The rows show that it worked, and the chat stays out of it. The one that is behind says so on its own row.
  expect(texts[texts.indexOf('older-busy') + 1]).toMatch(/update Peacock$/)
  expect(logs).toEqual([])
  // What to do about it is said once, however many rows are behind.
  expect(texts.filter(text => /reload-plugins/.test(text))).toHaveLength(1)
  // One that waits says what for until its line is there.
  expect(texts.filter(text => text === 'Checking…')).toHaveLength(1)
  expect(texts).toContain('Needs your input')
  // An idle session has nothing to add, though what became of its last message is saved.
  expect(texts.join()).not.toMatch(/Ready for|Finished/)
  expect(store.get('session:s-1')).toMatchObject({ doing: { text: 'Ready for your next message' } })
  // None is behind any more, so the note goes.
  await board.unmount()
  for (const id of ['older', 'older-plain', 'older-busy']) {
    other(id, { canTell: true, doing: { text: 'Thinking' }, model: 'Opus 5.6' })
  }
  for (const [id, more] of [['newer', { status: 'busy' }], ['odd', { status: 'waiting', doing: 7 }], ['idle', {}], ['idle-newer', {}]] as const) {
    other(id, { canTell: true, model: '', ...more })
  }
  await tick()
  ;({ board, texts } = await readBoard($))
  expect(texts.join()).not.toMatch(/reload-plugins/)
  await board.unmount()
  await $.command.run(typed('hide activity'))
  ;({ board, texts } = await readBoard($))
  expect(texts.filter(text => /reload-plugins|Checking|Ready/.test(text))).toEqual([])
  await board.unmount()
})

test('a waiting session shows its question without the possible answers, and nothing once answered', async ($, on) => {
  const store = engine(on)
  on('tool.check', () => ({ decision: 'ask' }))
  store.set('details', true)
  const question = { id: 'q', text: 'Which database?', options: ['Postgres', 'SQLite'], more: 1 }
  store.set('session:s-2', { id: 's-2', name: 'payments-api', root: '/p', color: '#c9661a', glyph: '○', status: 'waiting', waitingFor: 'input needed', at: 999_000, doing: { text: 'Asks: Which database?', question } })
  // Damaged, or from a newer version: the row is still there.
  for (const [at, doing] of [null, 7, 'text', [], {}, { text: 9 }, { text: ' \n ' }, { text: 'Asks: ok?', question: { id: 1, options: 'no' } }, { text: `A${'b'.repeat(9_000)}\u001b[31m` }].entries()) {
    store.set(`session:d-${at}`, { id: `d-${at}`, name: `damaged-${at}`, root: '/d', color: '#2f6fd0', glyph: '○', status: 'busy', at: 999_000, doing })
  }
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })

  for (const surface of ['desktop', 'terminal'] as const) {
    const { board, texts, buttons } = await readBoard($, surface)
    expect(texts).toContain('Asks: Which database?')
    // The answers can be long, and are waiting in the session itself.
    expect(texts.join()).not.toMatch(/Postgres|SQLite|more question/)
    // The question says what it needs, so the row doesn't say it twice.
    expect(texts).not.toContain('Needs your input')
    // Nothing that can't be pressed looks like a button.
    expect(buttons).toEqual([])
    expect(texts.filter(text => text.startsWith('damaged-'))).toHaveLength(9)
    expect(texts.every(text => text.length <= 200 && !text.includes('\u001b'))).toBe(true)
    await board.unmount()
  }
})

test('a waiting row says what the session needs in plain text', async ($, on) => {
  const store = engine(on)
  store.set('details', true)
  const other = (id: string, more: object) => store.set(`session:${id}`, { id, name: id, root: `/work/${id}`, color: '#c9661a', glyph: '▲', status: 'waiting', since: 990_000, at: 999_000, ...more })
  other('asks', { waitingFor: 'input needed', doing: { text: 'Asks: Which one?', question: { id: 'q', text: 'Which one?', options: ['A', 'B'] } } })
  other('command', { waitingFor: 'permission prompt', doing: { text: 'Asks to run a command: build the app' } })
  other('bare', { waitingFor: 'permission prompt' })
  other('input', {})
  other('newer', { waitingFor: 'a new thing' })
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })

  for (const surface of ['desktop', 'terminal'] as const) {
    const { board, texts, buttons } = await readBoard($, surface)
    const after = (name: string) => texts.slice(texts.indexOf(name) + 1).find(text => /^(Asks|Needs)/.test(text))
    expect(['asks', 'command', 'bare', 'input', 'newer'].map(after)).toEqual(['Asks: Which one?', 'Asks to run a command: build the app', 'Needs your permission', 'Needs your input', 'Needs you: a new thing'])
    // No mark and nothing in bold, and nothing that looks like something to press.
    expect((await seen(board)).filter(node => /^(Asks|Needs your|Needs you:)/.test(node.text) && node.props.bold === true)).toEqual([])
    expect(buttons.join()).not.toMatch(/Asks|Needs/)
    await board.unmount()
  }
})

test('the line follows the session: a command, a permission, an early stop', async ($, on) => {
  const store = engine(on)
  on('tool.check', () => ({ decision: 'ask' }))
  on('classic.PermissionRequest', () => ({}))
  on('classic.PostToolUse', () => ({}))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  store.set('details', true)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const saved = () => (store.get('session:s-1') as { doing?: { text: string } }).doing?.text
  const input = { command: 'TOKEN=hunter2 npm publish', description: 'Publish the package' }

  await $.turn.start({ text: 'go', turnId: 't-1' })
  await $.session.state({ status: 'busy' })
  expect(saved()).toBe('Thinking')
  // An agent's own turn and permission say nothing about the turn of the session.
  await $.turn.complete({ turnId: 't-9', agentId: 'a-1', reason: 'answer' } as never)
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  await $.classic.PermissionRequest({ tool_name: 'Bash', tool_input: input })
  await tick()
  expect(saved()).toBe('Asks to run a command: publish the package')
  await $.classic.PostToolUse({ tool_name: 'Bash', tool_input: input, tool_response: {}, tool_use_id: 'c-1' })
  await $.session.state({ status: 'busy' })
  expect(saved()).toBe('Thinking')
  await $.session.state({ status: 'idle' })
  await $.turn.complete({ turnId: 't-1', reason: 'aborted' } as never)
  await tick()
  expect(saved()).toBe('You stopped it')
  // The command itself is never saved.
  expect(JSON.stringify([...store.entries()])).not.toMatch(/hunter2|npm publish/)
})

test('what a session is doing starts with a verb or a clear state', () => {
  const busy = { status: 'busy' }
  const activity = new Activity()
  const say = (status: { status: string } = busy, agents: { description: string; status: string }[] = []) => activity.now(status, agents)?.text
  expect(say({ status: 'idle' })).toBe('Ready for your next message')
  activity.start()
  const during = (tool: string, input: unknown): string | undefined => {
    activity.call('c', tool, input)
    const text = say()
    activity.done('c', tool, input)

    return text
  }
  expect(during('Bash', { command: 'KEY=1 x', description: 'Run the tests' })).toBe('Running a command: run the tests')
  expect(during('Bash', { command: 'KEY=1 x', description: 'SQL dump' })).toBe('Running a command: SQL dump')
  expect(during('Bash', { command: 'KEY=1 x' })).toBe('Running a command')
  expect(during('Edit', { file_path: '/home/ada/private client/notes.md' })).toBe('Editing notes.md')
  expect(during('Read', { file_path: 'C:\\work\\a.ts' })).toBe('Reading a.ts')
  expect(during('Read', { file_path: '/' })).toBe('Reading a file')
  expect(during('WebFetch', { url: 'https://ada:pw@docs.example.com:8080/x?token=1' })).toBe('Reading a page on docs.example.com')
  expect(during('WebFetch', { url: 'not a url' })).toBe('Reading a page')
  expect(during('mcp__claude_ai_Google_Drive__search_files', {})).toBe('Using Google Drive')
  expect(during('Agent', { description: 'Review the diff' })).toBe('Waiting on an agent: review the diff')
  // A tool whose name would say nothing isn't named, and bad input breaks none.
  expect(during('ToolSearch', {})).toBe('Working on your last message')
  for (const input of [undefined, null, 7, 'text', [], { description: {} , file_path: 7, url: null, skill: [] }]) {
    for (const tool of ['Bash', 'Read', 'Edit', 'Write', 'WebFetch', 'Agent', 'Skill', 'AskUserQuestion', 'TaskCreate', 'TaskUpdate', 'TaskList', 'TodoWrite', 'constructor', 'mcp____', '']) {
      expect(() => during(tool, input)).not.toThrow()
      expect(() => phrase(tool, input)).not.toThrow()
    }
  }
  // A call that was refused never ends by itself.
  activity.call('refused', 'Write', { file_path: 'a.ts' })
  expect(say()).toBe('Writing a.ts')
  activity.settled()
  expect(say()).toBe('Thinking')
  // Claude's own turn is over and an agent goes on.
  activity.end('answer')
  expect(say(busy, [{ description: 'Review the diff', status: 'running' }, { description: 'old', status: 'completed' }])).toBe('Waiting on an agent: review the diff')
  expect(say(busy, [{ description: 'a', status: 'running' }, { description: 'b', status: 'waiting' }])).toBe('Waiting on 2 agents')
})

test('no part of a login in a web address is shown', () => {
  const read = (url: string): string | undefined => phrase('WebFetch', { url })?.what
  for (const login of ['ada:my@pass', 'ada:@pass@', 'ada@work.com:pass', 'ada:my%40pass', 'ada:pass word', 'ada:pa\nss', 'ada:p:a:s:s', 'pass', ':pass', 'ada:pässwörd🔑']) {
    expect(read(`https://${login}@docs.example.com:8080/x?token=1#pass`)).toBe('a page on docs.example.com')
    expect(read(`  HTTP://${login}@docs.example.com  `)).toBe('a page on docs.example.com')
  }
  // A password with one of these ends the address early, so what is left can't be trusted to be a site.
  for (const mark of ['/', '\\', '?', '#']) {
    for (const login of [`ada:pa${mark}ss`, `ada:my@pa${mark}ss`, `ada:my@pa.ss${mark}w`, `ada:12${mark}34`, `ada.b:12${mark}34`, `pa${mark}ss`, `ada:pa${mark}s@s`, `ada:p@a${mark}\ns`]) {
      expect(read(`https://${login}@docs.example.com/x`)).toBe('a page')
    }
  }
  for (const url of ['https://', 'https://ada:pass@', 'https://@', 'https://ada:pass', 'https:///ada:pass@x.com', 'https://ada%3Apass%40x.com', 'ftp://ada:pass@x.com', `https://ada:${'@'.repeat(100_000)}`]) {
    expect(read(url)).toBe('a page')
  }
  // An @ further on is common in an address with no login, and the site still shows.
  expect(read('https://www.npmjs.com/package/@types/node')).toBe('a page on www.npmjs.com')
  expect(read('https://example.com?to=ada@example.org')).toBe('a page on example.com')
  expect(read('http://localhost:3000/a')).toBe('a page on localhost')
  expect(read('http://[::1]:3000/a')).toBe('a page on [::1]')
  expect(read('https://münchen.example')).toBe('a page on münchen.example')
  // The line that is saved, while it is read and while permission is asked.
  const activity = new Activity()
  const input = { url: 'https://ada:my@pass@docs.example.com' }
  activity.start()
  activity.call('c', 'WebFetch', input)
  expect(activity.now({ status: 'busy' })).toEqual({ text: 'Reading a page on docs.example.com' })
  activity.ask('WebFetch', input)
  expect(activity.now({ status: 'waiting' })).toEqual({ text: 'Asks to read a page on docs.example.com' })
})

test("a login in Claude's own words is hidden", () => {
  for (const [said, shown] of [
    ['Clone https://ada:hunter2@git.example.com/shop.git, then build', 'Clone https://git.example.com/shop.git, then build'],
    ['Clone (https://ada:hun@ter2@git.example.com)', 'Clone (https://git.example.com)'],
    ['Clone https://hunter2@git.example.com.', 'Clone https://git.example.com.'],
    ['Connect to postgres://ada:hunter2@db.example.com:5432/shop', 'Connect to postgres://db.example.com:5432/shop'],
    ['Clear redis://:hunter2@localhost:6379', 'Clear redis://localhost:6379'],
    // The site isn't clear, so all of the address goes.
    ['Clone https://ada:hun/ter2@git.example.com', 'Clone https://•••'],
    ['Clone https://hunter2/abc@git.example.com', 'Clone https://•••'],
    ['Clone https://ada:hunter2', 'Clone https://•••'],
    ['Copy https://a.example.com,https://ada:hunter2@b.example.com', 'Copy https://•••'],
    ['Clone ada:hunter2@git.example.com', 'Clone •••@git.example.com'],
    ['Connect to ada:hun@ter2@10.0.0.5', 'Connect to •••@10.0.0.5'],
    ['Fetch it with -u ada:hunter2', 'Fetch it with -u •••'],
    ['Sign in as ada:hunter2', 'Sign in as •••'],
    ['Logged in to the site as ada:hunter2', 'Logged in to the site as •••'],
    ['Run with DB_PASSWORD=hunter2 set', 'Run with DB_PASSWORD=••• set'],
    ['Run with --password hunter2', 'Run with --password •••'],
    ['Open https://example.com/?token=hunter2', 'Open https://example.com/?token=•••'],
    ['Try password: hunter2', 'Try password: •••'],
    ['The password is "hunter two" now', 'The password is ••• now'],
    ["Use password='hunter two'", 'Use password=•••'],
    ['Send {"password":"hunter2"}', 'Send {"password":•••}'],
    ['Try password: correcthorse', 'Try password: •••'],
    ['Try password = abc', 'Try password = •••'],
    ['The password is: hunter2', 'The password is: •••'],
    ['The password was hunter2', 'The password was •••'],
    ['Sign in as ada:123456', 'Sign in as •••'],
    ['Use the API key hunter2abc', 'Use the API key •••'],
    ['Use PASSWORD\n=\nhunter2', 'Use PASSWORD = •••'],
  ] as const) {
    expect(oneLine(said)).toBe(shown)
    expect(oneLine(shown)).toBe(shown)
  }
  // Ordinary words about passwords, addresses and versions stay as they are.
  for (const said of [
    'Fix the password reset!', 'Test the token refresh', 'Fix token src/auth2.ts', 'Fix the password form2.tsx, then build', 'Count tokens: 5000 left', 'Set max_tokens=4096', 'Token: short-lived', 'Add password validation: step 2 of 3',
    'Open http://localhost:3000/a, then http://[::1]:3000.', 'See https://www.npmjs.com/package/@types/node', 'Install npm:react@18.2.0', 'Run docker -u 1000:1000', 'Clone git@github.com:ada/shop.git',
    'Write to ada@example.com', 'Link mailto:ada@example.com', 'Sort as name:asc', 'Read file:///home/a', 'Fix login: redirect loop', 'https://', 'password', 'password=', '',
  ]) {
    expect(oneLine(said)).toBe(said)
  }
  // Cut only after it is hidden, so the end of a line never keeps the start of a password.
  for (let before = 0; before < 100; before += 1) {
    expect(oneLine(`${'x'.repeat(before)} https://ada:hunter2@git.example.com`, 60)).not.toMatch(/ada|hun/)
  }
  // A very long text takes no time worth noticing.
  const from = Date.now()
  for (const part of ['https://a:', 'password ', '"password":', 'a:@', 'x:', 'sign in x ', '@a.', '-u a:']) {
    hideLogins(part.repeat(5_000))
  }
  expect(Date.now() - from).toBeLessThan(2_000)
})

test('no login is saved or drawn, wherever Claude wrote it', () => {
  const login = 'https://ada:hunter2@git.example.com'
  const activity = new Activity()
  const seen: unknown[] = []
  const look = (status: string, agents: { description: string; status: string }[] = []) => seen.push(activity.now({ status }, agents))
  activity.start()
  for (const [tool, input] of [['Bash', { description: `Clone ${login}` }], ['Agent', { description: `Read ${login}` }], ['Read', { file_path: '/a/password=hunter2' }], ['Skill', { skill: 'password=hunter2' }]] as const) {
    activity.call('c', tool, input)
    look('busy')
    activity.ask(tool, input)
    look('waiting')
    activity.done('c', tool, input)
  }
  activity.call('q', 'AskUserQuestion', { questions: [{ question: `Use ${login}?`, options: [{ label: login }, { label: 'password=hunter2' }] }] })
  look('waiting')
  activity.answered()
  activity.call('t', 'TodoWrite', { todos: [] })
  activity.done('t', 'TodoWrite', { todos: [{ content: 'x', activeForm: `Cloning ${login}`, status: 'in_progress' }] })
  look('busy')
  activity.end('answer')
  look('busy', [{ description: `Read ${login}`, status: 'running' }])
  // What a session with an older version saved, and what the cloud calls a session.
  seen.push(readDoing({ text: `Running a command: clone ${login}`, question: { id: 'q', text: `Use ${login}?`, options: [login] } }))
  seen.push(awayIn(listed(awayRow(`Clone ${login}`, 'a1', 'cloud', 'idle'))))
  expect(seen).toHaveLength(13)
  expect(JSON.stringify(seen)).not.toMatch(/hunter2/)
  expect(JSON.stringify(seen).match(/https:\/\/git\.example\.com/g)?.length).toBeGreaterThan(8)
})

test("a login in a session's title is hidden on the board", async ($, on) => {
  engine(on)
  on('env.get', (_, e) => ({ value: (e as { name: string }).name === 'HOME' ? '/home/ada' : undefined }))
  on('fs.list', () => ({ value: [{ name: '1.json', kind: 'file', size: 1, mtimeMs: 1, isLink: false }] }) as never)
  disk = () => JSON.stringify({ sessionId: 's-1', name: 'Clone https://ada:hunter2@git.example.com', startedAt: 1_000 })
  await $.session.start({ cwd: '/work/notes-web', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('board'))
  const { board, texts } = await readBoard($)
  expect(texts).toContain('Clone https://git.example.com')
  await board.unmount()
})

test('an idle session says what became of the last message', () => {
  const activity = new Activity()
  const idle = (): string => activity.now({ status: 'idle' }).text
  const turn = (calls: [tool: string, path: string, result?: object][], reason = 'answer'): string => {
    activity.start()
    for (const [at, [tool, path, result]] of calls.entries()) {
      activity.call(`c-${at}`, tool, { file_path: path })
      activity.done(`c-${at}`, tool, { file_path: path }, result)
    }
    activity.end(reason)

    return idle()
  }
  expect(turn([])).toBe('Finished, ready for your next message')
  expect(turn([['Read', '/a/x.ts']])).toBe('Finished, ready for your next message')
  // By name only, once for each file, and only what was changed.
  expect(turn([['Edit', '/secret client/a.ts'], ['Edit', '/secret client/a.ts'], ['Read', '/b.ts']])).toBe('Finished: edited a.ts')
  expect(turn([['Edit', '/a.ts'], ['Write', '/b.ts']])).toBe('Finished: edited a.ts and b.ts')
  expect(turn([['Edit', '/x/a.ts'], ['Write', '/y/a.ts'], ['Edit', '/c.ts'], ['Edit', '/d.ts']])).toBe('Finished: edited a.ts and 3 more files')
  expect(turn([['Edit', '/a.ts', { success: false }]])).toBe('Finished, ready for your next message')
  expect(turn([['Edit', '/a.ts']], 'aborted')).toBe('You stopped it')
  expect(turn([['Edit', '/a.ts']], 'error')).toBe('Stopped by an error')

  // Claude Code reports a refused permission or a closed question as an answer: it didn't finish, so it doesn't say so.
  for (const [tool, input] of [['Write', { file_path: '/a.ts' }], ['AskUserQuestion', { questions: [{ question: 'Which?' }] }]] as const) {
    for (const isBatchHeard of [true, false]) {
      activity.start()
      activity.call('c', tool, input)
      activity.answered()
      if (isBatchHeard) {
        activity.settled()
      }
      activity.end('answer')
      expect(idle()).toBe('Ready for your next message')
    }
  }
  // Claude carried on after a refusal.
  activity.start()
  activity.call('c-1', 'Write', { file_path: '/a.ts' })
  activity.settled()
  activity.call('c-2', 'Write', { file_path: '/b.ts' })
  activity.done('c-2', 'Write', { file_path: '/b.ts' })
  activity.end('answer')
  expect(idle()).toBe('Finished: edited b.ts')
})

test('the line counts the steps when Claude keeps a list, and never makes up a count', () => {
  const busy = { status: 'busy' }
  const idle = { status: 'idle' }
  const activity = new Activity()
  const create = (id: string, subject: string, activeForm?: string) => activity.done(id, 'TaskCreate', { subject, activeForm }, { task: { id } })
  const set = (taskId: string, status: string, success = true) => activity.done('u', 'TaskUpdate', { taskId, status }, { success })
  activity.start()
  create('1', 'Fix the tests', 'Fixing the tests')
  create('2', 'Update the docs')
  create('3', 'Ship it')
  expect(activity.now(busy)?.text).toBe('Thinking')
  set('1', 'in_progress')
  expect(activity.now(busy)?.text).toBe('Step 1 of 3: Fixing the tests')
  // The step says more than the tool it is using at this moment.
  activity.call('c', 'Read', { file_path: 'a.ts' })
  expect(activity.now(busy)?.text).toBe('Step 1 of 3: Fixing the tests')
  set('1', 'completed')
  set('2', 'in_progress', false)
  expect(activity.now(busy)?.text).toBe('Reading a.ts')
  set('2', 'in_progress')
  expect(activity.now(busy)?.text).toBe('Step 2 of 3: Update the docs')
  set('3', 'deleted')
  expect(activity.now(busy)?.text).toBe('Step 2 of 2: Update the docs')
  activity.end('aborted')
  expect(activity.now(idle)?.text).toBe('You stopped it, with 1 of 2 steps done')
  activity.start()
  set('2', 'completed')
  activity.end('answer')
  expect(activity.now(idle).text).toBe('Finished, ready for your next message')
  // A new list counts from one again.
  activity.start()
  create('4', 'Next')
  set('4', 'in_progress')
  expect(activity.now(busy)?.text).toBe('Step 1 of 1: Next')

  // Steps this copy never saw made, as after an update of the mod: no count, until Claude reads its list.
  const late = new Activity()
  late.start()
  late.done('u', 'TaskUpdate', { taskId: '5', status: 'in_progress', activeForm: 'Fixing the tests' }, { success: true })
  expect(late.now(busy)?.text).toBe('Fixing the tests')
  late.done('l', 'TaskList', {}, { tasks: [{ id: '4', subject: 'a', status: 'completed' }, { id: '5', subject: 'b', status: 'in_progress' }] })
  expect(late.now(busy)?.text).toBe('Step 2 of 2: Fixing the tests')
  late.done('t', 'TodoWrite', { todos: [] }, { newTodos: [{ content: 'Plan', activeForm: 'Planning', status: 'in_progress' }] })
  expect(late.now(busy)?.text).toBe('Step 1 of 1: Planning')
})

test('a step left from an earlier job is not what the session does now', () => {
  const busy = { status: 'busy' }
  const idle = { status: 'idle' }
  const begin = () => {
    const activity = new Activity()
    const create = (id: string, subject: string) => activity.done(id, 'TaskCreate', { subject }, { task: { id } })
    const set = (taskId: string, status: string) => activity.done('u', 'TaskUpdate', { taskId, status }, { success: true })
    activity.start()
    for (const id of ['1', '2', '3']) {
      create(id, `Old ${id}`)
    }
    set('1', 'completed')
    set('2', 'in_progress')

    return { activity, create, set, says: (status = busy) => activity.now(status).text }
  }
  // Stopped or ended early, then something else: neither the old step nor the old count, now or once it is over.
  for (const reason of ['aborted', 'answer', 'error', 'refusal']) {
    const { activity, says } = begin()
    activity.end(reason)
    expect(says(idle)).toContain('1 of 3 steps done')
    activity.start()
    expect(says()).toBe('Thinking')
    activity.call('c', 'Read', { file_path: 'a.ts' })
    expect(says()).toBe('Reading a.ts')
    activity.done('c', 'Read', { file_path: 'a.ts' })
    // Reading the list doesn't take the old job up again.
    activity.done('l', 'TaskList', {}, { tasks: [{ id: '1', subject: 'Old 1', status: 'completed' }, { id: '2', subject: 'Old 2', status: 'in_progress' }, { id: '3', subject: 'Old 3', status: 'pending' }] })
    expect(says()).toBe('Thinking')
    activity.end('answer')
    expect(says(idle)).toBe('Finished, ready for your next message')
    activity.start()
    activity.end('aborted')
    expect(says(idle)).toBe('You stopped it')
  }
  // "Go on": the count is still right once Claude takes the list up again.
  const more = begin()
  more.activity.end('aborted')
  more.activity.start()
  more.set('2', 'completed')
  more.set('3', 'in_progress')
  expect(more.says()).toBe('Step 3 of 3: Old 3')
  // A new step beside an old one that was never finished: the new one is shown, and only once it has begun.
  const other = begin()
  other.activity.end('aborted')
  other.activity.start()
  other.create('4', 'New')
  expect(other.says()).toBe('Thinking')
  other.set('4', 'in_progress')
  expect(other.says()).toBe('Step 2 of 4: New')
  other.set('4', 'completed')
  expect(other.says()).toBe('Thinking')
  // The older list tool, which sends the whole list each time.
  const whole = new Activity()
  const write = (name: string) => whole.done('t', 'TodoWrite', {}, { newTodos: [{ content: name, status: 'in_progress' }] })
  whole.start()
  write('Old')
  whole.end('aborted')
  whole.start()
  expect(whole.now(busy).text).toBe('Thinking')
  write('New')
  expect(whole.now(busy).text).toBe('Step 1 of 1: New')
  // A turn that no message began goes on with the job, unless the person had stopped it.
  for (const [reason, said] of [['answer', 'Step 2 of 3: Old 2'], ['error', 'Step 2 of 3: Old 2'], ['aborted', 'Thinking']] as const) {
    const { activity, says } = begin()
    activity.end(reason)
    activity.start(true)
    expect(says()).toBe(said)
  }
  // An agent of the stopped job can still be moving steps, its own or the session's, and that doesn't bring the job back.
  for (const isPlan of [false, true]) {
    const { activity, set, says } = begin()
    const agent = (id: string, status: string) => activity.done('u', 'TaskUpdate', { taskId: id, status }, { success: true }, 'a-1')
    activity.done('4', 'TaskCreate', { subject: 'Dig' }, { task: { id: '4' } }, 'a-1')
    activity.done('5', 'TaskCreate', { subject: 'Rest' }, { task: { id: '5' } }, 'a-1')
    if (isPlan) {
      // The session was carrying out the agent's plan.
      set('4', 'in_progress')
    }
    activity.end('aborted')
    activity.start()
    agent('5', 'in_progress')
    agent('2', 'completed')
    agent('3', 'in_progress')
    expect(says()).toBe('Thinking')
    activity.end('answer')
    expect(says(idle)).toBe('Finished, ready for your next message')
  }
  // A copy that never saw the list, as after an update of the mod, can't tell whether a step on it is old.
  const late = new Activity()
  late.start()
  late.done('l', 'TaskList', {}, { tasks: [{ id: '2', subject: 'Old 2', status: 'in_progress' }] })
  expect(late.now(busy).text).toBe('Thinking')
})

test('the old step goes when the person asks something new, and stays when work in the background ends', async ($, on) => {
  const store = engine(on)
  on('classic.PostToolUse', () => ({}))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  store.set('details', true)
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const saved = () => (store.get('session:s-1') as { doing?: { text: string } }).doing?.text
  const used = (tool_name: string, tool_input: object, tool_response: object) => $.classic.PostToolUse({ tool_name, tool_input, tool_response, tool_use_id: 'c' } as never)
  const send = (text: string, kind: string) => $.prompt.submit({ text, origin: { kind } } as never)
  const turn = async (text: string) => {
    await $.session.state({ status: 'idle' })
    await $.turn.complete({ turnId: 't', reason: 'answer' } as never)
    await $.turn.start({ text, turnId: 't' })
    await $.session.state({ status: 'busy' })
    await tick()

    return saved()
  }
  await $.turn.start({ text: 'go', turnId: 't' })
  await used('TaskCreate', { subject: 'Fix the login' }, { task: { id: '1' } })
  await used('TaskUpdate', { taskId: '1', status: 'in_progress' }, { success: true })
  await $.session.state({ status: 'busy' })
  expect(saved()).toBe('Step 1 of 1: Fix the login')
  // Two agents that end at once can say the same, and each has a turn of its own. Another mod can change what they say.
  await send('<agent ended>', 'task-notification')
  await send('<agent ended>', 'task-notification')
  expect(await turn('<agent a ended>')).toBe('Step 1 of 1: Fix the login')
  expect(await turn('<agent b ended>')).toBe('Step 1 of 1: Fix the login')
  expect(await turn('')).toBe('Step 1 of 1: Fix the login')
  await send('Go on', 'auto-continuation')
  expect(await turn('Go on')).toBe('Step 1 of 1: Fix the login')
  // A picture alone has no text. It is a new message all the same, also with a notice right behind it.
  await send('', 'composer')
  await send('<agent ended>', 'task-notification')
  expect(await turn('')).toBe('Thinking')
})

test("an agent's own steps stay out of the session's count", () => {
  const busy = { status: 'busy' }
  const activity = new Activity()
  const create = (id: string, subject: string, agent?: string) => activity.done(id, 'TaskCreate', { subject }, { task: { id } }, agent)
  const set = (taskId: string, status: string, agent?: string, success = true) => activity.done('u', 'TaskUpdate', { taskId, status }, { success }, agent)
  const say = () => activity.now(busy).text
  activity.start()
  create('1', 'Plan')
  create('2', 'Build')
  set('1', 'in_progress')
  expect(say()).toBe('Step 1 of 2: Plan')

  // An agent's list, of either kind, changes nothing.
  activity.done('t', 'TodoWrite', { todos: [] }, { newTodos: [{ content: 'Dig', status: 'in_progress' }] }, 'a-1')
  create('3', 'Dig', 'a-1')
  create('4', 'Rest', 'a-1')
  set('3', 'in_progress', 'a-1')
  // Nor does one whose start this copy never saw.
  set('9', 'in_progress', 'a-1')
  activity.done('l', 'TaskList', {}, { tasks: [] }, 'a-1')
  expect(say()).toBe('Step 1 of 2: Plan')

  // Claude Code keeps every step in one list, so the session's own look at it has the agent's too.
  const tasks = [{ id: '1', subject: 'Plan', status: 'in_progress' }, { id: '2', subject: 'Build', status: 'pending' }, { id: '3', subject: 'Dig', status: 'in_progress' }]
  activity.done('l', 'TaskList', {}, { tasks })
  expect(say()).toBe('Step 1 of 2: Plan')

  // An agent sent to do one of the session's steps moves that step on. A call that failed doesn't.
  set('1', 'completed', 'a-1', false)
  expect(say()).toBe('Step 1 of 2: Plan')
  set('1', 'completed', 'a-1')
  set('2', 'in_progress', 'a-1')
  expect(say()).toBe('Step 2 of 2: Build')

  // Ticking off or removing what an agent left behind is not a step of the session. Starting it is.
  set('3', 'completed')
  expect(say()).toBe('Step 2 of 2: Build')
  set('4', 'deleted')
  expect(say()).toBe('Step 2 of 2: Build')
  set('3', 'in_progress')
  expect(say()).toBe('Step 2 of 3: Dig')
})

test("the session can carry out an agent's plan, with the whole plan counted", () => {
  const activity = new Activity()
  const create = (id: string, subject: string, agent?: string) => activity.done(id, 'TaskCreate', { subject }, { task: { id } }, agent)
  const set = (taskId: string, status: string, agent?: string) => activity.done('u', 'TaskUpdate', { taskId, status }, { success: true }, agent)
  const say = (status = 'busy') => activity.now({ status }).text
  activity.start()
  // A list the session finished earlier isn't counted with the plan.
  create('1', 'Old')
  set('1', 'completed')
  for (const id of ['2', '3', '4', '5']) {
    create(id, `Part ${id}`, 'planner')
  }
  create('6', 'Dig', 'other')
  // What the planner did itself, or dropped, counts that way.
  set('2', 'completed', 'planner')
  set('5', 'deleted', 'planner')
  set('3', 'in_progress')
  expect(say()).toBe('Step 2 of 3: Part 3')
  set('3', 'completed')
  activity.end('answer')
  expect(say('idle')).toBe('Stopped with 2 of 3 steps done')
})

test("an agent's plan stays right while both work on it", () => {
  const plan = () => {
    const activity = new Activity()
    const create = (id: string, agent?: string) => activity.done(id, 'TaskCreate', { subject: `Part ${id}` }, { task: { id } }, agent)
    const set = (taskId: string, status: string, agent?: string) => activity.done('u', 'TaskUpdate', { taskId, status }, { success: true }, agent)
    const list = (tasks: object[]) => activity.done('l', 'TaskList', {}, { tasks })
    activity.start()

    return { activity, create, set, list, say: () => activity.now({ status: 'busy' }).text }
  }

  // A plan the agent finished earlier isn't counted with its next one.
  const again = plan()
  again.create('1', 'p')
  again.set('1', 'completed', 'p')
  again.create('2', 'p')
  again.create('3', 'p')
  again.set('2', 'in_progress')
  expect(again.say()).toBe('Step 1 of 2: Part 2')
  // The agent goes on with a step of its own, and adds one: the row keeps the session's step and counts the new one.
  again.set('3', 'in_progress', 'p')
  again.create('4', 'p')
  expect(again.say()).toBe('Step 1 of 3: Part 2')
  again.set('3', 'completed', 'p')
  expect(again.say()).toBe('Step 2 of 3: Part 2')

  // The session sends the agent to do the step it started: the row keeps that step.
  again.set('2', 'in_progress', 'p')
  expect(again.say()).toBe('Step 2 of 3: Part 2')
  // The whole plan is done, so what the agent adds next is its own again.
  again.set('2', 'completed', 'p')
  again.set('4', 'completed')
  again.create('5', 'p')
  again.activity.end('answer')
  expect(again.activity.now({ status: 'idle' }).text).toBe('Finished, ready for your next message')
  again.activity.start()
  again.set('5', 'in_progress')
  expect(again.say()).toBe('Step 1 of 1: Part 5')

  // Lists finished earlier stay out of the count, though Claude Code still lists their steps.
  const old = plan()
  old.create('1')
  old.set('1', 'completed')
  old.create('2')
  old.set('2', 'in_progress')
  old.create('3', 'p')
  old.set('3', 'completed', 'p')
  old.create('4', 'p')
  const all = [{ id: '1', subject: 'a', status: 'completed' }, { id: '2', subject: 'b', status: 'in_progress' }, { id: '3', subject: 'c', status: 'completed' }, { id: '4', subject: 'd', status: 'pending' }]
  old.list(all)
  expect(old.say()).toBe('Step 1 of 1: Part 2')
  // One opened again counts again.
  old.list(all.map(task => (task.id === '1' ? { ...task, status: 'pending' } : task)))
  expect(old.say()).toBe('Step 1 of 2: Part 2')

  // What the session's own look at the list says wins over what was seen before it.
  const listed = plan()
  for (const id of ['1', '2', '3']) {
    listed.create(id, 'p')
  }
  listed.list([{ id: '1', subject: 'a', status: 'completed' }, { id: '2', subject: 'b', status: 'pending' }])
  expect(listed.say()).toBe('Thinking')
  listed.set('2', 'in_progress')
  expect(listed.say()).toBe('Step 2 of 2: Part 2')

  // The other kind of list has no ids of its own, so an agent's ids can't be mistaken for its steps.
  const todos = plan()
  todos.activity.done('t', 'TodoWrite', {}, { newTodos: [{ content: 'A', status: 'completed' }, { content: 'B', status: 'in_progress' }] })
  todos.create('0', 'p')
  todos.create('1', 'p')
  todos.set('1', 'completed', 'p')
  expect(todos.say()).toBe('Step 2 of 2: B')
})

test("an agent's steps don't replace the session's on the board, and its permission still clears", async ($, on) => {
  const store = engine(on)
  on('classic.PermissionRequest', () => ({}))
  on('classic.PostToolUse', () => ({}))
  on('classic.PostToolUseFailure', () => ({}))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  const saved = () => (store.get('session:s-1') as { doing?: { text: string } }).doing?.text
  const todos = (content: string) => ({ tool_name: 'TodoWrite', tool_input: { todos: [{ content, status: 'in_progress' }] }, tool_response: { newTodos: [{ content, status: 'in_progress' }] }, tool_use_id: `t-${content}` })
  const input = { command: 'x', description: 'Build it' }

  await $.turn.start({ text: 'go', turnId: 't-1' })
  await $.classic.PostToolUse(todos('Mine') as never)
  await $.classic.PostToolUse({ ...todos('Theirs'), agent_id: 'a-1' } as never)
  await $.classic.PostToolUseFailure({ ...todos('Theirs'), agent_id: 'a-1', error: 'no' } as never)
  await $.session.state({ status: 'busy' })
  expect(saved()).toBe('Step 1 of 1: Mine')

  // The person answers for an agent too, so its question shows until its call has run.
  await $.classic.PermissionRequest({ tool_name: 'Bash', tool_input: input, agent_id: 'a-1' } as never)
  await $.session.state({ status: 'waiting', waitingFor: 'permission prompt' })
  expect(saved()).toBe('Asks to run a command: build it')
  await $.classic.PostToolUse({ tool_name: 'Bash', tool_input: input, tool_response: {}, tool_use_id: 'c-1', agent_id: 'a-1' } as never)
  await tick()
  expect(saved()).toBe('Waiting for your answer')
})

test('several permissions at once, and a question, show the one the person sees first', () => {
  const waiting = { status: 'waiting', waitingFor: 'permission prompt' }
  const activity = new Activity()
  activity.start()
  expect(activity.now(waiting).text).toBe('Waiting for your answer')
  activity.ask('Bash', { command: 'a', description: 'Publish it' })
  activity.ask('Write', { file_path: '/x/notes.md' })
  activity.ask('NewTool', {})
  expect(activity.now(waiting)?.text).toBe('Asks to run a command: publish it, and 2 more')
  activity.done('1', 'Bash', { command: 'a', description: 'Publish it' })
  expect(activity.now(waiting)?.text).toBe('Asks to write notes.md, and 1 more')
  activity.answered()
  activity.ask('NewTool', {})
  expect(activity.now(waiting)?.text).toBe('Asks to use NewTool')
  activity.answered()

  const input = { questions: [{ question: 'Which\n one?', multiSelect: true, options: [{ label: 'A' }, { label: '' }, null, { label: 'x'.repeat(500) }] }, { question: 'And?' }] }
  activity.call('q-1', 'AskUserQuestion', input)
  const line = activity.now(waiting)
  expect(line?.text).toBe('Asks: Which one?')
  expect(line?.question).toMatchObject({ id: 'q-1', text: 'Which one?', multi: true, more: 1 })
  expect(line?.question?.options).toHaveLength(2)
  expect(line?.question?.options[1]).toHaveLength(60)
  // What one session saves, another reads the same.
  expect(readDoing(JSON.parse(JSON.stringify(line)))).toEqual(line)
  activity.done('q-1', 'AskUserQuestion', input)
  expect(activity.now(waiting).text).toBe('Waiting for your answer')
  expect(questionIn('q', { questions: 'none' })).toBeUndefined()
  expect(oneLine('🚀'.repeat(500), 10)).toBe(`${'🚀'.repeat(9)}…`)
})

const MARKER = (maxColumns: number) => ({ plugin: 'peacock', component: 'BesidePrompt', surface: 'desktop', props: { maxColumns, floatRows: 0, floatColumns: 40, isWorking: false, view: {} } }) as never

test('hide icon leaves nothing where each icon was, gives the name the color, keeps the saved icons, and show icon brings them back', async ($, on) => {
  const store = engine(on)
  store.set('session:s-2', { id: 's-2', name: 'payments-api', root: '/work/payments-api', color: '#c9661a', glyph: '🐙', status: 'idle', at: 999_000 })
  store.set('session:s-3', { id: 's-3', name: 'plain-icon', root: '/work/plain-icon', color: '#2f6fd0', glyph: '🐸', isPlain: true, hasIcon: true, status: 'idle', at: 999_000 })
  await $.session.start(start)
  await $.command.run(typed('blue'))
  await $.command.run(typed('icon 🚀'))

  const said = (await $.command.run(typed('hide icon'))).text ?? ''
  expect(said).toMatch(/Turned off icon\./)
  expect(said).toMatch(/Places off: .*icon/)
  expect(said).not.toContain('🚀')
  expect(store.get('look:/work/notes-web')).toEqual({ color: '#2f6fd0', glyph: '🚀' })
  expect(store.get('places')).toEqual(['accent', 'band', 'no-icon', 'no-nudges'])

  for (const place of [{ ...BAND, surface: 'desktop' } as never, { ...BAND, surface: 'terminal' } as never]) {
    const ui = await $.ui.mount(place)
    expect(await ui.find({ type: 'Text', text: /●|·|🚀/ })).toBeUndefined()
    expect(await drawsIn(ui, '#2f6fd0', 'notes-web')).toBe(true)
    await ui.unmount()
  }
  await $.command.run(typed('board'))
  const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
  // A mark for the status stands where the icon was: all three are idle, a gray ring of dots. No icon and no dot, not even the gray one of a project with no color. The other project's name has its
  // color, this session's too.
  expect(await board.find({ type: 'Text', text: /●|^·$|🚀|🐙|🐸/ })).toBeUndefined()
  const marks = (await board.findAll({ type: 'Svg' })).map(node => String(node.props.source)).filter(source => source.includes('<circle'))
  expect(marks).toHaveLength(3)
  expect(new Set(marks).size).toBe(1)
  expect(await drawsIn(board, '#c9661a', 'payments-api')).toBe(true)
  expect((await board.find({ type: 'Text', text: /^plain-icon$/ }))?.props.color).toBeUndefined()
  // With its icon hidden, a project with no color is listed like any other with none.
  const texts = (await seen(board)).map(one => one.text)
  expect(texts).toContain('plain-icon')
  await board.unmount()

  // The status has no dot either: the color's own words show it.
  const { text } = await $.command.run(typed('status'))
  const status = await $.ui.mount({ plugin: 'peacock', component: 'CommandOutput', props: { command: 'peacock', args: 'status', text, isErrored: false }, surface: 'desktop' } as never)
  expect(await status.find({ type: 'Text', text: '●' })).toBeUndefined()
  expect(await drawsIn(status, '#2f6fd0', 'blue (#2f6fd0)')).toBe(true)
  await status.unmount()

  // No reply shows one, and an icon picked now is saved for later.
  for (const args of ['', 'status', 'pause', '', 'resume']) {
    expect((await $.command.run(typed(args))).text).not.toContain('🚀')
  }
  expect((await $.command.run(typed('icon ★'))).text).toMatch(/★ is saved for notes-web, but the icon place is off/)
  expect((await $.command.run(typed('icon reset'))).text).toMatch(/has its automatic icon again, hidden for now/)
  await $.command.run(typed('icon 🚀'))

  expect((await $.command.run(typed('show icon'))).text).toMatch(/Icon: 🚀/)
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await band.find({ type: 'Text', text: '🚀' })).toBeDefined()
  await band.unmount()
})

// How a page of this color looks with words in `over` laid on the app's text color: what a person sees.
// The pages are the band's own, measured in the desktop app: darker than the page in light mode, and lighter in dark mode.
const BOTH = [
  { mode: 'light', page: '#f0f0ef', text: [25, 25, 25] },
  { mode: 'dark', page: '#212121', text: [239, 239, 239] },
] as const
const laidOver = (over: string, text: readonly number[]): string => {
  const [red, green, blue, alpha] = [1, 3, 5, 7].map(at => parseInt(over.slice(at, at + 2), 16)) as [number, number, number, number]

  return `#${[red, green, blue].map((part, at) => Math.round((part * alpha + text[at]! * (255 - alpha)) / 255).toString(16).padStart(2, '0')).join('')}`
}
const FAR = ['#ffff00', '#ffffff', '#000000', '#000033', '#808080', '#fafafa', '#0000ff', '#00ff00', '#ff00ff', '#010101']

test('every color has a shade that reads at 4.5:1 in light mode and one in dark mode, and stays as it is where it reads', () => {
  // The built-in colors, hard ones, and some from every part of the range.
  const range = ['00', '40', '80', 'c0', 'ff'].flatMap((red, _, parts) => parts.flatMap(green => parts.map(blue => `#${red}${green}${blue}`)))

  for (const color of [...Object.values(COLORS), ...FAR, ...range]) {
    const shades = shadesOf(color)
    expect(shades.over, color).toMatch(/^#[0-9a-f]{8}$/)

    for (const { mode, page, text } of BOTH) {
      const drawn = laidOver(shades.over, text)
      expect(contrast(shades[mode], page), `${color} in ${mode} mode`).toBeGreaterThanOrEqual(4.5)
      // What is drawn twice comes out as the shade the links have.
      for (const at of [1, 3, 5]) {
        expect(Math.abs(parseInt(drawn.slice(at, at + 2), 16) - parseInt(shades[mode].slice(at, at + 2), 16)), `${color} drawn in ${mode} mode`).toBeLessThanOrEqual(1)
      }
    }
  }

  // A built-in color that reads in one mode keeps its look there. No part of it moves far: cyan moves most, by 36 of 255 in dark mode.
  for (const [name, color] of Object.entries(COLORS)) {
    for (const { mode, page } of BOTH) {
      if (contrast(color, page) >= 4.6) {
        const moved = Math.max(...[1, 3, 5].map(at => Math.abs(parseInt(color.slice(at, at + 2), 16) - parseInt(shadesOf(color)[mode].slice(at, at + 2), 16))))
        expect(moved, `${name} in ${mode} mode`).toBeLessThanOrEqual(40)
      }
    }
  }
})

// Each in two halves: with every color in one test, it came close to the time a test gets.
for (const [icons, half] of [['show', 0], ['show', 1], ['hide', 0], ['hide', 1]] as const) {
  test(`in the desktop app a name takes a shade for each mode, after ${icons} icon, half ${half + 1} of the colors`, async ($, on) => {
    const store = engine(on)
    // A pale or dark color is asked about, and kept here.
    choice = 1
    await $.session.start(start)
    await $.command.run(typed(`${icons} icon`))

    for (const color of [...Object.values(COLORS), ...FAR].filter((_, at) => at % 2 === half)) {
      store.set('session:s-2', { id: 's-2', name: 'other', root: '/work/other', color: '#c9661a', glyph: '◆', status: 'idle', at: clock })
      await $.command.run(typed(`color ${color}`))
      await $.command.run(typed('board'))
      const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
      const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
      const inks = async (ui: Pick<typeof band, 'findAll'>, name: string) => (await ui.findAll({ type: 'Text', text: name })).map(node => node.props.color)
      // This project's color is the links' too, and another's is laid over the app's text color.
      expect(await inks(band, 'notes-web'), color).toEqual(['suggestion'])
      expect(await drawsIn(band, color, 'notes-web'), color).toBe(true)
      expect(await inks(board, 'other')).toEqual(['text', shadesOf('#c9661a').over])
      await band.unmount()
      await board.unmount()

      // With the accent place off the links are the app's own blue, so the name lets go of them.
      await $.command.run(typed('hide accent'))
      const alone = await $.ui.mount({ ...BAND, surface: 'desktop' })
      expect(await inks(alone, 'notes-web'), color).toEqual(['text', shadesOf(color).over])
      await alone.unmount()
      await $.command.run(typed('show accent'))
    }
  })
}

test('a look still being sent when the accent is turned off does not leave names in the color of the links', async ($, on) => {
  engine(on)
  await $.session.start(start)
  await $.command.run(typed('hide border'))
  let arrive: () => void = () => {}
  slowTheme = new Promise<void>(resolve => (arrive = resolve))
  const first = $.command.run(typed('color #c9661a'))

  while (slowTheme !== undefined) {
    await tick()
  }
  await $.command.run(typed('hide accent'))
  arrive()
  await first
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await band.findAll({ type: 'Text', text: 'notes-web' })).map(node => node.props.color)).toEqual(['text', shadesOf('#c9661a').over])
  await band.unmount()
})

test('the layer under a name takes no room, and both are cut in the same place', async ($, on) => {
  const store = engine(on)
  store.set('session:s-2', { id: 's-2', name: 'other', root: '/work/other', color: '#c9661a', glyph: '◆', status: 'idle', at: clock })
  await $.session.start(start)
  await $.command.run(typed('board'))
  const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const [under, over] = await board.findAll({ type: 'Text', text: 'other' })
  const { color: _, ...below } = under!.props
  const { color: __, ...above } = over!.props
  expect(below).toEqual(above)
  expect(above.wrap).toBe('truncate-end')
  const layer = (await board.findAll({ type: 'Box' })).filter(box => box.text === 'other' && box.props.height === 0)
  expect(layer).toHaveLength(1)
  // Without the start, the app centers the words on no height and draws them half a line too high.
  expect(layer[0]!.props).toMatchObject({ alignItems: 'flex-start', overflow: 'visible' })
  await board.unmount()
})

test('outside the desktop app a name is drawn once, in one color that shows in both modes', async ($, on) => {
  engine(on)
  await $.session.start(start)

  for (const color of [...Object.values(COLORS), ...FAR]) {
    await $.command.run(typed(`color ${color}`))

    for (const surface of ['terminal', 'vscode', 'mobile'] as const) {
      const band = await $.ui.mount({ ...BAND, surface })
      const inks = (await band.findAll({ type: 'Text', text: 'notes-web' })).map(node => node.props.color as string)
      await band.unmount()
      expect(inks, `${color} on ${surface}`).toHaveLength(1)
      expect(inks[0]).toMatch(/^#[0-9a-f]{6}$/i)

      for (const page of ['#f9f9f7', '#2a2a28']) {
        expect(contrast(inks[0]!, page), `${color} drawn as ${inks[0]}`).toBeGreaterThanOrEqual(2.7)
      }
      if (Object.values(COLORS).includes(color)) {
        expect(inks[0]).toBe(color)
      }
    }
  }
})

test('a list of places saved before icon was one keeps its icons until they are hidden, and a change reaches other sessions', async ($, on) => {
  const store = engine(on)
  store.set('look:/work/notes-web', { color: '#2f6fd0', glyph: '🚀' })
  store.set('places', ['band'])
  await $.session.start(start)
  const shows = async (): Promise<boolean> => {
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    const found = (await ui.find({ type: 'Text', text: '🚀' })) !== undefined
    await ui.unmount()

    return found
  }
  expect(await shows()).toBe(true)
  // The icon is no reason to send the app a theme: with only the band on, its own look stays.
  expect(painted.at(-1)).toBeNull()
  // Changing another place keeps them too.
  await $.command.run(typed('show messages'))
  expect(await shows()).toBe(true)
  await $.command.run(typed('hide icon'))
  expect(await shows()).toBe(false)
  // And changing another place now keeps them hidden.
  await $.command.run(typed('hide messages'))
  await $.command.run(typed('pet cat'))
  expect(await shows()).toBe(false)

  // Another session shows them, then an older version saves a list that knows nothing of icons, then a damaged one.
  for (const saved of [['band', 'icon'], ['accent', 'band'], ['band', 7, null, 'nope']]) {
    store.set('places', ['band', 'no-icon'])
    await tick()
    expect(await shows()).toBe(false)
    const count = painted.length
    store.set('places', saved)
    await tick()
    expect(painted.length).toBeGreaterThan(count)
    expect(await shows()).toBe(true)
  }
})

// The other form of a place's name: the singular of a plural, or the plural of a singular.
const otherForm = (place: string): string => (place.endsWith('s') ? place.slice(0, -1) : `${place}s`)

test('every place works in its other form, in capitals', async ($, on) => {
  engine(on)
  await $.session.start(start)
  const run = async (args: string): Promise<string> => (await $.command.run(typed(args))).text ?? ''
  await run('blue')
  await run(HIDE_EVERY)
  for (const place of Object.keys(PLACES)) {
    const word = otherForm(place).toUpperCase()
    expect(await run(`show ${word}`), word).toContain(`Turned on ${place}.`)
    expect(await run(`hide ${word}`), word).toContain(`Turned off ${place}.`)
  }
})

test('both forms of a place can be mixed, and the commands named like one work in the singular and the plural', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  const run = async (args: string): Promise<string> => (await $.command.run(typed(args))).text ?? ''
  await run('blue')
  await run(HIDE_EVERY)
  // Both forms at once are one place, and beside a wrong word nothing changes.
  expect(await run('show icons icon message messages')).toContain('Turned on icon, messages.')
  const places = store.get('places')
  expect(await run('hide icons sidebars')).toMatch(/can't color "sidebars"/)
  expect(store.get('places')).toEqual(places)

  expect(await run('icons 🚀')).toMatch(/now shows 🚀/)
  expect(await run('icons reset')).toMatch(/automatic icon again/)
  expect(await run('pets cat')).toMatch(/has a pet cat/)
  expect(await run('backdrops bubbles')).toMatch(/has the bubbles backdrop/)

  // Not a place: a double plural, a lone s, nothing, a built-in name, and a place that is no command.
  for (const word of ['iconss', 's', '', 'constructors', 'favorites']) {
    expect(placeOf(word), word).toBeUndefined()
  }
  expect(await run('bands')).toMatch(/doesn't know "bands"/)
})

test('icon is listed, offered and covered by all like any other place', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  const run = async (args: string): Promise<string> => (await $.command.run(typed(args))).text ?? ''
  await run('blue')
  expect(await run('help')).toMatch(/- `icon` \(on by default\): the project's icon/)
  expect(await run('status')).toMatch(/Places on: accent, band, icon\n/)
  expect(await run('hide band ICON')).toMatch(/Turned off band, icon\./)
  expect(await run('show')).toMatch(/\*\*off\*\* `icon`/)
  await run(SHOW_EVERY)
  expect(await run('status')).toContain('Places off: none')
  await run(HIDE_EVERY)
  expect(await run('status')).toContain('Places on: none')
  await run('show icon')
  await run('pause')
  expect(await run('hide icon')).toMatch(/Saved: turned off icon\. .*is paused/)
  expect(await run('status')).toContain('Places on: none')
})

test('show and hide typed while paused are saved, draw nothing until resume, and say so', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  const run = async (args: string): Promise<string> => (await $.command.run(typed(args))).text ?? ''
  const bubble = (): unknown => (painted.at(-1) as { colors: { inputs: { dark: Record<string, string> } } } | null)?.colors.inputs.dark['bg-user-message']
  const banded = async (): Promise<boolean> => {
    const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
    const isThere = (await band.find({ type: 'Text', text: /^notes-web$/ })) !== undefined
    await band.unmount()

    return isThere
  }
  await run('pause')
  painted.length = 0

  // The order that lost a change before: show, then resume, then a color.
  const reply = await run('show messages nudges')
  expect(reply).toContain('Saved: turned on messages, nudges. Peacock for Claude is paused, so nothing shows until you type /peacock resume.')
  expect(reply).toContain('Places on: accent, band, icon, messages, nudges')
  expect(reply).toContain('- Peacock: paused')
  expect(store.get('off')).toBe(true)
  expect(await run('hide accent')).toContain('Saved: turned off accent.')
  await run('blue')
  await tick()
  expect(painted.every(one => one === null)).toBe(true)
  expect(await banded()).toBe(false)
  expect(await run('show')).toMatch(/is paused[^]*\*\*off\*\* `accent`[^]*\*\*on\*\* `messages`/)

  expect(await run('resume')).toContain('Places on: band, icon, messages, nudges')
  expect(bubble()).toBeDefined()
  expect(await banded()).toBe(true)

  // A word that isn't a place still changes nothing, and once it runs again the reply no longer says saved.
  await run('pause')
  const places = store.get('places')
  expect(await run('show mesages')).toMatch(/Did you mean \/peacock show messages\?/)
  expect(store.get('places')).toEqual(places)
  await run('resume')
  expect(await run('hide messages')).toMatch(/^Turned off messages\./)
})

test('a pet or a backdrop picked while paused is saved, draws nothing until resume, and says so', async ($, on) => {
  const store = engine(on)
  const key = 'look:/work/notes-web'
  await $.session.start(start)
  const run = async (args: string): Promise<string> => (await $.command.run(typed(args))).text ?? ''
  const scene = (): string | undefined => (painted.at(-1) as { backdrop?: { scene: string } } | null)?.backdrop?.scene
  const waits = 'Peacock for Claude is paused, so nothing shows until you type /peacock resume.'
  await run('green')
  await run('pause')
  painted.length = 0

  expect(await run('pet dog')).toMatch(/Saved\. notes-web now has a pet [^]*is paused, so nothing shows until[^]*Places on: .*pet/)
  expect(await run('pet cat')).toContain('Saved. ')
  expect(await run('backdrop firefly')).toContain('Saved. notes-web now has the firefly backdrop, soft.')
  expect(await run('backdrop firefly bold')).toContain(`Saved. notes-web now has the firefly backdrop, bold. It shows in the desktop app. ${waits}`)
  expect(await run('pet')).toContain(waits)
  expect(await run('backdrop')).toContain(waits)
  expect(store.get(key)).toEqual({ color: COLORS.green, pet: 'cat', scene: 'firefly', strength: 'bold' })
  expect(store.get('off')).toBe(true)
  await tick()
  expect(painted.every(one => one === null)).toBe(true)

  // A word that is wrong saves nothing, paused or not.
  const saved = [store.get(key), store.get('places')]
  for (const args of ['pet dgo', 'pet cat loud', 'backdrop aurora', 'backdrop firefly loud', 'pet strength', 'pet off', 'backdrop off', 'backdrop strength bold', 'backdrop cat']) {
    expect(await run(args)).not.toContain('Saved')
    expect([store.get(key), store.get('places')]).toEqual(saved)
  }

  expect(await run('resume')).toContain('Backdrop: firefly, bold · Pet: ')
  expect(scene()).toBeDefined()

  // Hiding is saved too, and once it runs again the reply no longer says saved.
  await run('pause')
  expect(await run('hide pet')).toContain('Saved: turned off pet.')
  expect(await run('hide backdrop')).toContain('Saved: turned off backdrop.')
  await run('resume')
  expect(scene()).toBeUndefined()
  expect(await run('pet cat')).toMatch(/^notes-web now has a pet/)
})

test('a pet picked while paused in a project with no color shows after resume', async ($, on) => {
  engine(on)
  await $.session.start(start)
  await $.command.run(typed('pause'))
  painted.length = 0
  await $.command.run(typed('pet cat'))
  expect(painted.every(one => one === null)).toBe(true)
  await $.command.run(typed('resume'))
  expect(painted.at(-1)).toMatchObject({ backdrop: {} })
})

test('with icons hidden, a project with only an icon looks like one with nothing set', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  await $.command.run(typed('icon 🚀'))
  const said = (await $.command.run(typed('hide icon'))).text ?? ''
  expect(said).toMatch(/Only a pet shows without a color/)
  for (const place of [{ ...BAND, surface: 'desktop' } as never]) {
    const ui = await $.ui.mount(place)
    expect(await ui.find({ type: 'Text', text: /notes-web|●|🚀/ })).toBeUndefined()
    await ui.unmount()
  }
  // Clearing everything starts fresh, icons included.
  await $.command.run(typed('clear all'))
  expect(store.get('places')).toEqual(['accent', 'band', 'icon', 'border', 'no-nudges'])
})

// A board with this session and others, their session files, and the desktop app's own tool for opening one.
const openable = async ($: TestEngine, on: TestOn, count = 1, status = 'idle') => {
  const store = engine(on)
  const ids = [...Array(count).keys()].map(n => `s-${n + 2}`)
  for (const id of ids) store.set(`session:${id}`, { id, name: 'payments-api', root: '/work/payments-api', color: '#c9661a', glyph: '○', status, at: 999_000 })
  const files: Record<string, Record<string, unknown>> = { '1.json': { sessionId: 's-1', startedAt: 1_000, hostSessionId: 'local_me' } }
  ids.forEach((id, n) => {
    files[`${n + 2}.json`] = { sessionId: id, name: `Title ${id}`, nameSource: 'user', startedAt: 1_000, hostSessionId: `local_${id}` }
  })
  const app = { version: '2.1.358', hasTool: true, calls: [] as Record<string, unknown>[], answer: (): unknown => said('Opened session local_s-2 in a split pane (pane 1) beside this one.') }
  on('env.get', (_, e) => ({ value: (e as { name: string }).name === 'HOME' ? '/home/ada' : undefined }))
  on('fs.list', (_, e) => {
    if ((e as { path: string }).path !== '/home/ada/.claude/sessions') {
      throw new Error('ENOENT')
    }

    return { value: Object.keys(files).map(name => ({ name, kind: 'file', size: 1, mtimeMs: 1, isLink: false })) } as never
  })
  disk = path => {
    const file = files[path.slice('/home/ada/.claude/sessions/'.length)]

    return file && JSON.stringify(file)
  }
  waits.length = 0
  on('session.version', () => ({ value: { version: app.version, base: app.version } }) as never)
  on('clock.after', () => new Promise(resolve => { waits.push(() => resolve({ value: undefined } as never)) }))
  on('tool.list', () => ({ value: app.hasTool ? [{ name: 'mcp__ccd_window__open_session_in', description: '', mcp: true }] : [] }) as never)
  on('tool.call', { tool: 'mcp__ccd_window__open_session_in' }, (_, e) => {
    app.calls.push(e as never)

    return app.answer() as never
  })
  // Undefined where a row can't be drawn as a button.
  if (!(await cardProbe(on)($))) {
    return undefined
  }
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  await $.command.run(typed('board'))
  const draw = async (surface: 'desktop' | 'terminal' = 'desktop') => {
    const board = await $.ui.mount({ ...PANE, surface })
    const texts = (await seen(board)).map(node => node.text)
    const buttons = (await board.findAll({ type: 'Button' })).map(node => String(node.props.key ?? node.key)).filter(key => key.startsWith('open-'))
    await board.unmount()

    return { texts, buttons }
  }
  const press = async (id = 's-2') => {
    const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
    await board.press({ key: `open-${id}` })
    await board.unmount()
  }

  return { store, files, app, draw, press }
}
// Ends each wait the mod started.
const waits: (() => void)[] = []
const OPEN_HINT = 'Click a session to open it on the right'
const said = (text: string, more: object = {}) => ({ result: text, text, ...more })

test('a press anywhere on a board row opens that session beside this one, and says where in a few words', async ($, on) => {
  const opened = await openable($, on)
  if (opened === undefined) {
    return
  }
  const { store, app, draw, press } = opened
  const before = await draw()
  expect(before.buttons).toEqual(['open-s-2'])
  // Said before the press too, once and above the rows.
  expect(before.texts.filter(text => text === OPEN_HINT)).toHaveLength(1)
  expect(before.texts.indexOf(OPEN_HINT)).toBeLessThan(before.texts.indexOf('Title s-2'))
  await press()
  expect(app.calls).toHaveLength(1)
  expect(app.calls[0]).toMatchObject({ session_id: 'local_s-2', target: 'split' })
  const { texts } = await draw()
  expect(texts).toContain('Opened on the right.')
  expect(texts.join()).not.toContain('local_')
  expect(JSON.stringify([...store.entries()])).not.toMatch(/local_|Opened/)
  // It stands in for the project's name and what follows it, below the title, and adds no line.
  expect(texts).toHaveLength(before.texts.length - 1)
  expect(texts).toContain('Title s-2')
  expect(texts).not.toContain('payments-api')
  // Its time is up, and the name comes back with no other change to draw the board again.
  const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
  waits.splice(0).forEach(end => end())
  await tick()
  expect((await seen(board)).map(node => node.text)).toEqual(before.texts)
  // The whole row is the button: its title, name and time are all inside it, with an arrow and words for who can't see it.
  const card = (await board.findAll({ type: 'Button' })).find(node => node.key === 'open-s-2')
  expect(card?.props).toMatchObject({ plain: true, label: 'Open Title s-2, payments-api, idle, update Peacock' })
  for (const part of ['Title s-2', 'payments-api', '→']) expect(JSON.stringify(card)).toContain(part)
  // With the pointer on the row the arrow stands out, and nothing else changes. Only a row that opens has one.
  const drawn = JSON.stringify(await board.drawn())
  expect(drawn.match(/"hover":\{[^}]*\}/g)).toEqual(['"hover":{"dimColor":false,"bold":true}'])
  expect(card && JSON.stringify(card)).toContain('"hover":{"dimColor":false,"bold":true}')
  // The app draws a box around it under the pointer: every row keeps the same room inside, so none is out of line.
  const boxes = await board.findAll({ type: 'Box' })
  for (const key of ['board-s-1', 'board-s-2']) expect(boxes.find(node => node.key === key)?.props).toMatchObject({ paddingX: 1, paddingY: 'xs' })
  // The times end on one line, whatever the title's length: on each row's first line the title takes the width that is
  // left, and the time and the arrow's place are one part of a set width. A third part there would let the time float.
  for (const title of ['notes-web', 'Title s-2']) {
    const first = boxes.filter(node => !node.key && JSON.stringify(node).includes(title)).map(node => node.children ?? []).filter(parts => parts.length > 1 && JSON.stringify(parts.at(-1)).includes('"width":2')).pop()
    expect([title, first?.length]).toEqual([title, 2])
    expect((first?.[0] as { props: object }).props).toMatchObject({ flexGrow: 1, flexShrink: 1, minWidth: 0 })
    expect((first?.[1] as { props: object }).props).toMatchObject({ flexShrink: 0 })
  }
  // The row of this session isn't one, and has no arrow.
  expect(before.texts.filter(text => text === '→')).toHaveLength(1)
  await board.unmount()
})

test('the label of a board row says all the row shows, since a screen reader reads it in place of the row', async ($, on) => {
  const opened = await openable($, on)
  if (opened === undefined) {
    return
  }
  const { store, files } = opened
  const label = async (more: object) => {
    store.set('session:s-2', { id: 's-2', name: 'payments-api', root: '/work/payments-api', color: '#c9661a', glyph: '○', status: 'idle', at: clock, model: 'Opus 5.6', canTell: true, ...more })
    await tick()
    const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
    const found = (await board.findAll({ type: 'Button' })).find(node => node.key === 'open-s-2')?.props.label
    await board.unmount()

    return found
  }
  store.set('details', true)
  expect(await label({ since: clock - 3_600_000 })).toBe('Open Title s-2, payments-api, idle for 1 hour, Opus 5.6')
  expect(await label({ status: 'busy', since: clock - 300_000, doing: { text: 'Running the tests' } })).toBe('Open Title s-2, payments-api, working for 5 minutes, Running the tests, Opus 5.6')
  expect(await label({ status: 'waiting', since: clock, doing: { text: 'Asks: Which database?' } })).toBe('Open Title s-2, payments-api, needs your input, Asks: Which database?, Opus 5.6')
  // With activity hidden, the label tells no more than the row does.
  store.set('details', false)
  expect(await label({ status: 'waiting', since: clock, doing: { text: 'Asks: Which database?' } })).toBe('Open Title s-2, payments-api, needs your input, Opus 5.6')
  // With no title, the project's name is said once.
  delete files['2.json']?.name
  expect(await label({})).toMatch(/^Open payments-api, idle, (?!.*payments-api)/)
})

test('a session in another app has no arrow and does not open, and its time stays in line with the rest', async ($, on) => {
  const opened = await openable($, on, 2)
  if (opened === undefined) {
    return
  }
  const { files, draw } = opened
  files['3.json'] = { ...files['3.json'], hostSessionId: undefined, entrypoint: 'cli', cwd: '/work/payments-api', status: 'waiting' }
  // Folded, every row on show but this session's opens, so the line needs no more words.
  expect((await draw()).texts).toContain(OPEN_HINT)
  const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await board.press({ key: 'board-elsewhere' })
  const texts = (await seen(board)).map(node => node.text)
  expect(texts).toContain('Title s-3')
  expect(texts).not.toContain(OPEN_HINT)
  expect(texts).toContain('Click a session with an → to open it on the right')
  expect((await board.findAll({ type: 'Button' })).map(node => node.key)).not.toContain('open-s-3')
  expect(texts.filter(text => text === '→')).toHaveLength(1)
  // The arrow's place is there on all three rows, also where it is empty.
  expect((await board.findAll({ type: 'Box' })).filter(node => node.props.width === 2 && node.props.justifyContent === 'flex-end').map(node => node.text).sort()).toEqual(['', '', '→'])
  await board.unmount()
})

test('a board row cannot be pressed when its session cannot be opened', async ($, on) => {
  const opened = await openable($, on, 3)
  if (opened === undefined) {
    return
  }
  const { files, app, draw } = opened
  // One in a terminal has no app id, and one of another shape is none.
  delete files['3.json']?.hostSessionId
  files['4.json'] = { ...files['4.json'], hostSessionId: 'local_../../x' }
  expect((await draw()).buttons).toEqual(['open-s-2'])
  // With no button anywhere, no line about one.
  expect(await draw('terminal').then(({ texts }) => texts)).not.toContain(OPEN_HINT)
  expect((await draw('terminal')).buttons).toEqual([])
  app.hasTool = false
  expect(await draw().then(({ texts }) => texts)).not.toContain(OPEN_HINT)
  const { texts, buttons } = await draw()
  expect(buttons).toEqual([])
  expect(texts).toContain('Title s-2')
  expect(texts).not.toContain('→')
  // An older Claude Code can't draw a row as a card, so the rows stay plain and nothing says they open.
  app.hasTool = true
  app.version = '2.1.357'
  const older = await draw()
  expect(older.buttons).toEqual([])
  expect(older.texts.map(text => text.replace(' ⌄', '').replace(/^\[ \] /, ''))).toEqual(texts)
})

test('a row with only its project\'s name opens too, and says so in that line', async ($, on) => {
  // Waiting, so the thin line from its icon is inside the card too.
  const opened = await openable($, on, 1, 'waiting')
  if (opened === undefined) {
    return
  }
  const { files, app, draw, press } = opened
  delete files['2.json']?.name
  const before = await draw()
  expect(before.texts).toContain('Needs you · 1')
  expect(before.texts).toContain('payments-api')
  await press()
  const { texts } = await draw()
  expect(app.calls).toHaveLength(1)
  expect(texts).toContain('Opened on the right.')
  expect(texts).not.toContain('update Peacock')
  expect(texts).toHaveLength(before.texts.length)
  // A failure is long, so it gets a line of its own and the name stays.
  app.answer = () => ({ deny: 'No.' })
  await press()
  const failed = (await draw()).texts
  expect(failed).toContain('payments-api')
  expect(failed).toContain("It didn't open. No.")
})

test('when the app does not open the session, the row says so without the long id', async ($, on) => {
  const opened = await openable($, on)
  if (opened === undefined) {
    return
  }
  const { app, draw, press } = opened
  for (const [answer, shown] of [
    [() => ({ deny: 'The user said no to local_s-2.' }), "It didn't open. The user said no to the session."],
    [() => said('This session is not on screen.', { isError: true }), "It didn't open. This session is not on screen."],
    [() => said('Session local_s-2 is already visible.'), 'The session is already visible.'],
    [() => said(''), 'The app gave no answer. Look for the session in the sidebar.'],
  ] as const) {
    app.answer = answer
    await press()
    expect((await draw()).texts).toContain(shown)
  }
  app.answer = () => said('x'.repeat(5_000), { isError: true })
  await press()
  expect((await draw()).texts.find(text => text.startsWith("It didn't open."))?.length).toBeLessThan(200)
  app.answer = () => {
    throw new Error('gone')
  }
  await press()
  expect((await draw()).texts.some(text => text.startsWith("It didn't open."))).toBe(true)
  // A failure stays until the next press.
  clock += 31_000
  expect((await draw()).texts.some(text => text.startsWith("It didn't open."))).toBe(true)
})

test('while the app waits on one session, a second press on it does nothing and another row still opens', async ($, on) => {
  const opened = await openable($, on, 2)
  if (opened === undefined) {
    return
  }
  const { app } = opened
  let answerFirst: (answer: unknown) => void = () => undefined
  app.answer = () => new Promise(resolve => { answerFirst = resolve })
  const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const texts = async () => (await seen(board)).map(node => node.text)
  const first = board.press({ key: 'open-s-2' })
  // `tick` also gives what a press started the time to reach the app.
  await tick()
  expect(app.calls).toHaveLength(1)
  expect(await texts()).toContain('Opening. The app may ask first.')
  await board.press({ key: 'open-s-2' })
  expect(app.calls).toHaveLength(1)
  app.answer = () => said('Opened session local_s-3 in a split pane.')
  await board.press({ key: 'open-s-3' })
  expect(app.calls).toHaveLength(2)
  // The first one's late answer doesn't take the place of the second's.
  answerFirst({ deny: 'too late' })
  await first
  expect(await texts()).toContain('Opened on the right.')
  expect((await texts()).join()).not.toContain('too late')
  await board.unmount()
})

test('a row whose press was cut short by a reload of the mod goes back to normal and opens again', async ($, on) => {
  const opened = await openable($, on)
  if (opened === undefined) {
    return
  }
  const { app } = opened
  // A reload runs the start of the session again and keeps what the row said. Whoever waited for the app's answer is gone.
  const reload = async () => {
    await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  }
  // The board stays open all along, so each change has to draw it again.
  const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const texts = async () => (await seen(board)).map(node => node.text)
  const press = () => board.press({ key: 'open-s-2' })
  const before = await texts()
  let answerLate: (answer: unknown) => void = () => undefined
  app.answer = () => new Promise(resolve => { answerLate = resolve })
  const cut = press()
  await tick()
  expect(await texts()).toContain('Opening. The app may ask first.')
  await reload()
  expect(await texts()).toEqual(before)
  app.answer = () => said('Opened session local_s-2 in a split pane.')
  await press()
  expect(app.calls).toHaveLength(2)
  expect(await texts()).toContain('Opened on the right.')
  // An answer to the first press that still comes changes nothing.
  answerLate({ deny: 'too late' })
  await cut
  expect(await texts()).toContain('Opened on the right.')
  // "Opened" lost what would have ended it too.
  await reload()
  expect(await texts()).toEqual(before)
  // Why it didn't open is still worth reading.
  app.answer = () => ({ deny: 'No.' })
  await press()
  await reload()
  expect(await texts()).toContain("It didn't open. No.")
  await board.unmount()
})

// Three sessions wait: one for permission, one with a question, one finished. Returns how to look and press, or undefined where
// a line can't be drawn as a button.
const crowd = async ($: Parameters<typeof openable>[0], on: Parameters<typeof openable>[1]) => {
  const opened = await openable($, on, 3, 'waiting')
  if (opened === undefined) {
    return undefined
  }
  const { store, app } = opened
  store.set('details', true)
  // The pet on a nudge is this project's own, not a waiting session's.
  store.set('look:/work/notes-web', { pet: 'cat' })
  await $.command.run(typed('show pet'))
  store.set('session:s-2', { ...asking, doing: { text: 'Asks: Which simulator should I use?', question: simulator } })
  store.set('session:s-3', { ...asking, id: 's-3', name: 'shop', color: '#d9822b', glyph: '◆', root: '/shop', since: 900_000, doing: { text: 'Asks to edit cart.ts' } })
  store.set('session:s-4', { ...asking, id: 's-4', name: 'api', color: '#2f9e8f', glyph: '🧪', root: '/api', since: 990_000, doing: { text: 'Waiting for your answer' } })
  await $.prompt.submit({ text: 'hello' } as never)
  await tick()
  const look = async (surface: 'desktop' | 'terminal' = 'desktop', bodyColumns = 80) => {
    const band = await $.ui.mount({ ...BAND, props: { ...BAND.props, bodyColumns }, surface })
    const all = await band.findAll({ type: 'Button' })
    const buttons = all.filter(node => String(node.props.key).startsWith('peacock-nudge')).map(node => ({ key: String(node.props.key), label: String(node.props.label), plain: node.props.plain === true }))
    const texts = await nudgeTexts(band)
    const boxes = await band.findAll({ type: 'Box' })
    const svgs = (await band.findAll({ type: 'Svg' })).map(node => ({ alt: String(node.props.alt), source: String(node.props.source), height: Number(node.props.height) }))
    // What the top line's button holds: the words and pictures a press on it covers.
    type Part = { type?: unknown; props?: Record<string, unknown>; children?: unknown[] }
    const inside = (node: unknown): string[] =>
      typeof node === 'string' ? [node] : Array.isArray(node) ? node.flatMap(inside) : node === null || typeof node !== 'object' ? [] : [...((node as Part).type === 'Svg' && (node as Part).props?.alt ? [String((node as Part).props?.alt)] : []), ...inside((node as Part).children ?? [])]
    const stack = inside(all.find(node => node.props.key === 'peacock-nudge-stack'))
    await band.unmount()
    const holder = boxes.find(node => (node as unknown as { children?: { props?: { key?: unknown } }[] }).children?.some(child => child?.props?.key === 'peacock-nudge-open-0'))

    return { stack, buttons, keys: buttons.map(button => button.key), texts, svgs, holder: holder?.props.flexDirection, ends: boxes.filter(node => node.props.justifyContent === 'flex-end' && node.props.flexGrow === 1).length, gives: boxes.filter(node => Number(node.props.flexShrink) > 1).length, wraps: boxes.filter(node => node.props.flexWrap === 'wrap').length, fills: boxes.filter(node => node.props.backgroundColor !== undefined && node.props.backgroundColor !== 'transparent').length, rooms: boxes.filter(node => node.props.minWidth === 2 && node.props.justifyContent === 'center').length }
  }
  const press = async (key: string) => {
    const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
    await band.press({ key })
    await band.unmount()
  }

  return { store, app, look, press }
}

test('several waiting sessions are one line that counts those that need you, and opens into two lines each', async ($, on) => {
  const opened = await crowd($, on)
  if (opened === undefined) {
    return
  }
  const { store, look, press } = opened
  // Closed, once the pet has called out: one line with an arrow and an X, whatever the count.
  await look()
  clock += 8_000
  await tick()
  let seen = await look()
  expect(seen.keys).toEqual(['peacock-nudge-stack', 'peacock-nudge-hide-all'])
  expect(seen.texts).toContain('3 sessions need you')
  // A label takes the place of the words in a button for a screen reader, so it says them too.
  expect(seen.buttons.map(button => button.label)).toEqual(['3 sessions need you, folded', 'Hide all'])
  expect(seen.texts).not.toContain('shop')
  // The words and the pet are inside the button, so a press on them opens the list, not only one on the small arrow.
  // The X is its own button beside it.
  expect(seen.stack).toEqual(['A small cat', '3 sessions need you'])
  expect((await look('terminal')).stack).toEqual(['▶\uFE0E'])
  // Never the app's framed button, a fill of its own or a line that wraps: seen in the app, all three looked clunky.
  expect(seen.buttons.every(button => button.plain)).toBe(true)
  expect(seen.fills).toBe(0)
  expect(seen.wraps).toBe(0)
  // Opened: each session is its title and time, then what it needs and its project, the longest wait first and the
  // finished one last. Every icon has the same room, so the titles line up.
  await press('peacock-nudge-stack')
  seen = await look()
  expect(seen.keys).toEqual(['peacock-nudge-stack', 'peacock-nudge-hide-all', 'peacock-nudge-open-0', 'peacock-nudge-hide-0', 'peacock-nudge-open-1', 'peacock-nudge-hide-1', 'peacock-nudge-open-2', 'peacock-nudge-hide-2'])
  expect(seen.buttons.map(button => button.label)).toEqual(['3 sessions need you, open', 'Hide all', 'Open Title s-3, shop, Asks to edit cart.ts, waiting 1 minute', 'Hide Title s-3', 'Open Title s-2, web, Asks: Which simulator should I use?, waiting 1 minute', 'Hide Title s-2', 'Open Title s-4, api, Waiting on you', 'Hide Title s-4'])
  expect(seen.buttons.every(button => button.plain)).toBe(true)
  const from = seen.texts.indexOf('Title s-3')
  expect(seen.texts.slice(from, from + 5)).toEqual(['Title s-3', '→', '1m', 'Asks to edit cart.ts', '\u00a0·\u00a0shop'])
  expect(seen.texts).toContain('Asks: Which simulator should I use?')
  expect(seen.texts).toContain('Waiting on you')
  expect(seen.texts.filter(text => ['◆', '○', '🧪'].includes(text))).toEqual([])
  expect(seen.svgs.filter(svg => svg.source.includes('#cc8500'))).toHaveLength(3)
  expect(seen.rooms).toBe(3)
  // The row's button fills the row, and the time is pushed to its end, so the times of all rows end at one place in a
  // window of any width. The arrow comes before it, right after the title: at the end it read as pointing at the X. Seen in the app: in a wide window each time sat right after its own title.
  expect(seen.holder).toBe('column')
  expect(seen.ends).toBe(3)
  // In a narrow window the project's name gives way long before what the session needs.
  expect(seen.gives).toBe(3)
  // The dot goes with the name, so none is left alone when the name is cut. In a window too narrow for more than a
  // letter or two of it, the name is left out, and what the session needs keeps the line.
  // Here the two short lines keep their names, and the long question's name (web) is left out.
  const narrow = await look('desktop', 37)
  expect(narrow.texts).toContain('Asks to edit cart.ts')
  expect(narrow.texts.filter(text => text.includes('·') && !text.includes('ready'))).toEqual(['\u00a0·\u00a0shop', '\u00a0·\u00a0api'])
  expect(narrow.texts).not.toContain('\u00a0·\u00a0')
  // The pointer line of the board leads down to what each needs.
  expect(seen.svgs.filter(svg => svg.source.includes('q0 6 6 6'))).toHaveLength(3)
  expect(seen.fills).toBe(0)
  expect(seen.wraps).toBe(0)
  // The terminal has the same words, with a drawn corner for the pointer line and nothing to open.
  const terminal = await look('terminal')
  expect(terminal.keys).toEqual(['peacock-nudge-stack', 'peacock-nudge-hide-all', 'peacock-nudge-hide-0', 'peacock-nudge-hide-1', 'peacock-nudge-hide-2'])
  expect(terminal.texts.filter(text => text === '╰─')).toHaveLength(3)
  expect(terminal.svgs).toEqual([])
  // The X on a line hides that session only, says it still waits, and the count follows.
  await press('peacock-nudge-hide-0')
  expect(toasts.at(-1)).toBe('Hidden here. shop is still waiting for you.')
  seen = await look()
  expect(seen.texts).toContain('2 sessions need you')
  expect(seen.texts).not.toContain('Title s-3')
  // It stays hidden while that session waits for the same thing, and comes back when it waits anew.
  await tick()
  expect((await look()).texts).not.toContain('Title s-3')
  store.set('session:s-3', { ...asking, id: 's-3', name: 'shop', root: '/shop', since: 995_000, doing: { text: 'Asks to run a command: npm test' } })
  await tick()
  // It calls out again after its quiet moment, with the pet that speaks for them all.
  await look()
  clock += 2_100
  await tick()
  seen = await look()
  expect(seen.svgs.filter(svg => svg.alt === 'psst!')).toHaveLength(1)
  expect(seen.texts).toContain('3 sessions need you')
  clock += 8_000
  await tick()
  expect((await look()).texts).toContain('3 sessions need you')
  // A session that has only finished its reply doesn't need you, so it never nudges: the count is the board's.
  store.set('session:s-5', { ...asking, id: 's-5', name: 'docs', root: '/docs', status: 'idle', since: 992_000, doing: { text: 'Finished: edited notes.md' } })
  await tick()
  seen = await look()
  expect(seen.texts).toContain('3 sessions need you')
  expect(seen.texts.join(' ')).not.toMatch(/docs|ready/i)
  store.set('session:s-2', { ...asking, since: 996_000, doing: { text: 'Asks: Again?', question: { ...simulator, id: 'toolu_10' } } })
  store.set('session:s-3', { ...asking, id: 's-3', name: 'shop', root: '/shop', since: 997_000, doing: { text: 'Asks to edit a.ts' } })
  store.delete('session:s-4')
  store.delete('session:s-5')
  await tick()
  await look()
  clock += 8_000
  await tick()
  expect((await look()).texts).toContain('2 sessions need you')
  // Nothing was ever saved for an answer.
  expect([...store.keys()].filter(key => key.startsWith('answer:'))).toEqual([])
})

test('a hidden nudge stays hidden through sleep, activity off and on, and nudges off and on, until its session waits anew', async ($, on) => {
  const opened = await crowd($, on)
  if (opened === undefined) {
    return
  }
  const { store, look, press } = opened
  const seen = async (): Promise<string[]> => {
    await tick()

    return (await look()).keys.filter(key => key.startsWith('peacock-nudge-hide-'))
  }
  const question = { ...asking, doing: { text: 'Asks: Which simulator should I use?', question: simulator } }
  const permission = { ...asking, id: 's-3', name: 'shop', root: '/shop', since: 900_000, doing: { text: 'Asks to edit cart.ts' } }
  const { doing: _question, ...questionUntold } = question
  const { doing: _permission, ...permissionUntold } = permission
  const save = (...lines: { id: string; since?: number; doing?: unknown }[]) => lines.forEach(line => store.set(`session:${line.id}`, { ...line, at: clock }))
  store.delete('session:s-4')
  save(question, permission)
  expect(await seen()).toEqual(['peacock-nudge-hide-all'])
  await press('peacock-nudge-hide-all')
  expect(await seen()).toEqual([])

  // The computer slept: at first every line is old, and a check-in deletes it. Then each session checks in again.
  clock += 3_600_000
  expect(await seen()).toEqual([])
  store.delete('session:s-2')
  store.delete('session:s-3')
  expect(await seen()).toEqual([])
  save(question, permission)
  expect(await seen()).toEqual([])

  // Activity off: the lines no longer say what each session asks. On again: at first they still don't.
  await $.command.run(typed('hide activity'))
  save(questionUntold, permissionUntold)
  expect(await seen()).toEqual([])
  await $.command.run(typed('show activity'))
  expect(await seen()).toEqual([])
  save(question, permission)
  expect(await seen()).toEqual([])

  // Nudges off and on, and the mod paused and resumed.
  for (const [off, back] of [['hide nudges', 'show nudges'], ['pause', 'resume']] as const) {
    await $.command.run(typed(off))
    expect(await seen()).toEqual([])
    await $.command.run(typed(back))
    expect(await seen(), back).toEqual([])
  }

  // A new question, even in the same wait, and a new permission each nudge again.
  save({ ...question, doing: { text: 'Asks: Again?', question: { ...simulator, id: 'toolu_10' } } })
  expect(await seen()).toEqual(['peacock-nudge-hide-0'])
  save(question, { ...permission, since: clock })
  expect(await seen()).toEqual(['peacock-nudge-hide-all'])
})

test('a nudge hidden while activity is off stays hidden once it is on, and comes back for the next question or wait', async ($, on) => {
  const opened = await crowd($, on)
  if (opened === undefined) {
    return
  }
  const { store, look, press } = opened
  const isShowing = async (line: object | undefined): Promise<boolean> => {
    if (line !== undefined) {
      store.set('session:s-2', { ...line, at: clock })
    }
    await tick()

    return (await look()).keys.length > 0
  }
  const told = (id: string) => ({ ...asking, doing: { text: 'Asks: Which simulator should I use?', question: { ...simulator, id } } })
  store.delete('session:s-3')
  store.delete('session:s-4')
  await $.command.run(typed('hide activity'))
  expect(await isShowing(asking)).toBe(true)
  await press('peacock-nudge-hide-0')
  expect(await isShowing(asking)).toBe(false)
  await $.command.run(typed('show activity'))
  expect(await isShowing(told('toolu_9'))).toBe(false)
  expect(await isShowing(told('toolu_10'))).toBe(true)

  // The session went back to work: the hide is over, even if the next wait looks the same.
  await press('peacock-nudge-hide-0')
  expect(await isShowing(told('toolu_10'))).toBe(false)
  expect(await isShowing({ ...asking, status: 'busy', doing: { text: 'Running a command' } })).toBe(false)
  expect(await isShowing(told('toolu_10'))).toBe(true)

  // A question that gives way to a permission in one wait is something new.
  await press('peacock-nudge-hide-0')
  expect(await isShowing({ ...asking, doing: { text: 'Asks to run a command' } })).toBe(true)
  // While it slept it began another wait.
  await press('peacock-nudge-hide-0')
  clock += 3_600_000
  expect(await isShowing(undefined)).toBe(false)
  expect(await isShowing({ ...asking, since: clock, doing: { text: 'Asks to run a command' } })).toBe(true)
})

test('past five waiting sessions the rest are a count, and a nudge that is alone has no line for them all', async ($, on) => {
  const opened = await crowd($, on)
  if (opened === undefined) {
    return
  }
  const { store, look, press } = opened
  for (let at = 0; at < 4; at++) {
    store.set(`session:x-${at}`, { ...asking, id: `x-${at}`, name: `crowd-${at}`, root: `/c${at}`, since: 800_000 + at, doing: { text: 'Asks to run a command: ls' } })
  }
  // On a busy computer the timer may not be set again yet when a tick comes, and that tick then does nothing.
  for (let ticks = 0; ticks < 20 && !(await look()).texts.includes('7 sessions need you'); ticks++) {
    await tick()
  }
  await press('peacock-nudge-stack')
  let seen = await look()
  expect(seen.texts).toContain('7 sessions need you')
  expect(seen.keys.filter(key => key.startsWith('peacock-nudge-hide-'))).toEqual(['peacock-nudge-hide-all', 'peacock-nudge-hide-0', 'peacock-nudge-hide-1', 'peacock-nudge-hide-2', 'peacock-nudge-hide-3', 'peacock-nudge-hide-4'])
  expect(seen.texts).toContain('2 more sessions are waiting. Hide one to see the next.')
  // The X on the top line hides them all at once, and says they still wait. Nothing is opened.
  await press('peacock-nudge-hide-all')
  expect(toasts.at(-1)).toBe('Hidden here. 7 sessions are still waiting for you.')
  expect((await look()).keys).toEqual([])
  // One that waits anew is alone: its own two lines, with a press to open it and an X, and no arrow.
  store.set('session:s-2', { ...asking, since: 999_000, doing: { text: 'Asks: Again?', question: { ...simulator, id: 'toolu_11' } } })
  await tick()
  seen = await look()
  expect(seen.keys).toEqual(['peacock-nudge-open-0', 'peacock-nudge-hide-0'])
  expect(seen.texts).toContain('Asks: Again?')
})

test('a press on a nudge\'s line opens that session on the right, and the X beside it is a button of its own', async ($, on) => {
  const opened = await crowd($, on)
  if (opened === undefined) {
    return
  }
  const { app, look, press } = opened
  await press('peacock-nudge-stack')
  // Its arrow stands out when the pointer is on the row, as the board's does.
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const drawn = JSON.stringify(await band.drawn())
  await band.unmount()
  expect(drawn.match(/"hover":\{[^}]*\}/g)).toEqual(Array(3).fill('"hover":{"dimColor":false,"bold":true}'))
  await press('peacock-nudge-open-1')
  expect(app.calls).toHaveLength(1)
  expect(app.calls[0]).toMatchObject({ session_id: 'local_s-2', target: 'split' })
  // Still there after: opening hides nothing.
  expect((await look()).keys).toContain('peacock-nudge-open-1')
  await press('peacock-nudge-hide-1')
  expect(app.calls).toHaveLength(1)
  expect((await look()).texts).not.toContain('Title s-2')
})

test('psst comes out of the pet after a quiet moment, with a hop that can be seen, stays a few seconds and goes', async ($, on) => {
  const opened = await crowd($, on)
  if (opened === undefined) {
    return
  }
  const { store, look, press } = opened
  const named = (seen: Awaited<ReturnType<typeof look>>) => seen.svgs.map(svg => svg.alt).filter(alt => alt !== '')
  const step = async (ms: number) => {
    clock += ms
    await tick()
  }
  // Just shown: quiet. The pet rests beside the count, and no word yet.
  let seen = await look()
  expect(named(seen)).toEqual(['A small cat'])
  expect(seen.svgs.find(svg => svg.alt === 'A small cat')?.source).not.toContain('class="nb"')
  expect(seen.texts).toContain('3 sessions need you')
  // Two seconds on the pet hops and the word comes out of it: the bubble is right after the pet, before the count.
  await step(2_100)
  seen = await look()
  expect(named(seen)).toEqual(['A small cat', 'psst!'])
  expect(seen.texts).toContain('3 sessions need you')
  const cat = seen.svgs.find(svg => svg.alt === 'A small cat')
  const word = seen.svgs.find(svg => svg.alt === 'psst!')
  // The movement starts as it is drawn, never after a wait inside the drawing: a redraw of the band would start such
  // a wait over, and the word would never come.
  expect(cat?.source).toMatch(/\.nb\{[^}]*animation:nb 0\.66s ease-in-out 3\}/)
  expect(word?.source).toMatch(/\.pp\{[^}]*animation:pp 1\.4s ease-out 0\.2s 1 backwards\}/)
  // A jump into all the room above the pet's head, since the line must not grow: about six points for a cat, three times,
  // with a crouch, a stretch and a tip of the head, so it reads as a jump. A plain hop of that size wasn't seen.
  expect(cat?.source).toContain('48%{transform:translateY(-29px) scale(1,1) rotate(3deg)}')
  // The pet faces the words, so the word comes from its head, and stands with its feet on the words' baseline, 21 points down its place.
  expect(cat?.source).toContain('scale(-1 1)')
  expect(cat?.source).toContain('y="30"')
  // Its place is as tall while it calls as at rest, so the line never changes height.
  expect(cat?.height).toBe(26)
  expect(seen.svgs.filter(svg => svg.alt?.startsWith('A small')).every(svg => svg.height === 26)).toBe(true)
  // The word is at the size of the words beside it, with its tail toward the pet.
  expect(word?.height).toBe(20)
  expect(word?.source).toContain('viewBox="0 0 46 20"')
  expect(word?.source).toContain('font-size="12.5"')
  expect(word?.source).toContain('M0 12l6-3.5v7z')
  // Someone who asked for less motion sees the word with no movement, and the pet doesn't hop.
  expect(word?.source).toContain('@media (prefers-reduced-motion: reduce){.pp{animation:none}}')
  expect(cat?.source).toContain('@media (prefers-reduced-motion: reduce){.nb{animation:none}}')
  // While it calls, the drawing is the same at every look, so the movement isn't started over by a redraw.
  await step(2_000)
  expect((await look()).svgs.find(svg => svg.alt === 'psst!')?.source).toBe(word?.source)
  // Then the word is gone, and the pet stays, at rest, closed and opened.
  await step(3_000)
  seen = await look()
  expect(named(seen)).toEqual(['A small cat'])
  expect(seen.svgs.find(svg => svg.alt === 'A small cat')?.source).not.toContain('class="nb"')
  await press('peacock-nudge-stack')
  expect(named(await look()).filter(alt => alt !== '')).toEqual(['A small cat'])
  await press('peacock-nudge-stack')
  // A session that starts to wait later calls again, though the line was already there.
  store.set('session:s-9', { ...asking, id: 's-9', name: 'late', root: '/late', since: 1_005_000, doing: { text: 'Asks to edit b.ts' } })
  await tick()
  expect(named(await look())).toEqual(['A small cat'])
  await step(2_100)
  // The word is out at every width, with the pet's hop. The count is said in full where both fit, short where that fits,
  // and gives its place up in the narrowest. At rest the count is always there.
  for (let columns = 28; columns <= 60; columns++) {
    seen = await look('desktop', columns)
    expect(named(seen)).toEqual(['A small cat', 'psst!'])
    // The word and the hop are inside the line's button, and still drawn.
    expect(seen.stack.slice(0, 2)).toEqual(['A small cat', 'psst!'])
    expect(seen.svgs.find(svg => svg.alt === 'A small cat')?.source).toContain('class="nb"')
    const said = seen.texts.find(text => text.includes('need you'))
    expect(said).toBe(columns >= 40 ? '4 sessions need you' : columns >= 32 ? '4 need you' : undefined)
  }
  // The terminal has no pictures: the word is text there.
  expect((await look('terminal')).texts).toContain('psst!')
  await step(5_000)
  for (let columns = 28; columns <= 60; columns++) {
    seen = await look('desktop', columns)
    expect(named(seen)).toEqual(['A small cat'])
    expect(seen.texts.find(text => text.includes('need you'))).toBe(columns >= 33 ? '4 sessions need you' : '4 need you')
  }
  // A nudge that is alone says it between its pet and its title.
  await press('peacock-nudge-hide-all')
  store.set('session:s-2', { ...asking, since: 1_020_000, doing: { text: 'Asks: Again?', question: { ...simulator, id: 'toolu_12' } } })
  await tick()
  await look()
  await step(2_100)
  seen = await look()
  expect(seen.keys).toEqual(['peacock-nudge-open-0', 'peacock-nudge-hide-0'])
  expect(named(seen)).toEqual(['A small cat', 'psst!'])
  await step(5_000)
  expect(named(await look())).toEqual(['A small cat'])
  // With pets off there is no animal, and so no word: the line stays quiet.
  await $.command.run(typed('hide pet'))
  store.set('session:s-2', { ...asking, since: 1_030_000, doing: { text: 'Asks: Once more?', question: { ...simulator, id: 'toolu_13' } } })
  await tick()
  await look()
  await step(2_100)
  expect(named(await look())).toEqual([])
  expect((await look('terminal')).texts).not.toContain('psst!')
  await step(5_000)
  expect(named(await look())).toEqual([])
})

test('the pet on a nudge is this project\'s own, in its color, and with no pet here there is no animal and no psst', async ($, on) => {
  const opened = await crowd($, on)
  if (opened === undefined) {
    return
  }
  const { store, look } = opened
  const pets = async () => (await look()).svgs.filter(svg => svg.alt.startsWith('A small') || svg.alt === 'psst!')
  // A waiting session's pet is never the one shown: your own pet tells you that others need you.
  store.set('look:/shop', { color: '#d9822b', pet: 'dog' })
  store.set('look:/api', { pet: 'penguin' })
  await tick()
  await look()
  clock += 2_100
  await tick()
  let seen = await pets()
  expect(seen.map(svg => svg.alt)).toEqual(['A small cat', 'psst!'])
  // This project has no color: the pet is in the color a pet has without one.
  expect(seen[0]?.source).toContain(PLAIN_PET)
  // With a color here, the pet and its word take it, whatever the waiting sessions' colors are.
  await $.command.run(typed('#2f6fd0'))
  await tick()
  seen = await pets()
  expect(seen.map(svg => svg.alt)).toEqual(['A small cat', 'psst!'])
  expect(seen.every(svg => !svg.source.includes('#d9822b'))).toBe(true)
  expect(seen[1]?.source).not.toContain('#8f8f8a')
  // No pet set here: no animal and no word, though waiting sessions have pets. The line is still there.
  store.set('look:/work/notes-web', { color: '#2f6fd0' })
  store.set('session:s-3', { ...asking, id: 's-3', name: 'shop', root: '/shop', since: 1_040_000, doing: { text: 'Asks to run a command: npm test' } })
  await tick()
  await look()
  clock += 2_100
  await tick()
  expect(await pets()).toEqual([])
  const quiet = await look()
  expect(quiet.texts).toContain('3 sessions need you')
  expect(quiet.stack).toEqual(['3 sessions need you'])
  expect((await look('terminal')).texts).not.toContain('psst!')
})

test('with a nudge there are two pets at every width: the small one on the nudge, and one in its own place', async ($, on) => {
  const opened = await crowd($, on)
  if (opened === undefined) {
    return
  }
  const { look } = opened
  await $.command.run(typed('#2f6fd0'))
  const scene = (painted.at(-1) as { backdrop: { scene: string; glass: unknown } }).backdrop
  const large = async (): Promise<number> => {
    const ui = await $.ui.mount({ plugin: 'peacock', component: 'Backdrop', surface: 'desktop', props: { ...scene, plugin: 'peacock' } } as never)
    const drawn = String((await ui.find({ type: 'Svg' }))?.props.source)
    await ui.unmount()

    return drawn.includes('class="eyes"') ? 1 : 0
  }
  // The chat's width and the room beside the message box, in columns, from a narrow window to a full one, and whether
  // a side panel is docked.
  for (const [floatColumns, maxColumns, hasPanel] of [[60, 0, false], [103, 2, false], [121, 10, false], [124, 11, true], [128, 13, true], [130, 14, true], [153, 26, true], [160, 29, false], [192, 47, false]] as const) {
    const beside = await $.ui.mount({ plugin: 'peacock', component: 'BesidePrompt', surface: 'desktop', props: { maxColumns, floatRows: 14, floatColumns, isWorking: false, view: {} } } as never)
    const panel = hasPanel ? await $.ui.mount({ ...PANE, surface: 'desktop' }) : undefined
    const cats = (await look()).svgs.filter(svg => svg.alt === 'A small cat')
    const onNudge = cats.filter(svg => svg.source.includes('scale(-1 1)')).length
    const inBand = cats.length - onNudge
    // One on the nudge, always. And exactly one in the pet's own place: large beside the message box, or small in the band.
    expect([floatColumns, onNudge]).toEqual([floatColumns, 1])
    expect([floatColumns, inBand + (await large())]).toEqual([floatColumns, 1])
    // With room for the cat, which needs 120 points, it is the large one.
    expect([floatColumns, await large()]).toEqual([floatColumns, Math.round(maxColumns * 7.86) + 16 >= 120 ? 1 : 0])
    await panel?.unmount()
    await beside.unmount()
  }
})

test('a session that starts later calls out for the same waits again, at any width', async ($, on) => {
  const opened = await crowd($, on)
  if (opened === undefined) {
    return
  }
  const { look } = opened
  const named = async (columns: number) => (await look('desktop', columns)).svgs.map(svg => svg.alt).filter(alt => alt !== '')
  await look()
  clock += 2_100
  await tick()
  expect(await named(120)).toEqual(['A small cat', 'psst!'])
  clock += 8_000
  await tick()
  expect(await named(120)).toEqual(['A small cat'])
  // A new session, as when the person closes one and opens another in the same folder: the same questions wait, and it
  // has not called for them yet.
  await $.session.start({ ...start, session_id: 's-new' } as never)
  await $.prompt.submit({ text: 'hello' } as never)
  await tick()
  for (const columns of [120, 38, 30]) {
    expect(await named(columns)).toEqual(['A small cat'])
  }
  clock += 2_100
  await tick()
  for (const columns of [120, 38, 30]) {
    expect(await named(columns)).toEqual(['A small cat', 'psst!'])
  }
})

for (const icons of ['show', 'hide']) test(`after ${icons} icon the board has the marks of Claude's own threads, only the working one turns, and Needs you folds like the rest`, async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  store.set('session:s-2', { ...asking, doing: { text: 'Asks: Which?', question: simulator } })
  store.set('session:s-3', { ...asking, id: 's-3', name: 'busy-one', root: '/busy', status: 'busy', doing: { text: 'Running a command' } })
  await $.prompt.submit({ text: 'hello' } as never)
  await $.command.run(typed(`${icons} icon`))
  await $.command.run(typed('board'))
  await tick()
  const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const marks = async () => (await board.findAll({ type: 'Svg' })).filter(node => String(node.props.source).includes('<circle')).map(node => String(node.props.source))
  const drawn = await marks()
  expect(drawn[0]).toContain('#cc8500')
  const turning = drawn.filter(source => source.includes('animation:'))
  expect(turning).toHaveLength(1)
  // Its rules name nothing but its own part, and it stands still for someone who asked for less motion.
  expect(turning[0]?.match(/\.[a-z][\w-]*(?=\{)/g)).toEqual(['.peacock-turn', '.peacock-turn'])
  expect(turning[0]).toContain('prefers-reduced-motion:reduce')
  // Working has an open ring, so no two of the three look alike.
  expect(new Set(drawn).size).toBe(3)
  // Folded, the title still says how many need the person, and its sessions are out of the way.
  await board.press({ key: 'board-group-Needs you' })
  expect((await seen(board)).map(node => node.text)).toContain('Needs you · 1 ›')
  expect((await marks()).some(source => source.includes('#cc8500'))).toBe(false)
  await board.press({ key: 'board-group-Needs you' })
  expect(await marks()).toEqual(drawn)
  await board.unmount()
})

test('with icons hidden a nudge still has a mark for the pointer line to start from, and the titles line up', async ($, on) => {
  const opened = await crowd($, on)
  if (opened === undefined) {
    return
  }
  const { look, press } = opened
  // Each project's name takes its color, as on the board, with icons shown or hidden.
  const colored = async () => {
    const names = await $.ui.mount({ ...BAND, surface: 'desktop' })
    const found = (await seen(names)).filter(node => node.text.startsWith('\u00a0·\u00a0')).map(node => [node.text.slice(3), node.props.color, node.props.dimColor === true])
    await names.unmount()

    return found
  }
  await press('peacock-nudge-stack')
  const withIcons = await colored()
  expect(withIcons.map(([name, color, isDim]) => [name, typeof color, isDim])).toEqual([['shop', 'string', false], ['web', 'string', false], ['api', 'string', false]])
  await $.command.run(typed('hide icon'))
  await tick()
  const shown = await look()
  expect(await colored()).toEqual(withIcons)
  // No project's icon, and the board's marks in their place: one that needs you, and one that is only finished.
  expect(shown.texts.filter(text => ['◆', '○', '🧪'].includes(text))).toEqual([])
  expect(shown.svgs.filter(svg => svg.source.includes('#cc8500'))).toHaveLength(3)
  expect(shown.rooms).toBe(3)
  expect(shown.svgs.filter(svg => svg.source.includes('q0 6 6 6'))).toHaveLength(3)
  expect(shown.keys).toEqual(['peacock-nudge-stack', 'peacock-nudge-hide-all', 'peacock-nudge-open-0', 'peacock-nudge-hide-0', 'peacock-nudge-open-1', 'peacock-nudge-hide-1', 'peacock-nudge-open-2', 'peacock-nudge-hide-2'])
  expect(shown.wraps).toBe(0)
  const terminal = await look('terminal')
  expect(terminal.texts.filter(text => text === '◐')).toEqual(['◐', '◐', '◐'])
  expect(terminal.texts.filter(text => text === '╰─')).toHaveLength(3)
})

// A computer where no copy of Peacock for Claude has saved anything. `folder` is what listing the folder of saved files
// gives: the files in it, or the error for one that can't be listed.
const fresh = (on: TestOn, folder: string[] | string = 'ENOENT', env: Record<string, string> = {}) => {
  on('env.get', (_, e) => ({ value: ({ HOME: '/home/ada', ...env } as Record<string, string>)[(e as { name: string }).name] }))
  on('fs.list', () => {
    if (typeof folder === 'string') {
      return { deny: folder } as never
    }

    return { value: folder.map(name => ({ name, kind: 'file', size: 2, mtimeMs: 1, isLink: false })) } as never
  })
}
// An install from before automatic colors were on by default: it has the line about picking a color, and no choice about them.
const hasOnlyStart = (store: Map<string, unknown>, isHinting = true) => void store.set('start', isHinting)
const HINT = /This project got its color automatically/
const hinted = async ($: TestEngine, surface: 'desktop' | 'terminal' = 'desktop', props: Partial<(typeof BAND)['props']> | object = {}): Promise<boolean> => {
  const ui = await $.ui.mount({ ...BAND, props: { ...BAND.props, ...props }, surface } as never)
  const isThere = (await ui.find({ type: 'Text', text: HINT })) !== undefined
  await ui.unmount()

  return isThere
}

test('an install that has only the start mark gets automatic colors, with the line on how to pick one', async ($, on) => {
  const store = engine(on)
  const { color } = autoLook('/work/notes-web')

  for (const isHinting of [true, false]) {
    store.clear()
    hasOnlyStart(store, isHinting)
    // A project it cleared then has an automatic color too.
    store.set('look:/work/notes-web', { isCleared: true })
    await $.session.start(start)
    expect(await hinted($)).toBe(isHinting)
    const status = (await $.command.run(typed('status'))).text
    expect(status).toContain(color)
    expect(status).toContain('Automatic colors: on for every project')
  }
  // The choice still wins, on or off.
  await $.command.run(typed('auto off'))
  expect(painted.at(-1)).toBeNull()
  expect((await $.command.run(typed('status'))).text).toContain('none set for this project')
  await $.session.start(start)
  expect(painted.at(-1)).toBeNull()
})

test('the line on how to pick a color is not over a survey or a collapsed band, and is gone for good once one is picked', async ($, on) => {
  engine(on)
  fresh(on)
  await $.session.start(start)
  expect(await hinted($)).toBe(true)
  expect(await hinted($, 'terminal')).toBe(true)
  expect(await hinted($, 'desktop', { hasSurvey: true })).toBe(false)
  expect(await hinted($, 'desktop', { isCollapsed: true })).toBe(false)

  await $.command.run(typed('orange'))
  expect(await hinted($)).toBe(false)
  movedFrom = '/work/api'
  await $.session.start(start)
  expect(await hinted($)).toBe(false)
})

test('a new install starts with border on, saved as a choice is, and hiding it lasts', async ($, on) => {
  const store = engine(on)
  fresh(on)
  await $.session.start(start)
  expect(store.get('places')).toEqual(['accent', 'band', 'icon', 'border', 'no-nudges'])
  const { color } = autoLook('/work/notes-web')
  expect(await lines($)).toEqual({ band: color, messages: color })
  expect((await $.command.run(typed('status'))).text).toMatch(/Places on: accent, band, icon, border\n/)
  // It is where a reset goes, so there is nothing to ask about.
  asks.length = 0
  expect((await $.command.run(typed('reset'))).text).toMatch(/nothing to reset/)
  expect(asks).toEqual([])
  // Turning the board's activity off and on doesn't bring nudges with it.
  await $.command.run(typed('hide activity'))
  await $.command.run(typed('show activity'))
  expect((await $.command.run(typed('status'))).text).toMatch(/Places off: .*nudges/)

  await $.command.run(typed('hide border'))
  await $.session.start(start)
  expect(await lines($)).toEqual({ band: undefined, messages: undefined })
})

test('someone who never changed the places gets no border from an update, and a reset turns it on and says how to undo it', async ($, on) => {
  const store = engine(on)
  // One from before new installs were marked, and one marked before border was on by default.
  for (const start0 of [undefined, true, false]) {
    store.clear()
    if (start0 !== undefined) store.set('start', start0)
    store.set('look:/work/notes-web', { color: COLORS.green })
    await $.session.start(start)
    expect(store.has('places')).toBe(false)
    expect(await lines($)).toEqual({ band: undefined, messages: undefined })
    // Another choice leaves it off too.
    await $.command.run(typed('show headings'))
    expect(await lines($)).toEqual({ band: undefined, messages: undefined })
    await $.command.run(typed('hide headings'))

    const reply = (await $.command.run(typed('reset'))).text
    expect(asks.at(-1)).toBe('Go back to how Peacock for Claude starts? This turns on border, in every project. Colors, icons and favorites are kept.')
    expect(reply).toContain('To undo this: `/peacock hide border`.')
    expect(await lines($)).toEqual({ band: COLORS.green, messages: COLORS.green })
  }
})

test('in the cloud border starts off, and a reset there leaves it off', async ($, on) => {
  const store = engine(on)
  fresh(on, 'ENOENT', { CLAUDE_CODE_REMOTE: 'true' })
  await $.session.start(start)
  await $.command.run(typed('green'))
  expect(store.has('places')).toBe(false)
  expect(await lines($)).toEqual({ band: undefined, messages: undefined })
  expect((await $.command.run(typed('reset'))).text).toMatch(/nothing to reset/)
  await $.command.run(typed('clear all'))
  expect(store.has('places')).toBe(false)
})

test('a new install gives each project its automatic color, with one line on how to choose another', async ($, on) => {
  const store = engine(on)
  fresh(on)
  await $.session.start(start)
  const run = async (args: string): Promise<string> => (await $.command.run(typed(args))).text ?? ''
  const mine = autoLook('/work/notes-web')

  // It is drawn, and nothing is saved for the project itself.
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await drawsIn(band, mine.color)).toBe(true)
  expect(await band.find({ type: 'Text', text: /^This project got its color automatically\. Type \/peacock pick to choose another\.$/ })).toBeDefined()
  await band.unmount()
  expect(await hinted($, 'terminal')).toBe(true)
  expect(await hinted($, 'desktop', { hasSurvey: true })).toBe(false)
  expect(await hinted($, 'desktop', { isCollapsed: true })).toBe(false)
  expect(store.has('look:/work/notes-web')).toBe(false)
  expect(await run('status')).toMatch(new RegExp(`${mine.color}\\)[^]*Automatic colors: on for every project`))
  expect(await run('status')).not.toMatch(/every project starts with|has no color/)
  expect(await run('')).toContain(`color ${mine.color}, its automatic one. Choose another with /peacock pick.`)
  expect(await run('auto')).toMatch(/^Automatic colors are on/)

  // Another project looks different, and still has the line. A session opened again has the same color.
  movedFrom = '/work/api'
  await $.session.start(start)
  expect(autoLook('/work/api').color).not.toBe(mine.color)
  expect(await run('status')).toContain(autoLook('/work/api').color)
  expect(await hinted($)).toBe(true)
  movedFrom = undefined
  await $.session.start(start)
  expect(await run('status')).toContain(mine.color)

  // A color of their own wins, and the line is gone for good. Clearing it brings the automatic one back.
  await run('surprise')
  expect(await hinted($)).toBe(false)
  expect(await run('')).not.toContain('its automatic one. Choose')
  expect(await run('clear')).toContain(`it has its automatic look again: ${mine.glyph} ${mine.color}`)
  expect(asks.at(-1)).toContain('Its color and icon will be the automatic ones.')
  expect(store.has('look:/work/notes-web')).toBe(false)
  expect(await hinted($)).toBe(false)
  // Nothing of its own is left to clear, so it says where the color comes from.
  expect(await run('clear')).toMatch(/nothing to clear: .* \/peacock auto off leaves a color only where you set one\./)
})

// A computer where looking for saved files takes a while. As in Claude Code, this copy's own file is there once it saves.
const slowDisk = (on: TestOn, store: Map<string, unknown>, others: Record<string, unknown> = {}): { early: string[] } => {
  // What was saved before the first look was over.
  const seen: { early: string[] } = { early: [] }
  let looks = 0
  // The test's types name no timer, so reach the runtime's.
  const wait = (globalThis as unknown as { setTimeout: (fn: () => void, ms: number) => void }).setTimeout
  on('env.get', (_, e) => ({ value: (e as { name: string }).name === 'HOME' ? '/home/ada' : undefined }))
  on('fs.list', async () => {
    await new Promise<void>(resolve => wait(resolve, 100))
    looks += 1

    if (looks === 1) {
      seen.early = [...store.keys()]
    }
    const names = [...(store.size > 0 ? ['peacock_mine.json'] : []), ...Object.keys(others)]

    return (names.length === 0 ? { deny: 'ENOENT' } : { value: names.map(name => ({ name, kind: 'file', size: 2, mtimeMs: 1, isLink: false })) }) as never
  })
  disk = path => {
    const name = path.split('/').at(-1)!

    return name === 'peacock_mine.json' ? JSON.stringify(Object.fromEntries(store)) : name in others ? JSON.stringify(others[name]) : undefined
  }

  return seen
}

test('a status or a command that comes while a new install is starting, or before, does not cost it its automatic colors', async ($, on) => {
  const store = engine(on)
  const seen = slowDisk(on, store)
  // Before the start, during it, and a command too.
  await Promise.all([$.session.state({ status: 'busy' }), $.session.start(start), $.session.state({ status: 'idle' }), $.command.run(typed('show headings'))])
  expect(seen.early).toEqual([])

  expect([store.get('auto'), store.get('start')]).toEqual([true, true])
  // The command's change is kept, on top of the places a new install has.
  expect(store.get('places')).toEqual(['accent', 'band', 'icon', 'border', 'headings', 'no-nudges'])
  expect((await $.command.run(typed('status'))).text).toContain(autoLook('/work/notes-web').color)
  expect(await hinted($)).toBe(true)
  expect([...store.keys()].filter(key => key.startsWith('session:'))).toEqual(['session:s-1'])
})

test('a status during the start does not mark someone who already has saved choices as new', async ($, on) => {
  const store = engine(on)
  store.set('look:/work/api', { color: COLORS.green })
  slowDisk(on, store)
  await Promise.all([$.session.state({ status: 'busy' }), $.session.start(start)])
  expect([store.has('auto'), store.has('start'), store.has('places')]).toEqual([false, false, false])
})

test('a status during the start does not keep a second copy from the automatic colors of the first', async ($, on) => {
  const store = engine(on)
  slowDisk(on, store, { 'peacock_other.json': { start: true } })
  await Promise.all([$.session.start(start), $.session.state({ status: 'busy' })])
  expect(store.get('start')).toBe(true)
  expect((await $.command.run(typed('status'))).text).toContain('Automatic colors: on')
})

test('a session that ends before it has started leaves no line on the board', async ($, on) => {
  const store = engine(on)
  slowDisk(on, store)
  await Promise.all([$.session.state({ status: 'waiting', waitingFor: 'input needed' }), $.session.end({ reason: 'other' } as never)])
  expect([...store.keys()].filter(key => key.startsWith('session:'))).toEqual([])
})

test('a disk that never answers holds up a status and a command for a while, not forever', async ($, on) => {
  engine(on)
  on('env.get', (_, e) => ({ value: (e as { name: string }).name === 'HOME' ? '/home/ada' : undefined }))
  on('fs.list', () => new Promise(() => {}))
  const waits: number[] = []
  on('clock.after', (_, e) => {
    waits.push((e as unknown as { ms: number }).ms)

    return { value: undefined } as never
  })
  await $.session.state({ status: 'busy' })
  expect(waits).toContain(5_000)
  expect((await $.command.run(typed('teal'))).text).toContain('notes-web is now teal')
})

test('on a new install the X, auto off, pause and hiding every place each put the line away, and auto off the color too', async ($, on) => {
  const store = engine(on)
  fresh(on)
  await $.session.start(start)

  for (const [away, back] of [['pause', 'resume'], [HIDE_EVERY, 'show accent band icon border']] as const) {
    await $.command.run(typed(away))
    expect(painted.at(-1)).toBeNull()
    expect(await hinted($)).toBe(false)
    await $.command.run(typed(back))
    expect(await hinted($)).toBe(true)
  }
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'peacock-start-hide' })
  await ui.unmount()
  expect(await hinted($)).toBe(false)
  expect(painted.at(-1)).not.toBeNull()

  // Off means no color, here or in the next session. An icon alone brings none back.
  store.set('start', true)
  await $.command.run(typed('auto off'))
  await $.session.start(start)
  expect(painted.at(-1)).toBeNull()
  expect(await hinted($)).toBe(false)
  await $.command.run(typed('icon ★'))
  expect((await $.command.run(typed('status'))).text).toContain('none set for this project')
  // On again, the line stays away.
  await $.command.run(typed('auto on'))
  expect(painted.at(-1)).not.toBeNull()
  expect(await hinted($)).toBe(false)
})

test('choosing the color it already has counts as a choice, and so does a favorite', async ($, on) => {
  const store = engine(on)
  fresh(on)
  const { color } = autoLook('/work/notes-web')
  await $.session.start(start)
  await $.command.run(typed('favorite save work'))
  expect(store.get('favorites')).toEqual({ work: color })
  expect(await hinted($)).toBe(true)
  await $.command.run(typed('favorite work'))
  expect(await hinted($)).toBe(false)
  expect(store.get('look:/work/notes-web')).toEqual({ color })
})

test('a line dismissed in another session goes here at the next check-in', async ($, on) => {
  const store = engine(on)
  fresh(on)
  await $.session.start(start)
  painted.length = 0
  store.set('start', false)
  await tick()
  // Drawn again, not only left out the next time something else draws the band.
  expect(painted.length).toBeGreaterThan(0)
  expect(await hinted($)).toBe(false)
})

test('nobody who already uses it gets a color from an update: a saved choice, a file from any copy, or a folder that cannot be read', async ($, on) => {
  const store = engine(on)
  let folder: string[] | string = []
  let env: Record<string, string | undefined> = { HOME: '/home/ada' }
  on('env.get', (_, e) => ({ value: env[(e as { name: string }).name] }))
  on('fs.list', () => {
    if (typeof folder === 'string') {
      return { deny: folder } as never
    }

    return { value: folder.map(name => ({ name, kind: 'file', size: 2, mtimeMs: 1, isLink: false })) } as never
  })
  const isPlain = async (): Promise<boolean> => {
    painted.length = 0
    await $.session.start(start)

    return !store.has('start') && !store.has('auto') && painted.at(-1) === null && !(await hinted($)) && /none set for this project/.test((await $.command.run(typed('status'))).text ?? '')
  }

  // Something saved, if only that other copies were looked at.
  store.set('brought', true)
  expect(await isPlain()).toBe(true)
  // Nothing saved now, but this copy, or another, has a file: it ran here before.
  for (const files of [['peacock_inline-1.json'], 'EACCES']) {
    store.clear()
    folder = files
    disk = () => '{}'
    expect(await isPlain()).toBe(true)
    expect(store.has('places')).toBe(false)
  }
  // No home folder to look in.
  store.clear()
  folder = []
  env = {}
  expect(await isPlain()).toBe(true)
  // A cloud session has a computer of its own, new each time.
  store.clear()
  env = { HOME: '/home/ada', CLAUDE_CODE_REMOTE: 'true' }
  expect(await isPlain()).toBe(true)
  // And other plugins' files don't count.
  store.clear()
  folder = ['other_inline-1.json']
  env = { HOME: '/home/ada' }
  expect(await isPlain()).toBe(false)
  expect([store.get('start'), store.get('auto')]).toEqual([true, true])
})

test('auto, pause and hiding every place each win over the automatic color of a new install', async ($, on) => {
  engine(on)
  fresh(on)
  await $.session.start(start)

  await $.command.run(typed('pause'))
  expect(painted.at(-1)).toBeNull()
  expect(await hinted($)).toBe(false)
  await $.command.run(typed('resume'))
  expect(await hinted($)).toBe(true)

  await $.command.run(typed(HIDE_EVERY))
  expect(painted.at(-1)).toBeNull()
  expect(await hinted($)).toBe(false)
  await $.command.run(typed('show accent band icon'))
  expect(await hinted($)).toBe(true)

  // Off means only the projects they set, as its reply says.
  await $.command.run(typed('auto off'))
  expect(painted.at(-1)).toBeNull()
})

test('clear all starts over as a new install does, for anyone, and paused or not', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  const run = async (args: string): Promise<string> => (await $.command.run(typed(args))).text ?? ''

  // Someone from before projects started with a color, with nearly everything on, automatic colors, and paused.
  for (const args of ['green', SHOW_EVERY, 'backdrop firefly bold', 'pet cat', 'auto on', 'pause']) {
    await run(args)
  }
  store.set('look:/work/cleared', { pet: 'dog' })
  const kept = [...store.keys()]
  const reply = await run('clear all')
  expect(asks.at(-1)).toContain('Every project will have an automatic color, as on a new install. It cannot be undone.')
  expect(reply).toContain('Every project has an automatic color, as on a new install.')
  const { color } = autoLook('/work/notes-web')
  expect(reply).toContain(color)
  expect(reply).toContain('Automatic colors: on for every project')
  expect(reply).toMatch(/Places on: accent, band, icon, border\n/)
  expect(reply).not.toMatch(/⚠️|paused|Backdrop:|Pet:/)
  expect(kept.filter(key => key.startsWith('look:') && store.has(key))).toEqual([])
  expect(painted.at(-1)).not.toBeNull()
  expect(await hinted($)).toBe(true)

  // It holds at the next start, and one color ends the line but not the automatic colors elsewhere.
  await $.session.start(start)
  expect(await run('status')).toContain(color)
  await run('teal')
  expect(await hinted($)).toBe(false)
  expect([store.get('start'), store.get('auto')]).toEqual([false, true])
  // And again, from there, and for an install that has only the start mark.
  await run('clear all')
  expect(await hinted($)).toBe(true)
  store.clear()
  hasOnlyStart(store, false)
  await run('clear all')
  expect(await run('status')).toContain(color)
  expect(await hinted($)).toBe(true)
})

test('clear all in the cloud leaves projects without a color, as they start there', async ($, on) => {
  const store = engine(on)
  fresh(on, 'ENOENT', { CLAUDE_CODE_REMOTE: 'true' })
  await $.session.start(start)
  await $.command.run(typed('green'))
  const reply = (await $.command.run(typed('clear all'))).text ?? ''
  expect(asks.at(-1)).toContain('No project will have a color.')
  expect(reply).toContain('none set for this project')
  expect(reply).not.toMatch(/blue|automatic|paused/i)
  expect([store.has('start'), store.has('auto')]).toEqual([false, false])
  expect(painted.at(-1)).toBeNull()
})

test('a second copy takes the start mark of the first, and one already in use does not', async ($, on) => {
  const store = engine(on)
  copies(on, { 'peacock_github-2.json': { mtimeMs: 2, text: JSON.stringify({ start: false, places: ['accent', 'band', 'icon', 'border', 'no-nudges'] }) } })
  const { color } = autoLook('/work/notes-web')
  await $.session.start(start)
  expect(store.get('start')).toBe(false)
  expect(await hinted($)).toBe(false)
  expect(await lines($)).toEqual({ band: color, messages: color })

  store.clear()
  store.set('places', ['accent', 'band'])
  await $.session.start(start)
  expect(store.get('places')).toEqual(['accent', 'band'])
  expect(store.has('start')).toBe(false)
  expect(painted.at(-1)).toBeNull()
})

test('a second copy keeps the automatic colors of a new install', async ($, on) => {
  const store = engine(on)
  copies(on, { 'peacock_github-2.json': { mtimeMs: 2, text: JSON.stringify({ start: true, auto: true, places: ['accent', 'band', 'icon', 'border', 'no-nudges'] }) } })
  await $.session.start(start)
  expect(store.get('auto')).toBe(true)
  const { color } = autoLook('/work/notes-web')
  expect(await lines($)).toEqual({ band: color, messages: color })
  expect(await hinted($)).toBe(true)
})

test('a damaged start mark means no automatic color', async ($, on) => {
  const store = engine(on)
  store.set('start', 'yes')
  await $.session.start(start)
  expect(painted.at(-1)).toBeNull()
  expect(await hinted($)).toBe(false)
})

test('a model is named as people say it', () => {
  for (const [id, name] of [
    ['claude-opus-5-6', 'Opus 5.6'],
    ['claude-fable-5-2[1m]', 'Fable 5.2'],
    ['claude-haiku-4-5-20251001', 'Haiku 4.5'],
    ['claude-opus-4-20250514', 'Opus 4'],
    ['us.anthropic.claude-sonnet-5-6-v1:0', 'Sonnet 5.6'],
    ['claude-sonnet-4-5@20250929', 'Sonnet 4.5'],
    ['claude-3-5-sonnet-20241022', 'Sonnet 3.5'],
    ['Opus 5.6', 'Opus 5.6'],
    ['my-gateway/other-model', 'my-gateway/other-model'],
    ['', ''],
  ] as const) {
    expect(modelName(id)).toBe(name)
  }
})

// A board with its own session and a few more, each with a title and a model.
const figured = async ($: TestEngine, on: TestOn) => {
  const store = engine(on)
  const own = { model: 'claude-opus-5-6', isBroken: false }
  on('session.model', () => {
    if (own.isBroken) {
      throw new Error('no model')
    }

    return { value: own.model } as never
  })
  const files: Record<string, string> = {}
  const add = (id: string, name: string, title: string | undefined, more: object) => {
    files[`${id.slice(2)}.json`] = JSON.stringify({ sessionId: id, startedAt: 1_000, cwd: `/work/${name}`, kind: 'interactive', entrypoint: 'cli', status: 'idle', statusUpdatedAt: 880_000, ...(title !== undefined && { name: title, nameSource: 'user' }) })
    if (id !== 's-1') {
      store.set(`session:${id}`, { id, name, root: `/work/${name}`, color: '#c9661a', glyph: '▲', status: 'idle', since: 880_000, at: clock, canTell: true, ...more })
    }
  }
  add('s-1', 'notes-web', 'Sort notes', {})
  on('env.get', (_, e) => ({ value: (e as { name: string }).name === 'HOME' ? '/home/ada' : undefined }))
  on('fs.list', () => ({ value: Object.keys(files).map(name => ({ name, kind: 'file', size: 1, mtimeMs: 1, isLink: false })) }) as never)
  disk = path => files[path.slice('/home/ada/.claude/sessions/'.length)]
  const draw = async (bodyColumns = 60, surface: 'desktop' | 'terminal' = 'desktop', press?: string) => {
    const pane = { ...PANE, surface, props: { ...PANE.props, bodyColumns } }
    const board = await $.ui.mount(pane)
    if (press !== undefined) {
      await board.press({ key: press })
    }
    const texts = (await seen(board)).map(node => node.text)
    const hooks = (await board.findAll({ type: 'Svg' })).filter(node => node.props.width === 18 && !isMark(node)).map(node => node.props.height)
    await board.unmount()
    // The words of one row, from its title on.
    const row = (title: string, count: number) => texts.slice(texts.indexOf(title), texts.indexOf(title) + count)

    return { texts, hooks, row }
  }
  const saved = (id = 's-1') => store.get(`session:${id}`) as { model?: unknown; doing?: unknown }
  const start = () => $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })

  return { store, own, add, draw, saved, start }
}

test('the model always shows, and another one shows at the next check-in', async ($, on) => {
  const { own, add, draw, saved, start } = await figured($, on)
  add('s-2', 'shop', 'Add refunds', { model: 'Sonnet 5.6' })
  await start()
  expect(saved()).toMatchObject({ model: 'Opus 5.6' })
  for (const surface of ['desktop', 'terminal'] as const) {
    const { texts, row } = await draw(60, surface)
    expect(row('Add refunds', 4)).toEqual(['Add refunds', '2m', 'shop', '\u00a0· Sonnet 5.6'])
    expect(row('notes-web', 3)).toEqual(['notes-web', '\u00a0(this session)', '\u00a0· Opus 5.6'])
    // No verdict on it.
    expect(texts.join()).not.toMatch(/expensive|cheap|limit/i)
  }
  // /model picks another.
  own.model = 'claude-sonnet-5-6'
  await tick()
  expect(saved()).toMatchObject({ model: 'Sonnet 5.6' })
})

test('a missing, damaged or odd model never breaks the board', async ($, on) => {
  const { own, add, draw, start, store } = await figured($, on)
  store.set('details', false)
  own.isBroken = true
  add('s-2', 'zero', 'Title Zero', { status: 'busy', model: 'Opus 5.6' })
  add('s-3', 'odd', 'Title Odd', { status: 'busy', model: { a: 1 } })
  add('s-4', 'minus', 'Title Minus', { status: 'busy', model: ' \n ' })
  add('s-5', 'long', 'Title Long', { status: 'busy', model: `x\u001b[31m${'y'.repeat(5_000)}` })
  add('s-6', 'older', 'Title Older', { status: 'busy', canTell: undefined })
  add('s-7', 'bare', undefined, { status: 'busy', model: 'Haiku 5.5' })
  await start()
  const { texts, row } = await draw(200)
  expect(row('Title Zero', 4)).toEqual(['Title Zero', '2m', 'zero', '\u00a0· Opus 5.6'])
  // One that didn't say, or whose words are damaged, has what brings it. One whose model Claude Code doesn't tell has nothing.
  expect(row('odd', 2)).toEqual(['odd', '\u00a0· update Peacock'])
  expect(texts[texts.indexOf('minus') + 1]).toMatch(/^Title |^bare$/)
  expect(row('older', 2)).toEqual(['older', '\u00a0· update Peacock'])
  expect(texts.every(text => text.length <= 210 && !text.includes('\u001b'))).toBe(true)
  // A row with only its project's name has it below.
  expect(row('bare', 3)).toEqual(['bare', '2m', 'Haiku 5.5'])
  // This session's own row never asks for a reload.
  expect(texts.filter(text => text.endsWith('update Peacock'))).toHaveLength(2)
  // The same with activity on the board, and in a narrow one, where it has a line of its own.
  store.set('details', true)
  await tick()
  for (const columns of [200, 16]) expect((await draw(columns)).texts.filter(text => /update Peacock$/.test(text))).toHaveLength(2)
  expect(texts).toContain('\u00a0(this session)')
})

test('a session on an older version says "update Peacock", whole in every panel', async ($, on) => {
  const { add, draw, start } = await figured($, on)
  add('s-2', 'trust-boundary', 'Add refunds', { model: undefined })
  add('s-3', 'a-very-long-project-name', 'Fix links', { model: undefined, canTell: undefined })
  add('s-4', 'bare', undefined, { model: undefined })
  await start()
  // With its name cut to 6 letters, "trust- · update Peacock" is 23. The mark and the edges take 6. Below that it has its own line.
  for (const [columns, isBeside] of [[60, true], [45, true], [29, true], [28, false], [20, false]] as const) {
    for (const surface of ['desktop', 'terminal'] as const) {
      const { texts } = await draw(columns, surface)
      const after = (name: string, by = 1) => texts[texts.indexOf(name) + by]
      const label = isBeside ? '\u00a0· update Peacock' : 'update Peacock'
      expect([columns, after('trust-boundary'), after('a-very-long-project-name'), after('bare', 2)]).toEqual([columns, label, label, 'update Peacock'])
      // How to update is said once.
      expect(texts.filter(text => /reload-plugins/.test(text))).toEqual(['Update Peacock: type /reload-plugins in that session. If it still says so, follow Update in the README, then reload again.'])
    }
  }
})

test('why a row has no model is said below the board only while such a row is in view', async ($, on) => {
  const { add, draw, start } = await figured($, on)
  for (let at = 2; at <= 7; at += 1) {
    add(`s-${at}`, `new-${at}`, `Title ${at}`, { model: 'Opus 5.6', since: 900_000 + at })
  }
  // The oldest, so "Show more" holds it back.
  add('s-8', 'older', 'Title Older', { model: undefined, since: 100_000 })
  await start()
  const isSaid = async (press?: string) => {
    const { texts } = await draw(60, 'desktop', press)

    return [texts.includes('Title Older'), texts.some(text => text.startsWith('Update Peacock: '))]
  }
  expect(await isSaid()).toEqual([false, false])
  expect(await isSaid('board-more')).toEqual([true, true])
  // A folded group holds its rows back too.
  expect(await isSaid('board-group-Idle')).toEqual([false, false])
  expect(await isSaid('board-group-Idle')).toEqual([true, true])
  expect(await isSaid('board-more')).toEqual([false, false])
  // One that works is in a group of its own.
  add('s-8', 'older', 'Title Older', { model: undefined, status: 'busy' })
  await tick()
  expect(await isSaid()).toEqual([true, true])
  expect(await isSaid('board-group-Working')).toEqual([false, false])
})

test('every row names its model, idle or not, however narrow the board', async ($, on) => {
  const { add, draw, start, store } = await figured($, on)
  add('s-2', 'shop', 'Add refunds', { model: 'Sonnet 5.6' })
  add('s-3', 'docs', undefined, { model: 'Haiku 5.5' })
  add('s-4', 'a-very-long-project-name', 'Fix links', { status: 'busy', model: 'Opus 5.6' })
  await start()
  for (const isDetailed of [true, false]) {
    store.set('details', isDetailed)
    await tick()
    for (const surface of ['desktop', 'terminal'] as const) {
      for (const columns of [200, 60, 45, 34, 28, 24, 20, 16, 0]) {
        const { texts } = await draw(columns, surface)
        const models = texts.map(text => text.replace(/^\u00a0· /, '')).filter(text => /^(Opus|Sonnet|Haiku) /.test(text)).sort()
        expect([surface, columns, ...models]).toEqual([surface, columns, 'Haiku 5.5', 'Opus 5.6', 'Opus 5.6', 'Sonnet 5.6'])
        // "(this session)" is never cut.
        expect(texts).toContain('\u00a0(this session)')
      }
    }
  }
  // Beside the project's name while there is room, and on a line of its own where there isn't.
  expect((await draw(60)).texts).toContain('\u00a0· Opus 5.6')
  expect((await draw(16)).row('notes-web', 3)).toEqual(['notes-web', '\u00a0(this session)', 'Opus 5.6'])
})

test('the arrow on a row\'s first line takes no room from the model on its second', async ($, on) => {
  const opened = await openable($, on)
  if (opened === undefined) {
    return
  }
  const { store } = opened
  store.set('session:s-2', { ...(store.get('session:s-2') as object), model: 'Opus 5.6' })
  await tick()
  // With its name cut to 6 letters, "paymen · Opus 5.6" is 17. The mark and the edges take 6 cells.
  for (const [bodyColumns, isBeside] of [[23, true], [22, false]] as const) {
    const board = await $.ui.mount({ ...PANE, props: { ...PANE.props, bodyColumns }, surface: 'desktop' })
    const texts = (await seen(board)).map(node => node.text)
    await board.unmount()
    expect(texts).toContain('→')
    expect(texts.includes('\u00a0· Opus 5.6'), `${bodyColumns} wide`).toBe(isBeside)
    expect(texts.includes('Opus 5.6'), `${bodyColumns} wide`).toBe(!isBeside)
  }
})

test('every row with a second line has the thin line, and what a session needs is said only with details on', async ($, on) => {
  const { add, draw, start, store } = await figured($, on)
  add('s-2', 'shop', 'Add refunds', { status: 'waiting', waitingFor: 'permission prompt', since: 990_000 })
  add('s-3', 'docs', 'Fix links', { status: 'busy', doing: { text: 'Editing guide.md' } })
  add('s-4', 'bare', undefined, { model: '' })
  store.set('details', false)
  await start()
  // Hidden: a line to the project's name on each row that has one. The row with only a name has nothing to point at.
  let { texts, hooks } = await draw()
  expect(hooks).toEqual([600, 20, 600, 20, 600, 20])
  expect(texts.join()).not.toMatch(/Needs your|Editing|Checking/)
  expect(texts).toContain('Needs you · 1 ⌄')
  expect((await draw(60, 'terminal')).texts.filter(text => text === '╰─')).toHaveLength(3)

  // On: the same line on each, now down to what it needs or does.
  store.set('details', true)
  await tick()
  ;({ texts, hooks } = await draw())
  expect(texts).toContain('Needs your permission')
  expect(texts).toContain('Editing guide.md')
  expect(hooks).toEqual([600, 20, 600, 20, 600, 20])
})

test('the thin line ends at the last line of its row, however the words wrap', async ($, on) => {
  const { add, start, store } = await figured($, on)
  add('s-2', 'shop', 'Add refunds', { status: 'waiting', doing: { text: 'Asks: Which database should the app use for orders, and should the old one stay for a week or two?' } })
  await start()
  await tick()
  for (const surface of ['desktop', 'terminal'] as const) {
    for (const bodyColumns of [60, 20]) {
      const board = await $.ui.mount({ ...PANE, surface, props: { ...PANE.props, bodyColumns } })
      const boxes = await board.findAll({ type: 'Box' })
      const terminal = surface === 'terminal'
      // Only the app knows where words wrap, so the stem has no height of its own and grows into what the row leaves. Every
      // Box around it has to grow or stretch too, or the corner stays right below the icon.
      const stems = boxes.filter(box => box.props.height === 0 && box.props.flexGrow === 1)
      expect(stems.length).toBe(2)
      for (const stem of stems) {
        expect(stem.props).toMatchObject({ flexGrow: 1, flexShrink: 1, overflow: 'hidden' })
        expect(stem.text.split('\n').filter(part => part === '│')).toHaveLength(terminal ? 30 : 0)
      }
      const holders = boxes.filter(box => (box.children as { props?: { height?: unknown; flexGrow?: unknown } }[]).some(child => child?.props?.height === 0 && child.props.flexGrow === 1))
      expect(holders.map(box => [box.props.flexDirection, box.props.flexGrow])).toEqual([['column', 1], ['column', 1]])
      expect(boxes.filter(box => box.props.alignItems === 'stretch')).toHaveLength(2)
      await board.unmount()
    }
  }
})

test('a session in another app still says that it waits while details are off', async ($, on) => {
  const { add, draw, start, store } = await figured($, on)
  add('s-2', 'shop', 'Add refunds', { status: 'waiting', waitingFor: 'permission prompt' })
  const terminal = disk
  store.set('details', false)
  disk = path => (path.endsWith('/2.json') ? terminal(path)?.replace('"cli"', '"claude-vscode"') : terminal(path))
  await start()
  const { texts } = await draw(60, 'desktop', 'board-elsewhere')
  expect(texts).toContain('\u00a0· VS Code · needs your permission')
})

test('after /clear the session is on the board once, under its new id', async ($, on) => {
  const { draw, saved, start, store } = await figured($, on)
  await start()
  // Claude Code gives the session another id and starts nothing again.
  ownId = 's-9'
  await $.session.state({ status: 'idle' })
  expect(store.has('session:s-1')).toBe(false)
  expect(saved('s-9')).toMatchObject({ name: 'notes-web' })
  expect((await draw()).texts).toContain('\u00a0(this session)')
})

// ---- Sessions beyond this computer: Claude Code's own list, the one behind /list-agents. ----

const awayRow = (name: unknown, ref: unknown, type: unknown, status: unknown) => ({ name, ref, type, status })
const listed = (...rows: object[]) => ({ result: { listing: '', sections: [{ kind: 'sessions', source: 'peers', total: rows.length, rows }], notes: [] }, text: '' })

test('Claude Code\'s list gives up only the sessions beyond this computer that are running, whatever its shape', () => {
  // What was seen on a Mac with Claude Code 2.1.358: the sessions of this computer are in it too, and one can be offline.
  const seen = listed(
    awayRow('Trust Boundary', '5e7b5c', 'interactive', 'idle'),
    awayRow('Claude Code features walkthrough', '0d3d51', 'cloud', 'idle'),
    awayRow('Flock', '26c797', 'Remote Control', 'offline'),
    awayRow('copilot v claude', 'ee36fb', 'cloud', 'busy'),
    awayRow('Laptop', 'aa11bb', 'Remote Control', 'idle'),
  )
  expect(awayIn(seen)).toEqual([
    { id: 'ee36fb', name: 'copilot v claude', where: 'Cloud', status: 'busy' },
    { id: '0d3d51', name: 'Claude Code features walkthrough', where: 'Cloud', status: 'idle' },
    { id: 'aa11bb', name: 'Laptop', where: 'Another computer', status: 'idle' },
  ])
  // With no rows of its own, the printed list says the same.
  const printed = [
    'This session is play-e0 [1d0f71] — the name other sessions use to message it.',
    '',
    'Peer sessions (4):',
    '  Trust Boundary [5e7b5c]  ·  interactive  ·  idle  ·  Claude Desktop session  ·  started 1h ago',
    '  Claude Code features walkthrough [0d3d51]  ·  cloud  ·  idle',
    '  Flock [26c797]  ·  Remote Control  ·  offline',
    '  Fix [the] build · now [12c0c2]  ·  cloud  ·  busy',
  ].join('\n')
  const fromText = [
    { id: '12c0c2', name: 'Fix [the] build · now', where: 'Cloud', status: 'busy' },
    { id: '0d3d51', name: 'Claude Code features walkthrough', where: 'Cloud', status: 'idle' },
  ]
  expect(awayIn({ text: printed })).toEqual(fromText)
  expect(awayIn({ result: printed })).toEqual(fromText)
  expect(awayIn({ result: { sections: [] }, text: printed })).toEqual(fromText)

  // Nothing, the wrong kind of thing, and rows that are damaged: none is listed, and nothing throws.
  for (const junk of [undefined, null, 7, 'cloud', [], {}, { result: null }, { result: { sections: 'cloud' } }, { result: { sections: [null, 7, { rows: 'x' }, { rows: [null, 7, 'cloud', []] }] } }, { text: 7 }]) {
    expect(awayIn(junk)).toEqual([])
  }
  expect(awayIn(listed(
    awayRow('no ref', undefined, 'cloud', 'idle'),
    awayRow('empty ref', '', 'cloud', 'idle'),
    awayRow('no type', 'a1', undefined, 'idle'),
    awayRow('no status', 'a2', 'cloud', undefined),
    awayRow('new status', 'a3', 'cloud', 'dreaming'),
    awayRow('a built-in name', 'a4', 'cloud', 'constructor'),
    awayRow('status as a number', 'a5', 'cloud', 7),
  ))).toEqual([])

  // A name that is missing, blank, very long, on several lines, or with odd capitals in its type or status.
  const odd = awayIn(listed(
    awayRow(undefined, 'b1', 'CLOUD', 'IDLE'),
    awayRow(' \n\t ', 'b2', 'cloud', 'idle'),
    awayRow(`🦚 ${'long '.repeat(500)}`, 'b3', 'cloud', 'idle'),
    awayRow('two\nlines\u0000 here', 'b4', 'cloud session', 'Waiting'),
    awayRow('the same again', 'b4', 'cloud', 'idle'),
    awayRow('r'.repeat(10), 'r'.repeat(5_000), 'cloud', 'idle'),
  ))
  expect(odd.map(row => row.name).filter((_, at) => at !== 3)).toEqual(['two lines here', 'Untitled session', 'Untitled session', 'rrrrrrrrrr'])
  expect([...odd[3]!.name].length).toBe(80)
  expect(odd[3]!.name.startsWith('🦚 long long')).toBe(true)
  expect(odd[0]).toEqual({ id: 'b4', name: 'two lines here', where: 'Cloud', status: 'waiting' })
  expect(odd.at(-1)!.id.length).toBe(40)

  // A great many: the ones to act on are kept, and the oldest idle ones are left out.
  const many = awayIn(listed(...Array.from({ length: 500 }, (_, at) => awayRow(`s${at}`, `c${at}`, 'cloud', at === 499 ? 'waiting' : at >= 490 ? 'busy' : 'idle'))))
  expect(many.length).toBe(AWAY_MAX)
  expect(many.slice(0, 11).map(row => row.name)).toEqual(['s499', 's490', 's491', 's492', 's493', 's494', 's495', 's496', 's497', 's498', 's0'])
})

test('the board lists cloud sessions in the same groups as the rest, marked as cloud, asks for them only while open, and saves none', async ($, on) => {
  const store = engine(on)
  const file = JSON.stringify({ sessionId: 's-1', startedAt: 1_000, cwd: '/work/notes-web', kind: 'interactive', entrypoint: 'claude-desktop', status: 'idle', statusUpdatedAt: 880_000 })
  on('env.get', (_, e) => ({ value: (e as { name: string }).name === 'HOME' ? '/home/ada' : undefined }))
  on('fs.list', () => ({ value: [{ name: '1.json', kind: 'file', size: 1, mtimeMs: 1, isLink: false }] }) as never)
  disk = () => file
  let isOpen = false
  on('ui.panes', () => ({ value: isOpen ? [{ id: 'peacock-board', title: 'Peacock', isPlaced: true }] : [] }) as never)
  const app = { hasTool: true, calls: 0, answer: (): unknown => listed() }
  on('tool.list', () => ({ value: app.hasTool ? [{ name: 'ListAgents', description: '', mcp: false }] : [] }) as never)
  on('tool.call', { tool: 'ListAgents' }, () => {
    app.calls += 1

    return app.answer() as never
  })
  const texts = async (press?: string, surface: 'desktop' | 'terminal' = 'desktop'): Promise<string[]> => {
    const board = await $.ui.mount({ ...PANE, surface })
    if (press !== undefined) {
      await board.press({ key: press })
    }
    const found = (await seen(board)).map(node => node.text)
    await board.unmount()

    return found
  }
  const settle = () => new Promise<void>(resolve => (globalThis as unknown as { setTimeout: (fn: () => void, ms: number) => void }).setTimeout(resolve, 20))
  // A minute on, so the next check-in asks again.
  const later = async (): Promise<void> => {
    clock += AWAY_MS
    await tick()
  }
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'desktop', isInteractive: true })
  // With the board closed, nothing is asked of Claude Code, at the start or at a check-in.
  await tick()
  expect(app.calls).toBe(0)

  await $.command.run(typed('board'))
  isOpen = true
  await settle()
  // Asked as the board opens. Remote Control is off here, so the list has nobody from the cloud, and the board says how to see them.
  expect(app.calls).toBe(1)
  const none = await texts()
  expect(none.some(text => /cloud/i.test(text))).toBe(false)
  // Not asked again at every check-in, nor at every draw: only once a minute has passed.
  await tick()
  await tick()
  await texts()
  expect(app.calls).toBe(1)

  app.answer = () => listed(
    awayRow('notes-web', 'aaaaaa', 'interactive', 'idle'),
    awayRow('N8N 101 course walkthrough', '12c0c2', 'cloud', 'idle'),
    awayRow('copilot v claude', 'ee36fb', 'cloud', 'busy'),
    awayRow('Flock', '26c797', 'Remote Control', 'offline'),
  )
  await later()
  expect(app.calls).toBe(2)
  // Each is in the group for its status, after this computer's own, with a cloud where the icon would be and the word
  // below its title. There is no part of their own, and this computer's sessions are not repeated.
  const mixed = await texts()
  expect(mixed.filter(text => /^(Needs you|Working|Idle|In the cloud|Beyond)/.test(text))).toEqual(['Working · 1 ⌄', 'Idle · 2 ⌄'])
  expect(mixed.slice(mixed.indexOf('Working · 1 ⌄') + 1, mixed.indexOf('Idle · 2 ⌄'))).toEqual(['copilot v claude', 'Cloud'])
  expect(mixed.slice(mixed.indexOf('Idle · 2 ⌄') + 1).filter(text => text !== '1m' && text !== '2m')).toEqual(['notes-web', '\u00a0(this session)', 'N8N 101 course walkthrough', 'Cloud'])
  expect(mixed.some(text => /Flock/.test(text))).toBe(false)
  // A group folds with its cloud sessions in it.
  expect((await texts('board-group-Working')).some(text => text === 'copilot v claude')).toBe(false)
  await texts('board-group-Working')
  // It reads the same in a terminal.
  expect((await texts(undefined, 'terminal')).filter(text => text === 'Cloud').length).toBe(2)

  // One on another computer says so, and one that needs the person is under Needs you, at full strength.
  app.answer = () => listed(awayRow('Laptop fix', 'dd00dd', 'Remote Control', 'waiting'), awayRow('copilot v claude', 'ee36fb', 'cloud', 'idle'))
  await later()
  const far = await texts()
  expect(far.slice(far.indexOf('Needs you · 1 ⌄') + 1, far.indexOf('Needs you · 1 ⌄') + 3)).toEqual(['Laptop fix', 'Another computer'])
  // The mark is for the status, as on every other row.
  const plain = await texts(undefined, 'terminal')
  expect(plain[plain.indexOf('Needs you · 1 ⌄') + 1]).toBe('◐')
  expect(plain[plain.indexOf('Idle · 2 ⌄') + 1]).toBe('◌')

  // A very long name is cut to one line's worth. A great many are held to a limit, and Idle shows only the first few.
  app.answer = () => listed(...Array.from({ length: 200 }, (_, at) => awayRow(`${'wide '.repeat(100)}${at}`, `c${at}`, 'cloud', 'idle')))
  await later()
  const crowd = await texts()
  expect(crowd).toContain(`Idle · ${AWAY_MAX + 1} ⌄`)
  expect(crowd.filter(text => text === 'Cloud').length).toBe(4)
  expect(crowd.every(text => text.length <= 400)).toBe(true)

  // The tool answers with an error, refuses, throws, or answers junk: the part goes, and the rest of the board stays.
  const bad: Record<string, () => unknown> = {
    'an error': () => ({ ...listed(awayRow('x', 'e1', 'cloud', 'idle')), isError: true }),
    refused: () => ({ deny: 'ListAgents is denied by a permission rule' }),
    throws: () => { throw new Error('offline') },
    junk: () => ({ result: 'cloud', text: 7 }),
  }

  for (const [what, answer] of Object.entries(bad)) {
    app.answer = () => listed(awayRow('here again', 'f1', 'cloud', 'idle'))
    await later()
    expect([what, (await texts()).includes('here again')]).toEqual([what, true])
    app.answer = answer
    await later()
    const after = await texts()
    expect([what, after.some(text => /here again|^Cloud$/.test(text)), after.includes('notes-web')]).toEqual([what, false, true])
  }
  // An empty list from a tool that answers means Claude Code can list. A tool that is gone, as on an older version, does not.
  app.answer = () => listed()
  await later()
  expect((await texts()).some(text => /cloud/i.test(text))).toBe(false)
  app.hasTool = false
  const before = app.calls
  await later()
  expect(app.calls).toBe(before)
  expect((await texts()).some(text => /cloud/i.test(text))).toBe(false)

  // A clock set back doesn't stop it asking.
  app.hasTool = true
  app.answer = () => listed(awayRow('back in time', 'f2', 'cloud', 'busy'))
  clock -= 10 * AWAY_MS
  await tick()
  expect(await texts()).toContain('back in time')

  // A slow answer holds up neither the check-in nor the board, and a second look doesn't ask twice.
  let finish: (value: unknown) => void = () => {}
  app.answer = () => new Promise(resolve => { finish = resolve })
  const asked = app.calls
  await later()
  await later()
  expect(app.calls).toBe(asked + 1)
  expect(await texts()).toContain('back in time')
  finish(listed(awayRow('slow one', 'f3', 'cloud', 'idle')))
  await settle()
  expect(await texts()).toContain('slow one')

  // The board closes: nothing more is asked. And none of it was ever saved.
  isOpen = false
  const closedAt = app.calls
  await later()
  expect(app.calls).toBe(closedAt)
  expect(JSON.stringify([...store.entries()])).not.toMatch(/copilot|N8N|Laptop|slow one|back in time|here again|wide/)
})

test('one cloud session always shows before "Show more", in place of the oldest that would have, and never of the board\'s own', () => {
  const few = (rows: string[], own: string) => firstFew(rows, rows.indexOf(own), 5, row => row.startsWith('cloud'))
  const here = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
  // None from the cloud: the first five, as before, or four and the board's own when it is further down.
  expect(few(here, 'a')).toEqual(['a', 'b', 'c', 'd', 'e'])
  expect(few(here, 'g')).toEqual(['a', 'b', 'c', 'd', 'g'])
  expect(few(here, 'nobody')).toEqual(['a', 'b', 'c', 'd', 'e'])
  // Some from the cloud, all held back: the first of them takes the last place. Still five rows.
  expect(few([...here, 'cloud-1', 'cloud-2'], 'a')).toEqual(['a', 'b', 'c', 'd', 'cloud-1'])
  expect(few([...here, 'cloud-1', 'cloud-2'], 'g')).toEqual(['a', 'b', 'c', 'g', 'cloud-1'])
  expect(few([...here, 'cloud-1'], 'e')).toEqual(['a', 'b', 'c', 'e', 'cloud-1'])
  expect(few([...here, 'cloud-1'], 'nobody')).toEqual(['a', 'b', 'c', 'd', 'cloud-1'])
  // One already among the first five: nothing moves.
  expect(few(['a', 'b', 'cloud-1', 'cloud-2', 'cloud-3', 'cloud-4', 'cloud-5'], 'a')).toEqual(['a', 'b', 'cloud-1', 'cloud-2', 'cloud-3'])
  // Only cloud sessions and the board's own.
  expect(few(['a', ...Array.from({ length: 9 }, (_, at) => `cloud-${at}`)], 'a')).toEqual(['a', 'cloud-0', 'cloud-1', 'cloud-2', 'cloud-3'])
  expect(few([], 'a')).toEqual([])
})

test('activity is the word for what each session is doing', async ($, on) => {
  const store = engine(on)
  await $.session.start({ cwd: '/work/notes-web', surface: 'desktop', isInteractive: true })
  for (const word of ['activity', 'Activity', 'ACTIVITIES']) {
    expect([word, (await $.command.run(typed(`hide ${word}`))).text]).toEqual([word, expect.stringContaining('The board no longer shows activity')])
    expect([word, store.get('details')]).toEqual([word, false])
    expect([word, (await $.command.run(typed(`show ${word}`))).text]).toEqual([word, expect.stringContaining('The board now shows activity')])
    expect([word, store.get('details')]).toEqual([word, true])
  }
  // Beside a place it changes nothing, and a near miss is offered the new word.
  expect((await $.command.run(typed('hide activity band'))).text).toContain('run /peacock hide activity by itself')
  expect((await $.command.run(typed('hide activty'))).text).toContain('Did you mean /peacock hide activity?')
  expect(store.get('details')).toBe(true)
})

// Opens a session in a folder and gives back the color its project shows.
const colorIn = async ($: TestEngine, root: string): Promise<string> => {
  movedFrom = root
  await $.session.start({ cwd: root, surface: 'desktop', isInteractive: true })

  return / \((#[0-9a-f]{6})\)|Color: (#[0-9a-f]{6})/.exec((await $.command.run(typed('status'))).text ?? '')?.slice(1).find(Boolean) ?? 'none'
}
// Folders whose own automatic color is this one, so that they clash.
const clashing = (color: string, count: number): string[] =>
  Array.from({ length: 2_000 }, (_, i) => `/work/clash-${i}`).filter(root => autoLook(root).color === color).slice(0, count)

test('a free color is the folder\'s own, then the next one nobody has, then one the fewest have', () => {
  const root = '/work/notes-web'
  const taken: string[] = []
  expect(freeColor(root, [])).toBe(autoLook(root).color)
  // Colors that aren't built in take none of the places.
  expect(freeColor(root, ['#123456', 'junk'])).toBe(autoLook(root).color)
  for (let i = 0; i < 12; i += 1) taken.push(freeColor(root, taken))
  expect([...taken].sort()).toEqual(Object.values(COLORS).sort())
  // With every built-in color taken, the extra ones follow in their own order. A built-in one that is free again goes first.
  for (const color of MORE) {
    expect(freeColor(root, taken.filter(one => one !== COLORS.pink))).toBe(COLORS.pink)
    expect(freeColor(root, taken)).toBe(color)
    taken.push(color)
  }
  expect(new Set(taken).size).toBe(24)
  expect(freeColor(root, taken)).toBe(autoLook(root).color)
  expect(freeColor(root, [...taken, autoLook(root).color])).toBe(taken[1]!)
})

test('the extra automatic colors are twelve from the grid, which a test holds to both modes, and none is built in', () => {
  expect(new Set(MORE).size).toBe(12)
  for (const color of MORE) {
    expect(SHADES.flat()).toContain(color)
    expect(Object.values(COLORS)).not.toContain(color)
  }
})

test('no two automatic colors look alike, as a square or as words in either mode', () => {
  const far = (a: string, b: string): number => Math.hypot(...toLab(a).map((part, at) => part - toLab(b)[at]!))
  const all = [...Object.values(COLORS), ...MORE]
  for (const [at, a] of all.entries()) {
    for (const b of all.slice(at + 1)) {
      const [one, two] = [shadesOf(a), shadesOf(b)]
      // The closest two built-in ones, teal and cyan, are 0.055 apart.
      expect(Math.min(far(a, b), far(one.light, two.light), far(one.dark, two.dark)), `${a} and ${b}`).toBeGreaterThan(0.04)
    }
  }
})

test('twenty-four projects that would share one automatic color each get their own, and keep it', async ($, on) => {
  const store = engine(on)
  fresh(on)
  const roots = clashing(COLORS.red!, 25)
  const got: string[] = []
  for (const root of roots) got.push(await colorIn($, root))
  expect(got[0]).toBe(COLORS.red)
  expect([...got.slice(0, 12)].sort()).toEqual(Object.values(COLORS).sort())
  expect(got.slice(12, 24)).toEqual(MORE)
  // With every color taken, a repeat is fine.
  expect(got[24]).toBe(COLORS.red)
  // Opened again in another order, each has the color it had, also after automatic colors were off for a while.
  await $.command.run(typed('auto off'))
  expect(await colorIn($, roots[5]!)).toBe('none')
  await $.command.run(typed('auto on'))
  for (const at of [24, 12, 3, 7, 0, 23]) expect(await colorIn($, roots[at]!)).toBe(got[at]!)
  // Nothing of it counts as the person's own choice.
  expect([...store.keys()].some(key => key.startsWith('look:'))).toBe(false)
})

test('an automatic color passes over one the person picked elsewhere, and a project that had one keeps it', async ($, on) => {
  const store = engine(on)
  fresh(on)
  const [a, b, c, d] = clashing(COLORS.teal!, 4) as [string, string, string, string]
  store.set(`look:${a}`, { color: COLORS.teal })
  store.set('auto', true)
  const second = await colorIn($, b)
  expect(second).not.toBe(COLORS.teal)
  // Picking the color b already has takes it from nobody.
  await colorIn($, c)
  await $.command.run(typed(second))
  expect(await colorIn($, b)).toBe(second)
  // A project that takes a color of its own leaves its automatic one to the next, and gets a free one when cleared.
  await $.command.run(typed('#123456'))
  await colorIn($, c)
  await $.command.run(typed('#654321'))
  expect(await colorIn($, d)).toBe(second)
  await colorIn($, b)
  await $.command.run(typed('clear'))
  const cleared = await colorIn($, b)
  expect([COLORS.teal, second, 'none']).not.toContain(cleared)
})

test('two projects opened at the same moment do not end up with one color', async ($, on) => {
  const store = engine(on)
  store.set('auto', true)
  const [mine, rival] = clashing(COLORS.pink!, 2) as [string, string]
  try {
    for (const [at, isKept] of [[clock - 1, false], [clock + 1, true]] as const) {
      for (const key of [...store.keys()]) if (key !== 'auto') store.delete(key)
      // The other session saves the same color at the same moment, a little before this one or a little after.
      whileSaving = key => {
        if (key === `given:${mine}` && !store.has(`given:${rival}`)) store.set(`given:${rival}`, { color: COLORS.pink, at })
      }
      expect((await colorIn($, mine)) === COLORS.pink, String(at)).toBe(isKept)
      expect((store.get(`given:${mine}`) as { color: string }).color === COLORS.pink).toBe(isKept)
    }
  } finally {
    whileSaving = () => {}
  }
})

test('automatic colors count projects an older version left, and survive damaged ones and a full disk', async ($, on) => {
  const store = engine(on)
  store.set('auto', true)
  const [mine, pets, open, plain] = clashing(COLORS.green!, 4) as [string, string, string, string]
  // A project already in use before colors were saved keeps the one it had when nobody else has it.
  expect(await colorIn($, mine)).toBe(COLORS.green)
  const row = (root: string, more: object) => ({ id: root, at: clock, name: 'x', root, color: COLORS.green, glyph: '★', status: 'idle', ...more })
  for (const [key, value, isUsed] of [
    [`look:${pets}`, { pet: 'cat' }, true],
    [`session:${open}`, row(open, {}), true],
    [`session:${plain}`, row(plain, { isPlain: true }), false],
    [`session:${open}`, row(open, { at: clock - 600_000 }), false],
    [`given:${pets}`, { color: 'nope', at: 1 }, false],
    [`given:${pets}`, null, false],
    [`given:${pets}`, { color: COLORS.green }, true],
    [`session:${open}`, { id: 'x', at: 1 }, false],
    [`look:${pets}`, null, true],
  ] as const) {
    for (const one of [...store.keys()]) if (one !== 'auto') store.delete(one)
    store.set(key, value)
    expect((await colorIn($, mine)) !== COLORS.green, `${key} ${JSON.stringify(value)}`).toBe(isUsed)
  }
  // Its own damaged color is replaced.
  store.set(`given:${mine}`, { color: 5 })
  expect(await colorIn($, mine)).toMatch(/^#/)
  expect(typeof (store.get(`given:${mine}`) as { color: unknown }).color).toBe('string')

  store.delete(`given:${mine}`)
  try {
    refusesSaves = true
    movedFrom = mine
    expect((await $.command.run(typed('status'))).text).toMatch(/Color: \w+ \(#/)
  } finally {
    refusesSaves = false
  }
})

test('the temporary folder the desktop app starts in takes no color from the projects', async ($, on) => {
  const store = engine(on)
  store.set('auto', true)
  await colorIn($, '/home/me/.claude/spares/spare-jusJK2')
  expect([...store.keys()].filter(key => key.startsWith('given:'))).toEqual([])
  const row = [...store].find(([key]) => key.startsWith('session:'))![1] as { color: string }
  const [root] = clashing(row.color, 1) as [string]
  store.set('session:other', { ...row, id: 'other', root: 'C:\\me\\.claude\\spares\\spare-aB3dE6' })
  expect(await colorIn($, root)).toBe(row.color)
})

test('clear all forgets the automatic colors too, and a second copy brings them over', async ($, on) => {
  const store = engine(on)
  const [first, second] = clashing(COLORS.olive!, 2) as [string, string]
  copies(on, { 'peacock_github-2.json': { mtimeMs: 2, text: JSON.stringify({ auto: true, [`given:${first}`]: { color: COLORS.pink, at: 5 }, [`given:${second}`]: 'junk' }) } })
  expect(await colorIn($, first)).toBe(COLORS.pink)
  expect(store.has(`given:${second}`)).toBe(false)
  store.set('given:/work/old', { color: COLORS.olive, at: 1 })
  await $.command.run(typed('clear all'))
  expect([...store.keys()].filter(key => key.startsWith('given:'))).toEqual([`given:${first}`])
  expect(await colorIn($, first)).toBe(COLORS.olive)
})

test('the board gives a listed project no saved color, and not one another project has', async ($, on) => {
  const store = engine(on)
  store.set('auto', true)
  const [mine, one, two] = clashing(COLORS.cyan!, 3) as [string, string, string]
  const listed = (id: string, cwd: string): string => JSON.stringify({ sessionId: id, name: id, startedAt: 1_000, cwd, kind: 'interactive', entrypoint: 'cli', status: 'idle' })
  const files: Record<string, string> = { '9.json': listed('s-1', mine), '1.json': listed('o-1', one), '2.json': listed('o-2', two), '3.json': listed('o-3', two) }
  on('env.get', (_, e) => ({ value: (e as { name: string }).name === 'HOME' ? '/home/ada' : undefined }))
  on('fs.list', () => ({ value: Object.keys(files).map(name => ({ name, kind: 'file', size: 1, mtimeMs: 1, isLink: false })) }) as never)
  on('fs.stat', (_, e) => ((e as { path: string }).path.endsWith('/.git') ? { deny: 'ENOENT' } : { value: { kind: 'dir', size: 1, mtimeMs: 1, isLink: false } }) as never)
  on('ui.panes', () => ({ value: [{ id: 'peacock-board', title: 'Peacock', isPlaced: true }] }) as never)
  disk = path => files[path.slice('/home/ada/.claude/sessions/'.length)]
  expect(await colorIn($, mine)).toBe(COLORS.cyan)

  const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
  // The color a name is a shade of.
  const chosen = (ink: unknown) => Object.values(COLORS).find(color => isInk(ink, color))
  const icons = (await seen(board)).filter(node => [mine, one, two].some(root => root.split('/').pop() === node.text)).map(node => chosen(node.props.color))
  await board.unmount()
  // Two sessions of one project share its color, and the three projects have three.
  expect(icons.length).toBe(4)
  expect(new Set(icons).size).toBe(3)
  expect([...store.keys()].filter(key => key.startsWith('given:'))).toEqual([`given:${mine}`])
  // When one closes, the other keeps its color.
  delete files['1.json']
  const again = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const kept = (await seen(again)).filter(node => [mine, two].some(root => root.split('/').pop() === node.text)).map(node => chosen(node.props.color))
  await again.unmount()
  expect(new Set(kept)).toEqual(new Set([icons.find(color => color === COLORS.cyan), ...icons.filter((color, at) => icons.indexOf(color) !== at)]))
  // A project that takes its color for good, picked or automatic, keeps it, and the listed one moves on.
  const other = kept.find(color => color !== COLORS.cyan) as string
  store.set('look:/work/elsewhere', { color: other })
  const last = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await drawsIn(last, other)).toBe(false)
  await last.unmount()
})

test('a color two projects got at once is settled at a later check-in, and then stays', async ($, on) => {
  const store = engine(on)
  store.set('auto', true)
  const [mine, rival, third] = clashing(COLORS.pink!, 3) as [string, string, string]
  const saved = (): { color: string; isNew?: true } => store.get(`given:${mine}`) as never
  expect(await colorIn($, mine)).toBe(COLORS.pink)
  expect(saved().isNew).toBe(true)
  // The other's save was slow: it got the color first and wasn't there yet when this one looked.
  store.set(`given:${rival}`, { color: COLORS.pink, at: clock - 1 })
  clock += 15_000
  await tick()
  const settled = saved().color
  expect(settled).not.toBe(COLORS.pink)
  clock += 15_000
  await tick()
  expect(saved()).toEqual({ color: settled, at: clock - 15_000 })
  // From now on nothing changes it.
  store.set(`given:${third}`, { color: settled, at: 1 })
  clock += 15_000
  await tick()
  expect(await colorIn($, mine)).toBe(settled)
})

test('a color picked while the automatic one is being saved leaves none behind', async ($, on) => {
  const store = engine(on)
  store.set('auto', true)
  await $.session.start(start)
  store.delete('given:/work/notes-web')
  await Promise.all([$.command.run(typed('status')), claudeRuns($, 'teal'), $.command.run(typed('status'))])
  expect(store.get('look:/work/notes-web')).toEqual({ color: COLORS.teal })
  expect(store.has('given:/work/notes-web')).toBe(false)
})

test('once every color is taken a deleted folder holds none, but one that is there or does not answer does', async ($, on) => {
  const store = engine(on)
  store.set('auto', true)
  const [mine] = clashing(COLORS.brown!, 1) as [string]
  let asked = 0
  let answer: () => unknown = () => ({ deny: 'ENOENT: no such file' })
  on('fs.stat', (_, e) => {
    asked += 1

    return ((e as { path: string }).path === '/work/has-pink' ? answer() : { value: { kind: 'dir', size: 1, mtimeMs: 1, isLink: false } }) as never
  })
  const wait = (globalThis as unknown as { setTimeout: (fn: () => void, ms: number) => void }).setTimeout
  on('clock.after', () => new Promise(resolve => wait(() => resolve({ value: undefined } as never), 50)))
  for (const [name, color] of Object.entries(COLORS)) store.set(`given:/work/has-${name}`, { color, at: 1 })
  for (const color of MORE) store.set(`given:/work/has-${color}`, { color, at: 1 })
  expect(await colorIn($, mine)).toBe(COLORS.pink)
  // It keeps what is saved for it, in case it comes back.
  expect(store.has('given:/work/has-pink')).toBe(true)
  for (const other of [() => ({ deny: 'EACCES' }), () => new Promise(() => {})]) {
    store.delete(`given:${mine}`)
    answer = other
    expect(await colorIn($, mine)).toBe(COLORS.brown)
  }
  // With a color free, no folder is looked at: one on a drive that is unplugged keeps its color.
  store.delete(`given:${mine}`)
  store.delete('given:/work/has-teal')
  asked = 0
  expect(await colorIn($, mine)).toBe(COLORS.teal)
  expect(asked).toBe(0)
  await colorIn($, '/work/spares/spare-parts')
  expect(store.has('given:/work/spares/spare-parts')).toBe(true)
})

test('two projects that shared a color in the other copy both keep it', async ($, on) => {
  const store = engine(on)
  const roots = clashing(COLORS.red!, 14)
  const given = Object.fromEntries(roots.map((root, at) => [`given:${root}`, { color: at < 12 ? Object.values(COLORS)[at] : COLORS.red, at: at + 1 }]))
  copies(on, {
    'peacock_new-1.json': { mtimeMs: 2, text: JSON.stringify({ auto: true, ...given }) },
    // One from a third copy gives way, as there is a free color for it.
    'peacock_old-2.json': { mtimeMs: 1, text: JSON.stringify({ 'given:/work/third': { color: COLORS.red, at: 4 } }) },
  })
  await $.session.start({ cwd: '/work/notes-web/src', surface: 'terminal', isInteractive: true })
  for (const [key, one] of Object.entries(given)) expect((store.get(key) as typeof one | undefined)?.color, key).toBe(one.color)
  expect(store.has('given:/work/third')).toBe(false)
})

test('a project that has its color here keeps it to itself, also when something else of it comes from the other copy', async ($, on) => {
  const store = engine(on)
  const [first, second] = clashing(COLORS.olive!, 2) as [string, string]
  // Here the first project is teal. The other copy has an icon for it, and a teal project of its own.
  store.set(`given:${first}`, { color: COLORS.teal, at: 1 })
  copies(on, { 'peacock_other-1.json': { mtimeMs: 1, text: JSON.stringify({ auto: true, [`look:${first}`]: { glyph: '★' }, [`given:${second}`]: { color: COLORS.teal, at: 4 } }) } })
  expect(await colorIn($, first)).toBe(COLORS.teal)
  expect(await colorIn($, second)).toBe(COLORS.olive)
})

for (const order of ['before', 'after']) {
  test(`a color that a project here gives up for its own in the other copy is free, with that one saved ${order} it`, async ($, on) => {
    const store = engine(on)
    const [first, second] = clashing(COLORS.teal!, 2) as [string, string]
    // Here the first project has only an icon, so it counts as teal. In the other copy it is red, and the second is teal.
    store.set(`look:${first}`, { glyph: '★' })
    const both: [string, unknown][] = [[`given:${first}`, { color: COLORS.red, at: 1 }], [`given:${second}`, { color: COLORS.teal, at: 2 }]]
    copies(on, { 'peacock_other-1.json': { mtimeMs: 1, text: JSON.stringify(Object.fromEntries([['auto', true], ...(order === 'before' ? both : both.reverse())])) } })
    await $.session.start({ cwd: '/work/notes-web/src', surface: 'terminal', isInteractive: true })
    expect((store.get(`given:${first}`) as { color: string } | undefined)?.color).toBe(COLORS.red)
    expect((store.get(`given:${second}`) as { color: string } | undefined)?.color).toBe(COLORS.teal)
  })
}

test('two copies\' automatic colors come together without two projects in one color', async ($, on) => {
  const store = engine(on)
  const [first, second] = clashing(COLORS.olive!, 2) as [string, string]
  copies(on, {
    'peacock_new-1.json': { mtimeMs: 2, text: JSON.stringify({ auto: true, [`given:${first}`]: { color: COLORS.red, at: 5 } }) },
    'peacock_old-2.json': { mtimeMs: 1, text: JSON.stringify({ [`given:${second}`]: { color: COLORS.red, at: 4 } }) },
  })
  expect(await colorIn($, first)).toBe(COLORS.red)
  expect(await colorIn($, second)).toBe(COLORS.olive)
})

// A run from a script, as Claude Code starts it: nothing draws it, and what started it is in its environment.
const scripted = (on: TestOn, env: Record<string, string>) => {
  surfaces = []
  on('env.get', (_, e) => ({ value: ({ HOME: '/home/ada', ...env } as Record<string, string>)[(e as { name: string }).name] }))
}
const quiet = { cwd: '/work/notes-web', surface: null, isInteractive: false } as const
const linesIn = (store: Map<string, unknown>, start: string): string[] => [...store.keys()].filter(key => key.startsWith(start))

for (const [what, env] of [
  ['claude -p', { CLAUDE_CODE_ENTRYPOINT: 'sdk-cli' }],
  ['the SDK', { CLAUDE_CODE_ENTRYPOINT: 'sdk-ts' }],
  // It takes the name of the app Claude ran it from.
  ['claude -p that Claude runs in the desktop app', { CLAUDE_CODE_ENTRYPOINT: 'claude-desktop', CLAUDECODE: '1' }],
] as const) {
  test(`a run from a script never gets a line on the board: ${what}`, async ($, on) => {
    const store = engine(on)
    scripted(on, env)
    await $.session.start(quiet)
    await $.session.state({ status: 'busy' })
    await tick()
    expect(linesIn(store, 'session:')).toEqual([])
    expect(linesIn(store, 'script:')).toEqual(['script:s-1'])
    await $.session.end({ reason: 'other', sessionId: 's-1', resume: { id: 's-1' } } as never)
    await $.session.state({ status: 'idle' })
    await tick()
    expect(linesIn(store, 'session:')).toEqual([])
    expect(linesIn(store, 'script:')).toEqual([])
  })
}

test('a session that something draws keeps its line, whatever started it', async ($, on) => {
  const store = engine(on)
  scripted(on, { CLAUDE_CODE_ENTRYPOINT: 'claude-vscode', CLAUDECODE: '1' })
  await $.session.start(quiet)
  expect(linesIn(store, 'session:')).toEqual([])
  // An editor opened by a command of Claude's draws its session a little after it starts.
  surfaces = ['vscode']
  await tick()
  expect(linesIn(store, 'session:')).toEqual(['session:s-1'])
  expect(linesIn(store, 'script:')).toEqual([])
  // Its window closed, it still waits for the person.
  surfaces = []
  await tick()
  await $.session.state({ status: 'waiting', waitingFor: 'input needed' })
  expect(store.get('session:s-1')).toMatchObject({ status: 'waiting' })
  expect(linesIn(store, 'script:')).toEqual([])
})

test('an app\'s session keeps its line before anything draws it', async ($, on) => {
  const store = engine(on)
  scripted(on, { CLAUDE_CODE_ENTRYPOINT: 'claude-desktop' })
  await $.session.start(quiet)
  expect(linesIn(store, 'session:')).toEqual(['session:s-1'])
})

test('the board leaves out a script\'s run that Claude Code lists under an app\'s name, only while it checks in', async ($, on) => {
  const store = engine(on)
  const file = { startedAt: 1_000, kind: 'interactive', entrypoint: 'claude-desktop', status: 'busy', statusUpdatedAt: 880_000 }
  const files: Record<string, string> = {
    '2.json': JSON.stringify({ ...file, sessionId: 'o-run', cwd: '/work/nightly' }),
    '3.json': JSON.stringify({ ...file, sessionId: 'o-real', cwd: '/work/shop' }),
  }
  on('env.get', (_, e) => ({ value: (e as { name: string }).name === 'HOME' ? '/home/ada' : undefined }))
  on('fs.list', () => ({ value: Object.keys(files).map(name => ({ name, kind: 'file', size: 1, mtimeMs: 1, isLink: false })) }) as never)
  on('fs.stat', () => ({ deny: 'ENOENT' }) as never)
  disk = path => files[path.slice('/home/ada/.claude/sessions/'.length)]
  store.set('script:o-run', clock)
  await $.session.start(start)
  await $.command.run(typed('board'))
  const texts = async () => {
    const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
    const found = (await seen(board)).map(node => node.text).join(' | ')
    await board.unmount()

    return found
  }
  expect(await texts()).toContain('shop')
  expect(await texts()).not.toContain('nightly')
  // A run that crashed stops checking in. A person can open its session again, and then it is listed.
  clock += 61_000
  await tick()
  expect(store.has('script:o-run')).toBe(false)
  expect(await texts()).toContain('nightly')
})

test('a session that closes just after a reply leaves no line behind', async ($, on) => {
  const store = engine(on)
  on('turn.complete', () => ({ text: '' }))
  await $.session.start(start)
  expect(store.has('session:s-1')).toBe(true)
  // The reply ends, the session says it is idle and closes, all before any of the check-ins has finished.
  const last = [$.turn.complete({ reason: 'answer', answer: 'Done.' } as never), $.session.state({ status: 'idle' })]
  await $.session.end({ reason: 'prompt_input_exit', sessionId: 's-1', resume: { id: 's-1' } } as never)
  await Promise.allSettled(last)
  await tick()
  await tick()
  expect(linesIn(store, 'session:')).toEqual([])
  // A save already on its way as it closes is waited for, then deleted.
  await $.session.start(start)
  expect(store.has('session:s-1')).toBe(true)
})

test('a check-in under way at /clear saves no line with the old id in it', async ($, on) => {
  const store = engine(on)
  const waits: (() => void)[] = []
  let isSlow = false
  on('env.get', async () => {
    if (isSlow) {
      isSlow = false
      await new Promise<void>(resolve => waits.push(resolve))
    }

    return { value: undefined } as never
  })
  await $.session.start(start)
  isSlow = true
  const slow = $.session.state({ status: 'busy' })
  await tick()
  expect(waits.length).toBe(1)
  ownId = 's-2'
  await $.session.state({ status: 'idle' })
  waits.forEach(go => go())
  await slow
  await tick()
  for (const key of linesIn(store, 'session:')) {
    expect(store.get(key)).toMatchObject({ id: key.slice('session:'.length) })
  }
  expect(linesIn(store, 'session:')).toEqual(['session:s-2'])
})

test('after /clear or a resume the session keeps a line, also under the same id', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  await $.session.end({ reason: 'clear', sessionId: 's-1', resume: { id: 's-1' } } as never)
  ownId = 's-2'
  await tick()
  expect(linesIn(store, 'session:')).toEqual(['session:s-2'])
  await $.session.end({ reason: 'resume', sessionId: 's-2', resume: { id: 's-2' } } as never)
  await tick()
  expect(linesIn(store, 'session:')).toEqual(['session:s-2'])
})

const otherRow = (id: string, at: number, more: object = {}) => ({ id, name: 'shop', root: `/work/${id}`, color: '#c9661a', glyph: '▲', status: 'idle', at, ...more })

test('a check-in while another session is saving says nothing, and still shows the others', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  logs.length = 0
  trouble = call => (call === 'get' ? undefined : BUSY)
  store.set('session:s-2', otherRow('s-2', clock))
  store.set('session:s-old', otherRow('s-old', 1))
  store.set('script:old', 1)
  await tick()
  await $.session.state({ status: 'busy' })
  expect(logs).toEqual([])

  const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await board.find({ type: 'Text', text: /shop/ })).toBeDefined()
  await board.unmount()

  // The next check-in that gets through saves what was missed, and clears what was left.
  trouble = () => undefined
  await tick()
  expect((store.get('session:s-1') as { status: string }).status).toBe('busy')
  expect(store.has('session:s-old')).toBe(false)
  expect(store.has('script:old')).toBe(false)
  expect(logs).toEqual([])
})

test('a session that starts while another is saving still checks in later', async ($, on) => {
  const store = engine(on)
  logs.length = 0
  for (const said of [BUSY, TORN]) {
    store.delete('session:s-1')
    trouble = () => said
    await $.session.start(start)
    expect(store.has('session:s-1')).toBe(false)
    trouble = () => undefined
    await tick()
    expect(store.has('session:s-1'), said).toBe(true)
  }
  expect(logs).toEqual([])
})

test('a file that looks damaged for a moment is not told, and one that stays so is told once', async ($, on) => {
  engine(on)
  await $.session.start(start)
  logs.length = 0
  trouble = () => TORN
  await tick()
  clock += 15_000
  await tick()
  expect(logs).toEqual([])
  clock += 15_000
  await tick()
  clock += 15_000
  await tick()
  expect(logs.filter(line => line.includes('is malformed'))).toHaveLength(1)

  // Once it can be read again, the next time counts from the start.
  trouble = () => undefined
  await tick()
  logs.length = 0
  trouble = () => TORN
  await tick()
  expect(logs).toEqual([])
})

test('a check-in that fails for another reason is still told, and so is a color that was not saved', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  logs.length = 0
  trouble = (call, key) => (call === 'set' && key.startsWith('session:') ? 'ENOSPC' : undefined)
  await tick()
  expect(logs.some(line => line.includes('ENOSPC'))).toBe(true)

  trouble = (call, key) => (call === 'set' && key.startsWith('look:') ? BUSY : undefined)
  await expect($.command.run(typed('blue'))).rejects.toThrow()
  expect(store.has('look:/work/notes-web')).toBe(false)

  // The color was saved and only the check-in after it was not: the reply says it worked.
  trouble = (call, key) => (call === 'set' && key.startsWith('session:') ? BUSY : undefined)
  expect((await $.command.run(typed('green'))).text).toMatch(/notes-web is now green/)
})

test('a session keeps its line and its own row when its save is refused, even after a long sleep', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  // Only the save is refused: the file is free again by the time old lines are cleared.
  trouble = call => (call === 'set' ? BUSY : undefined)
  clock += 600_000
  await $.session.state({ status: 'busy' })
  expect(store.has('session:s-1')).toBe(true)

  store.delete('session:s-1')
  await tick()
  const board = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await board.find({ type: 'Text', text: /^Working · 1/ })).toBeDefined()
  await board.unmount()
})

test('a busy file is tried once in a check-in, not once for each old line', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  for (let n = 0; n < 10; n += 1) store.set(`session:old-${n}`, otherRow(`old-${n}`, 1))
  let refused = 0
  trouble = call => {
    if (call !== 'delete') return undefined
    refused += 1

    return BUSY
  }
  await tick()
  expect(refused).toBe(1)
  trouble = () => undefined
  await tick()
  expect([...store.keys()].filter(key => key.startsWith('session:old'))).toEqual([])
})

test('a mark that a script runs this session is cleared later when the file was busy', async ($, on) => {
  const store = engine(on)
  scripted(on, { CLAUDE_CODE_ENTRYPOINT: 'claude-vscode', CLAUDECODE: '1' })
  await $.session.start(quiet)
  surfaces = ['vscode']
  trouble = call => (call === 'get' ? undefined : BUSY)
  await tick()
  expect(linesIn(store, 'script:')).toEqual(['script:s-1'])
  trouble = () => undefined
  await tick()
  expect(linesIn(store, 'script:')).toEqual([])
  expect(linesIn(store, 'session:')).toEqual(['session:s-1'])
})

// ---- What was removed for 0.8.0. ----

test('words that were removed are answered like any word it does not know, and change nothing', async ($, on) => {
  const store = engine(on)
  await $.session.start(start)
  const run = async (args: string): Promise<string> => (await $.command.run(typed(args))).text ?? ''
  for (const args of ['green', 'backdrop bubbles bold', 'pet dog', 'show headings']) {
    await run(args)
  }
  const choices = (): string => JSON.stringify([...store.entries()].filter(([key]) => !key.startsWith('session:')))
  const before = choices()

  for (const args of [
    'on', 'off', 'OFF', 'amber', 'color amber',
    'show outline', 'hide OUTLINES', 'show outline messages', 'show beside', 'hide footer', 'show Footers', 'show details', 'hide detail', 'show details band', 'show model', 'hide Models', 'show all', 'HIDE all',
    'backdrop waves', 'backdrop AURORA bold', 'backdrop cat', 'backdrop dog bold', 'backdrop off', 'backdrop strength', 'backdrop strength soft',
    'backdrop bubbles medium', 'pet off', 'pet strength', 'pet strength bold', 'pet dog soft', 'pet cat bold',
  ]) {
    const said = await run(args)
    expect(said, args).toMatch(/doesn't know|can't color/)
    expect(said, args).not.toMatch(/is gone|is now|are called|no longer/)
    // A guess at what was meant never leads to another word that was removed.
    expect(/Did you mean ([^?]*)\?/.exec(said)?.[1] ?? '', args).not.toMatch(/outline|beside|footer|detail|model|strength|\b(on|off)\b/)
    expect(choices(), args).toBe(before)
  }
  // None of them is listed or offered.
  for (const args of ['help', 'show', 'status', 'pet', 'backdrop']) {
    expect(await run(args), args).not.toMatch(/outline|\bbeside\b(?! the message box)|footer|details|amber|waves|aurora|preen|\b(pet|backdrop) (strength|off)\b/i)
  }
})

test('saved choices that use a removed name draw nothing for it, harm nothing, and go at the next change', async ($, on) => {
  const store = engine(on)
  const look = { color: COLORS.green, scene: 'cat', strength: 'bold' }
  store.set('places', ['accent', 'band', 'outline', 'beside', 'footer', 'backdrop', 'no-nudges'])
  store.set('look:/work/notes-web', look)
  await $.session.start(start)
  expect(await lines($)).toEqual({ band: undefined, messages: undefined })
  expect((painted.at(-1) as { backdrop?: unknown }).backdrop).toBeUndefined()
  const status = (await $.command.run(typed('status'))).text
  expect(status).toContain('- Places on: accent, band, icon, backdrop\n')
  expect(status).not.toMatch(/Pet:|Backdrop:/)
  // Nothing is saved until the person changes something.
  expect(store.get('look:/work/notes-web')).toEqual(look)

  const ui = await $.ui.mount(MARKER(40))
  expect(await ui.find({ type: 'Text', text: /notes-web/ })).toBeUndefined()
  await ui.unmount()

  await $.command.run(typed('show border'))
  expect(store.get('places')).toEqual(['accent', 'band', 'icon', 'border', 'backdrop', 'no-nudges'])
  expect(await lines($)).toEqual({ band: COLORS.green, messages: COLORS.green })
  await $.command.run(typed('backdrop firefly'))
  expect(store.get('look:/work/notes-web')).toEqual({ color: COLORS.green, scene: 'firefly', strength: 'bold' })
})

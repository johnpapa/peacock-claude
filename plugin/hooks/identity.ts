// The automatic color and icon for a project, worked out from its folder path. Used while automatic looks are on, as they
// are on a new install. A color another project has is passed over, so the one a project got is saved for it.

export const COLORS: Record<string, string> = {
  red: '#d02a38',
  orange: '#e8620c',
  brown: '#a0622d',
  green: '#1f8a4c',
  teal: '#0a7c74',
  cyan: '#0097b2',
  blue: '#2f6fd0',
  indigo: '#6257e0',
  purple: '#9a45cf',
  pink: '#e0529c',
  olive: '#808000',
  slate: '#64748b',
}

// The grid of colors to click, a row at a time: bright ones, then softer ones, then nearly gray ones, the built-in colors
// among them. Each stands at least 3:1 from the page in light and in dark mode, as accessibility rules ask of an icon or a
// button. A test holds them to it.
export const SHADES: readonly (readonly string[])[] = [
  '#fe2656 #e8620c #bb8104 #989201 #4ba40c #06a47b #16a0a3 #0f9bc7 #348bfe #8a73fd #c748ef #e0529c',
  '#ec074a #cc5900 #a8750e #808000 #45970b #059771 #019295 #0a8db5 #077afa #7e5cff #b936df #de099c',
  '#d02a38 #b65009 #986907 #7b7703 #3c8805 #108765 #0a7c74 #057fa3 #2f6fd0 #6257e0 #9a45cf #c9008d',
  '#c36c71 #bf734c #ae8031 #918d35 #689854 #359e7b #099c9f #0097b2 #5d8bcb #857ec8 #a473b5 #b96c96',
  '#ab575d #a0622d #986b15 #7c781b #548340 #1f8a4c #078587 #0a80a4 #4875b4 #7169b1 #8e5f9f #a25881',
  '#a07c7c #9e7e6f #968368 #898869 #7a8d72 #6c8f80 #668f8f #6a8c9b #7588a2 #8482a1 #917e98 #9b7c8b',
  '#89696a #886c5e #807058 #757559 #687961 #5c7b6e #567a7b #597886 #64748b #716f8a #7d6c83 #856977',
].map(row => row.split(' '))

// The colors automatic looks pick from, by position, each once. Slate has the place of scarlet, which is gone. Another
// order or length would give almost every automatic project a different color.
const AUTO = ['red', 'orange', 'brown', 'green', 'teal', 'cyan', 'blue', 'indigo', 'purple', 'pink', 'slate', 'olive']

// More automatic colors, for when every one above is taken. They have no names, and all are in the grid above. They were chosen
// to look apart from the built-in ones and each other, also in the shades that words get: a test holds them to it.
export const MORE = ['#a473b5', '#c36c71', '#7a8d72', '#9b7c8b', '#857ec8', '#b96c96', '#4875b4', '#b936df', '#de099c', '#4ba40c', '#968368', '#668f8f']

export const GLYPHS = ['◆', '●', '▲', '■', '★', '◇', '○', '△', '□', '☆']

const hash = (text: string): number => {
  let h = 2166136261

  for (let i = 0; i < text.length; i += 1) {
    h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  }

  return h >>> 0
}

/** Whether a list holds a name itself. Every object also answers to names it inherits, which are not in any list. */
export const own = (list: object, name: string): boolean => Object.prototype.hasOwnProperty.call(list, name)

/** A project's name made safe to put in a reply, which is drawn as markdown: a folder name can't turn into a link, bold or code. */
export const inReply = (name: string): string => name.replace(/[\\`*[\]<~]/g, '\\$&').replace(/(?<![A-Za-z0-9])_|_(?![A-Za-z0-9])/g, '\\_')

export const nameOf = (root: string): string =>
  root.split(/[\\/]/).filter(Boolean).pop() ?? root

/**
 * The automatic color for a project, next to the ones other projects have: the one its folder gives where nobody has it,
 * or else the next built-in color that is free, and after those the first of the extra ones that is. With all of them
 * taken, one of those the fewest projects have.
 */
export const freeColor = (root: string, taken: readonly string[]): string => {
  const first = hash(root) % AUTO.length
  const choices = [...AUTO.map((_, index) => COLORS[AUTO[(first + index) % AUTO.length]!]!), ...MORE]
  const uses = choices.map(color => taken.filter(one => one === color).length)

  return choices[uses.indexOf(Math.min(...uses))]!
}

export const autoLook = (root: string): { color: string; glyph: string } => {
  const h = hash(root)

  return {
    color: COLORS[AUTO[h % AUTO.length] ?? 'teal'] ?? '#0a7c74',
    glyph: GLYPHS[(h >>> 8) % GLYPHS.length] ?? '◆',
  }
}

/** A typed color as the list spells it: lowercase, and a hex with its # in front. */
export const colorWord = (text: string): string => {
  const word = text.trim().toLowerCase()

  return /^[0-9a-f]{6}$/.test(word) ? `#${word}` : word
}

/** A typed color: a name from the list or a six-digit hex, with or without its #; undefined for anything else. */
export const typedColor = (text: string): string | undefined => parseColor(colorWord(text))

/** A saved color: a name from the list or a hex with its #, which is how one is always saved; undefined for anything else. */
export const parseColor = (text: string): string | undefined => {
  const word = text.trim().toLowerCase()

  if (/^#[0-9a-f]{6}$/.test(word)) {
    return word
  }

  return own(COLORS, word) ? COLORS[word] : undefined
}

// The longest emoji joins about ten code points. A letter can carry any number of marks, so there has to be an end.
const LONGEST_ICON = 16

// Something to see: a letter, number, sign or emoji, or one of a font's own characters, such as the Apple logo. The
// blanks that count as letters or signs, such as U+3164 and the empty braille cell, are left out.
const VISIBLE = /(?![\p{Default_Ignorable_Code_Point}\u2800])[\p{L}\p{N}\p{P}\p{S}\p{Co}\p{Extended_Pictographic}]/u

/** One visible character, which for an emoji such as 👩‍💻 can be several joined ones; undefined otherwise. */
export const parseGlyph = (text: string): string | undefined => {
  const word = text.trim()

  return VISIBLE.test(word) && [...word].length <= LONGEST_ICON && [...new Intl.Segmenter().segment(word)].length === 1 ? word : undefined
}

/** An icon as it was saved. Two characters, such as ab, could be saved before, so they still show. */
export const savedGlyph = (text: string): string | undefined => {
  const word = text.trim()

  return parseGlyph(word) ?? (VISIBLE.test(word) && [...word].length === 2 ? word : undefined)
}

export const statusText = (s: { status: string; waitingFor?: string }): string => {
  if (s.status === 'waiting') {
    const why = s.waitingFor ?? 'input needed'

    return why === 'input needed' ? 'needs your input' : why === 'permission prompt' ? 'needs your permission' : `needs you: ${why}`
  }

  return s.status === 'busy' ? 'working' : 'idle'
}

/** Whether a version such as "2.1.358" is this one or later. False for anything that isn't a version. */
export const isVersionFrom = (version: string, first: string): boolean => {
  const [have, want] = [version, first].map(text => /^(\d+)\.(\d+)\.(\d+)/.exec(text)?.slice(1).map(Number))

  if (have === undefined || want === undefined) {
    return false
  }
  const at = have.findIndex((part, index) => part !== want[index])

  return at === -1 || have[at]! > want[at]!
}

const MINUTE_MS = 60_000
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS

/** How long a status has lasted, in one unit, rounded down. Nothing when the start isn't known. */
export const elapsedText = (since: number | undefined, now: number): string | undefined => {
  if (typeof since !== 'number' || !Number.isFinite(since)) {
    return undefined
  }
  const ms = now - since

  if (ms < MINUTE_MS) {
    return 'just now'
  }

  return ms < HOUR_MS ? `${Math.floor(ms / MINUTE_MS)}m` : ms < DAY_MS ? `${Math.floor(ms / HOUR_MS)}h` : `${Math.floor(ms / DAY_MS)}d`
}

/** The same time said in full, for a screen reader: "5m" is "5 minutes". */
export const elapsedWords = (short: string): string =>
  short.replace(/^(\d+)([mhd])$/, (_, count: string, unit: 'm' | 'h' | 'd') => `${count} ${{ m: 'minute', h: 'hour', d: 'day' }[unit]}${count === '1' ? '' : 's'}`)

const toHsl = (hex: string): [number, number, number] => {
  const part = (at: number): number => parseInt(hex.slice(at, at + 2), 16) / 255
  const red = part(1)
  const green = part(3)
  const blue = part(5)
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const l = (max + min) / 2
  const d = max - min

  if (d === 0) {
    return [0, 0, l]
  }
  const s = d / (1 - Math.abs(2 * l - 1))
  const h = max === red ? ((green - blue) / d) % 6 : max === green ? (blue - red) / d + 2 : (red - green) / d + 4

  return [(h * 60 + 360) % 360, s, l]
}

const toHex = (h: number, s: number, l: number): `#${string}` => {
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - c / 2
  const [red, green, blue] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
  const part = (v: number): string => Math.round((v + m) * 255).toString(16).padStart(2, '0')

  return `#${part(red)}${part(green)}${part(blue)}`
}

/** A random color that reads well as an accent, at least 40 degrees of hue from `not`. */
export const surpriseColor = (not: string, random: () => number = Math.random): string => {
  const [avoid] = toHsl(not)
  let hue = random() * 360

  for (let tries = 0; tries < 8; tries += 1) {
    const gap = Math.abs(hue - avoid)

    if (Math.min(gap, 360 - gap) >= 40) {
      break
    }
    hue = (hue + 67) % 360
  }

  return toHex(hue, 0.55 + random() * 0.2, 0.4 + random() * 0.1)
}

/** How strongly two colors stand apart, from 1 (the same) to 21 (black on white). */
export const contrast = (a: string, b: string): number => {
  const light = (hex: string): number => {
    const [red, green, blue] = [1, 3, 5].map(at => {
      const part = parseInt(hex.slice(at, at + 2), 16) / 255

      return part > 0.04045 ? ((part + 0.055) / 1.055) ** 2.4 : part / 12.92
    }) as [number, number, number]

    return 0.2126 * red + 0.7152 * green + 0.0722 * blue
  }
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x) as [number, number]

  return (hi + 0.05) / (lo + 0.05)
}

/** The app's page in each mode, as colors are measured against it. The dark one is lighter than the app's own, to be safe. */
export const PAGES = { light: '#f9f9f7', dark: '#2a2a28' } as const

// Closer to the page than this, a color nearly disappears into it. Higher would ask about most colors: no color reads well
// as words in both modes, and words get a lighter or darker shade anyway.
const GONE_BELOW = 1.5

/** The mode in which a color nearly disappears into the page, such as yellow in light mode. It can't do so in both. */
export const goneIn = (hex: string): keyof typeof PAGES | undefined =>
  (['light', 'dark'] as const).find(mode => contrast(hex, PAGES[mode]) < GONE_BELOW)

// OKLab: lightness, then two parts for the hue. Equal steps in it look equal, so the nearest color there looks nearest.
export const toLab = (hex: string): [number, number, number] => {
  const [r, g, b] = [1, 3, 5].map(at => {
    const part = parseInt(hex.slice(at, at + 2), 16) / 255

    return part > 0.04045 ? ((part + 0.055) / 1.055) ** 2.4 : part / 12.92
  }) as [number, number, number]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)

  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}

/** Undefined for a color no screen can show. */
const fromLab = (light: number, a: number, b: number): string | undefined => {
  const l = (light + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (light - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (light - 0.0894841775 * a - 1.291485548 * b) ** 3
  const parts = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]

  if (parts.some(part => part < -0.0001 || part > 1.0001)) {
    return undefined
  }

  return `#${parts.map(part => {
    const v = Math.min(1, Math.max(0, part))

    return Math.round((v > 0.0031308 ? 1.055 * v ** (1 / 2.4) - 0.055 : 12.92 * v) * 255).toString(16).padStart(2, '0')
  }).join('')}`
}

/** The color that looks closest to this one and shows in both modes. The hue stays: yellow gets a darker yellow, never orange. */
export const closest = (hex: string): string => {
  if (goneIn(hex) === undefined) {
    return hex
  }
  const [light, a, b] = toLab(hex)
  let best = hex
  let least = Infinity

  for (let step = 0; step <= 200; step += 1) {
    for (let part = 20; part >= 0; part -= 1) {
      const [l, x, y] = [step / 200, (a * part) / 20, (b * part) / 20]
      const far = Math.hypot(l - light, x - a, y - b)
      const made = far < least ? fromLab(l, x, y) : undefined

      if (made !== undefined && goneIn(made) === undefined) {
        best = made
        least = far
      }
    }
  }

  return best
}

/** One color, made to read in both modes: how it looks in each, and the color to lay over the app's own text to get there. */
export type Shades = { light: `#${string}`; dark: `#${string}`; over: `#${string}` }

// The goal for words, and what is behind them where they are hardest to read: the band, measured in the desktop app. It is
// darker than the page in light mode (#fcfcfb) and lighter in dark mode (#151515), so words that read here read on both.
const WORDS_BAR = 4.5
const WORDS_ON = { light: '#f0f0ef', dark: '#212121' } as const
// The app's own text color on those pages: near black, and near white.
const APP_TEXT = { light: [25, 25, 25], dark: [239, 239, 239] } as const
const made = new Map<string, Shades>()

/**
 * The shades a color takes as words the mod draws: darker in light mode, lighter in dark mode. Such words get one color for
 * both modes, and the mod is never told the mode. So they are drawn twice in one spot: in the app's text color, which is dark
 * in light mode and light in dark mode, and over it in `over`, which lets a little of that through. These shades are what
 * comes out. Where the color reads in a mode it stays as near as the other mode allows: a strong yellow is paler in dark mode.
 */
export const shadesOf = (hex: string): Shades => {
  const known = made.get(hex)

  if (known !== undefined) {
    return known
  }
  const color = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16))
  const write = (parts: number[]): `#${string}` => `#${parts.map(part => Math.round(part).toString(16).padStart(2, '0')).join('')}`
  // Black and white over each other, for want of anything closer.
  let best: Shades = { light: '#191919', dark: '#efefef', over: `${write(color)}00` }

  // From the least of the app's text that is enough, so the color stays as near as it can to the one chosen.
  for (let alpha = 255, isFound = false; alpha >= 0 && !isFound; alpha -= 1) {
    const through = 1 - alpha / 255
    let least = Infinity

    // Which mode keeps the color as it is: light at 0, dark at 1, and some of each between.
    for (let step = 0; step <= 10; step += 1) {
      const top = color.map((part, at) => {
        const app = APP_TEXT.light[at]! + (step / 10) * (APP_TEXT.dark[at]! - APP_TEXT.light[at]!)

        return alpha === 0 ? part : Math.round(Math.min(255, Math.max(0, (part - through * app) / (1 - through))))
      })
      const [light, dark] = [APP_TEXT.light, APP_TEXT.dark].map(app => top.map((part, at) => (1 - through) * part + through * app[at]!)) as [number[], number[]]
      const off = Math.min(...[light, dark].map(shade => shade.reduce((sum, part, at) => sum + Math.abs(part - color[at]!), 0)))

      if (off < least && contrast(write(light), WORDS_ON.light) >= WORDS_BAR && contrast(write(dark), WORDS_ON.dark) >= WORDS_BAR) {
        best = { light: write(light), dark: write(dark), over: `${write(top)}${alpha.toString(16).padStart(2, '0')}` }
        least = off
        isFound = true
      }
    }
  }
  made.set(hex, best)

  return best
}

/** The shades for words the theme colors, which can hold any color for each mode: the color itself where it reads. */
export const linkShades = (hex: string): { light: string; dark: string } => {
  const { light, dark } = shadesOf(hex)
  const reads = (page: string): boolean => contrast(hex, page) >= WORDS_BAR

  return { light: reads(WORDS_ON.light) ? hex : light, dark: reads(WORDS_ON.dark) ? hex : dark }
}

// How far apart a color's strongest and weakest parts are, from 0 to 1. Below this it looks gray, and its hue means little.
const GRAY_BELOW = 0.06
// A color less saturated than this, such as slate, gets tints as much quieter: at full strength slate's would be blue's.
const DULL_BELOW = 0.4

/** The color's hue at a saturation and lightness of your choosing: how a tint is made. A gray has no hue, so its tint is gray too. */
export const tone = (hex: string, s: number, l: number): `#${string}` => {
  const [hue, own, light] = toHsl(hex)
  const chroma = own * (1 - Math.abs(2 * light - 1))

  return toHex(hue, s * Math.min(1, chroma / GRAY_BELOW, own / DULL_BELOW), l)
}

/** The places Peacock can show a project's color. Accent, band, icon and border are on by default. */
export const PLACES = {
  accent: 'the app accent: links, buttons, highlights and slash commands',
  band: 'the row above the prompt: icon, project name, status and the color\'s hex value',
  icon: 'the project\'s icon, in the band',
  messages: 'your own message bubbles in the chat',
  border: 'a line in the project\'s color around the band and around your own message bubbles',
  headings: 'headings inside Claude\'s replies: your color where it can be read, and a lighter or darker shade of it where it can\'t',
  tools: 'the rows for tool calls, such as reading a file or running a command: your color where it can be read, and a lighter or darker shade of it where it can\'t',
  backdrop: 'a scene behind the conversation in the project\'s color, in the desktop app; /peacock backdrop picks the scene and strength',
  pet: 'a pet beside the message box, on any backdrop or none, in the desktop app; /peacock pet picks which',
  nudges: 'a card above the message box when another session needs you, with its project\'s pet: see what it needs, open it or hide the card',
} as const

export type Place = keyof typeof PLACES

/** The places a new install starts with. They are saved the first time it runs. */
export const DEFAULT_PLACES: Place[] = ['accent', 'band', 'icon', 'border']

/** The places that are on where none are saved: for someone who never changed them before border was on by default, and in the cloud. */
export const UNSAVED_PLACES: Place[] = ['accent', 'band', 'icon']

export const isPlace = (word: string): word is Place => own(PLACES, word)

/** The place a typed word names, in the singular or the plural and in any capitals: icon and icons, message and messages. */
export function placeOf(typed: string): Place | undefined {
  const word = typed.toLowerCase()

  return [word, `${word}s`, word.replace(/s$/, '')].find(isPlace)
}

/** How many single-letter edits turn one word into the other. */
const editsBetween = (a: string, b: string): number => {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const below = [i]
    for (let j = 1; j <= b.length; j++) {
      below[j] = Math.min(row[j]! + 1, below[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    row = below
  }

  return row[b.length]!
}

/** The option a mistyped word most likely meant: one it starts, or one a letter away (two for longer words). Undefined when nothing is close. */
export function nearest(typed: string, options: readonly string[]): string | undefined {
  const word = typed.trim().toLowerCase()

  if (word.length < 2) {
    return undefined
  }
  const starts = options.filter(option => option.startsWith(word))

  if (starts.length === 1) {
    return starts[0]
  }
  const close = options
    .map(option => ({ option, edits: editsBetween(word, option) }))
    .filter(({ option, edits }) => edits <= (Math.min(word.length, option.length) < 5 ? 1 : 2))
    .sort((a, b) => a.edits - b.edits)

  return close.length > 0 && close[0]!.edits < (close[1]?.edits ?? Infinity) ? close[0]!.option : undefined
}

/**
 * A model's name as people say it: "claude-opus-5-6[1m]" is "Opus 5.6". One that isn't written that way is given back as it is.
 */
export function modelName(id: string): string {
  const found = /(?:^|[./])claude-([a-z]+)-(\d{1,2})(?:-(\d{1,2}))?(?=$|[-@:[])/i.exec(id)
  // The older order, as in claude-3-5-sonnet-20241022.
  const older = /(?:^|[./])claude-(\d{1,2})(?:-(\d{1,2}))?-([a-z]+)(?=$|[-@:[])/i.exec(id)
  const [family, major, minor] = found !== null ? [found[1]!, found[2]!, found[3]] : older !== null ? [older[3]!, older[1]!, older[2]] : []

  return family === undefined ? id : `${family.charAt(0).toUpperCase()}${family.slice(1).toLowerCase()} ${major}${minor === undefined ? '' : `.${minor}`}`
}

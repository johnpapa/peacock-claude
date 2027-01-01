import { COLORS, tone } from './identity'

// The backdrop: a scene drawn behind the conversation in the project's color, in the desktop app, and the pet that can
// sit on it. Each has its own strength, and either can show without the other.
// Each scene is one SVG built from the color and a strength, the same for light and dark mode: the ground and
// the strength of the shapes switch with the app's mode inside the SVG itself.

export const SCENES = {
  bubbles: 'a few bubbles floating up at the open sides',
  firefly: 'fireflies with glowing tails, the boldest',
  snowflakes: 'snowflakes drifting down at the open sides',
} as const

export type Scene = keyof typeof SCENES

export const PETS = {
  cat: 'a kitten sitting above the message box, flicking its tail, blinking slowly and twitching an ear',
  dog: 'a Cavapoo puppy lying down, lifting its head and wagging its tail',
  penguin: 'a penguin chick, waddling, flapping its wings and tipping its head',
  redpanda: 'a red panda napping under its striped tail, waking to look around',
} as const

export type Pet = keyof typeof PETS

// A pet's name in a sentence. Commands and the theme's name need one word.
export const petLabel = (name: Pet): string => (name === 'redpanda' ? 'red panda' : name)

export const STRENGTHS = {
  soft: 'barely there',
  medium: 'easy to see',
  bold: 'strong',
} as const

export type Strength = keyof typeof STRENGTHS

// Scenes there once were. A project that has one saved shows no backdrop until the person picks another.
export const GONE_SCENES: readonly string[] = ['waves', 'aurora']
export const DEFAULT_STRENGTH: Strength = 'soft'
// A pet sits beside the text, not behind it, so it starts strong. At soft it looks faded.
export const DEFAULT_PET_STRENGTH: Strength = 'bold'
// The color of a pet in a project that has none.
export const PLAIN_PET: string = COLORS.cyan!

export const isPet = (word: string): word is Pet => Object.prototype.hasOwnProperty.call(PETS, word)
export const isScene = (word: string): word is Scene => Object.prototype.hasOwnProperty.call(SCENES, word)
export const isStrength = (word: string): word is Strength => Object.prototype.hasOwnProperty.call(STRENGTHS, word)

// How much stronger each level draws the shapes than soft.
const GAIN: Record<Strength, number> = { soft: 1, medium: 1.7, bold: 2.6 }

// How lightly the app frosts its panels over the scene. Soft keeps the app's own glass, for the most readable text;
// medium and bold frost less, so the scene shows through the sidebar and the conversation; bold, unblurred, behind a light tint.
export const GLASS: Record<Strength, { blur: number; opacity: number } | undefined> = {
  soft: undefined,
  medium: { blur: 6, opacity: 0.5 },
  bold: { blur: 0, opacity: 0.4 },
}

// The app's own frost, where a level names none.
const APP_FROST = 0.6

const groundOf = (color: string): { light: string; dark: string } => ({ light: tone(color, 0.12, 0.965), dark: tone(color, 0.14, 0.085) })

// The color of the conversation's page over a scene, in each mode: the page's own, frosted over the scene's ground.
// A pet by itself draws no ground, so the page keeps its color.
export function pageOver(page: { light: string; dark: string }, color: string, scenery?: { strength: Strength }): { light: `#${string}`; dark: `#${string}` } {
  const frost = scenery === undefined ? 1 : (GLASS[scenery.strength]?.opacity ?? APP_FROST)
  const ground = groundOf(color)
  const blend = (over: string, under: string): `#${string}` =>
    `#${[1, 3, 5].map(at => Math.round(parseInt(over.slice(at, at + 2), 16) * frost + parseInt(under.slice(at, at + 2), 16) * (1 - frost)).toString(16).padStart(2, '0')).join('')}`

  return { light: blend(page.light, ground.light), dark: blend(page.dark, ground.dark) }
}

export type Scenery = { scene: Scene; strength: Strength }
export type Guest = { pet: Pet; strength: Strength }
// What is drawn behind the conversation: a scene, a pet, or a pet on a scene.
export type Drawn = { scenery?: Scenery; guest?: Guest; color: string }

// The name the theme carries for it: letters, digits and dashes only, so the color goes without its #. At most 64 characters.
// peacock-bubbles-soft-0a7c74, peacock-dog-bold-0a7c74 or peacock-bubbles-soft-dog-bold-0a7c74.
export const sceneName = ({ scenery, guest, color }: Drawn): string =>
  ['peacock', ...(scenery === undefined ? [] : [scenery.scene, scenery.strength]), ...(guest === undefined ? [] : [guest.pet, guest.strength]), color.replace('#', '').toLowerCase()].join('-')

export function parseSceneName(name: string): Drawn | undefined {
  const found = /^peacock-((?:[a-z]+-[a-z]+-){1,2})([0-9a-f]{6})$/.exec(name)

  if (found === null) {
    return undefined
  }
  const [first = '', level = '', second, petLevel = ''] = found[1]!.slice(0, -1).split('-')
  const color = `#${found[2]}`

  if (!isStrength(level)) {
    return undefined
  }
  if (second === undefined) {
    return isPet(first) ? { guest: { pet: first, strength: level }, color } : isScene(first) ? { scenery: { scene: first, strength: level }, color } : undefined
  }

  return isScene(first) && isPet(second) && isStrength(petLevel) ? { scenery: { scene: first, strength: level }, guest: { pet: second, strength: petLevel }, color } : undefined
}

// For someone who asked for less motion: these parts stop at the drawing's first frame. That frame, and not
// `animation:none`, because some parts only look right in it: without it the bubbles all lie at the bottom of the window,
// and the red panda has its eyes open and shut at once. The mark makes it win over a rule for a part inside a part.
const still = (parts: string): string => `@media (prefers-reduced-motion: reduce){${parts}{animation-play-state:paused!important}}`

const num = (value: number): string => (Math.round(value * 1000) / 1000).toString()

// An opacity for the light and the dark mode. A light page needs a little more to show the same amount of color.
const pair = (base: number, gain: number): { light: string; dark: string } => ({ light: num(Math.min(base * gain * 1.25, 0.9)), dark: num(Math.min(base * gain, 0.9)) })

// Where a shape can sit depends on who cuts the scene. In an ordinary session it fills the window, so the shapes keep to
// the open sides, clear of the band and the message box. In a project thread the app draws the scene about 404 points
// wider than the thread, centers it and cuts off its sides, so there the shapes sit further in, with a few in the middle
// for a narrow thread. A project thread draws no band. `isThread` picks between the two.
function bubbles(c: string, gain: number, isThread: boolean): { css: string; body: string } {
  // Most at the open sides of the text, a few in the middle.
  const spots: [number, number, number, number][] = isThread ? [
    [240, 900, 14, 0], [300, 960, 9, 6], [265, 1000, 20, 12], [340, 940, 7, 19], [225, 980, 11, 25],
    [1290, 920, 16, 3], [1350, 980, 10, 9], [1260, 1000, 22, 15], [1330, 960, 8, 21], [1375, 940, 13, 27],
    [520, 1000, 9, 8], [640, 960, 11, 30], [820, 1000, 12, 17], [960, 980, 10, 4], [1120, 1000, 8, 24],
  ] : [
    [40, 900, 14, 0], [90, 960, 9, 6], [60, 1000, 20, 12], [130, 940, 7, 19], [30, 980, 11, 25],
    [1500, 920, 16, 3], [1560, 980, 10, 9], [1470, 1000, 22, 15], [1540, 960, 8, 21], [1580, 940, 13, 27],
    [520, 1000, 9, 8], [820, 1000, 12, 17], [1120, 1000, 8, 24],
  ]
  const o = pair(0.32, gain)
  const fill = pair(0.06, gain)
  const css = `.b{fill:${c};fill-opacity:${fill.light};stroke:${c};stroke-opacity:${o.light};stroke-width:2;animation:rise 36s linear infinite}@media (prefers-color-scheme: dark){.b{fill-opacity:${fill.dark};stroke-opacity:${o.dark}}}@keyframes rise{from{transform:translateY(0);opacity:0}10%{opacity:1}85%{opacity:1}to{transform:translateY(-900px);opacity:0}}${still('.b')}`
  const body = spots.map(([x, y, r, delay]) => `<circle class="b" cx="${x}" cy="${y}" r="${r}" style="animation-delay:-${delay}s"/>`).join('')

  return { css, body }
}

// One firefly: glass wings, a dark body, and a tail lit in the project's color.
const bug = (x: number, y: number, scale: number, turn: number, c: string, extra: string): string =>
  `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${scale})"${extra}>` +
  `<circle class="lit" cx="0" cy="10" r="30" fill="url(#bloom)"/>` +
  `<g filter="url(#soft)" stroke="${c}" stroke-opacity="0.45" stroke-width="0.6"><path d="M-1 -4 C -14 -16, -22 -6, -18 2 C -14 8, -6 4, -1 -2 Z" fill="url(#wing)"/><path d="M1 -4 C 14 -16, 22 -6, 18 2 C 14 8, 6 4, 1 -2 Z" fill="url(#wing)"/></g>` +
  `<path d="M-3 -2 l-6 5 M-3 1 l-6 6 M3 -2 l6 5 M3 1 l6 6 M-1 -13 C -4 -18, -7 -19, -9 -18 M1 -13 C 4 -18, 7 -19, 9 -18" stroke="#2b3433" stroke-width="0.7" fill="none"/>` +
  `<path d="M0 -9 C -4 -9, -4 4, -3 6 L 3 6 C 4 4, 4 -9, 0 -9 Z" fill="#3a4442"/><circle cx="0" cy="-11" r="2.4" fill="#252c2b"/>` +
  `<ellipse cx="0" cy="10" rx="3.8" ry="5" fill="${c}"/><ellipse class="lit" cx="0" cy="11" rx="2.1" ry="3" fill="#f2fffd"/></g>`

function firefly(c: string, gain: number, isThread: boolean, hasPet: boolean): { css: string; body: string } {
  // The big one flies low on the right, which is where a pet sits, so with a pet on it flies higher.
  const low = hasPet ? 470 : 760
  const glow = num(Math.min(0.45 * gain, 1))
  const css =
    `.ff{animation:hover 14s ease-in-out infinite alternate}.ff2{animation-duration:19s}.ff3{animation-duration:23s}` +
    `.lit{opacity:${glow};animation:flash 4.5s ease-in-out infinite}.ff2 .lit{animation-delay:-1.6s}.ff3 .lit{animation-delay:-3.1s}` +
    `.far{opacity:0.6}` +
    `@keyframes hover{from{transform:translate(0,0)}50%{transform:translate(-24px,-14px)}to{transform:translate(12px,-26px)}}` +
    `@keyframes flash{0%{opacity:${glow}}40%{opacity:${glow}}55%{opacity:0.15}70%{opacity:${glow}}100%{opacity:${glow}}}` +
    still('.ff,.lit')
  const body =
    `<defs><radialGradient id="bloom"><stop offset="0" stop-color="#eafffb" stop-opacity="0.95"/><stop offset="0.18" stop-color="${c}" stop-opacity="0.8"/><stop offset="0.5" stop-color="${c}" stop-opacity="0.22"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="wing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6f5f3" stop-opacity="0.55"/><stop offset="1" stop-color="#9fd8d1" stop-opacity="0.12"/></linearGradient>` +
    `<filter id="soft"><feGaussianBlur stdDeviation="0.6"/></filter><filter id="far"><feGaussianBlur stdDeviation="2.2"/></filter></defs>` +
    (isThread
      ? `<g class="ff">${bug(1310, low, 2.4, -18, c, '')}</g>` +
        `<g class="ff ff2 far" filter="url(#far)">${bug(290, 700, 1.4, 30, c, '')}</g>` +
        `<g class="ff ff3 far" filter="url(#far)">${bug(1330, 260, 1.2, -40, c, '')}</g>` +
        // Two in the middle, for a narrow thread.
        `<g class="ff ff2 far" filter="url(#far)">${bug(960, 330, 1.4, 24, c, '')}</g>` +
        `<g class="ff ff3 far" filter="url(#far)">${bug(650, 560, 1.2, -28, c, '')}</g>`
      : `<g class="ff">${bug(1440, low, 2.4, -18, c, '')}</g>` +
        `<g class="ff ff2 far" filter="url(#far)">${bug(260, 700, 1.4, 30, c, '')}</g>` +
        `<g class="ff ff3 far" filter="url(#far)">${bug(1500, 260, 1.2, -40, c, '')}</g>`)

  return { css, body }
}

// A snowflake's six arms, reaching 10 from its middle, as one path: branches on a big one, none on a small one.
const flake = (hasBranches: boolean): string =>
  [0, 60, 120, 180, 240, 300]
    .map(turn => {
      const angle = (turn * Math.PI) / 180
      const at = (x: number, y: number): string => `${Math.round((x * Math.cos(angle) - y * Math.sin(angle)) * 10) / 10} ${Math.round((x * Math.sin(angle) + y * Math.cos(angle)) * 10) / 10}`
      const branches = hasBranches ? `M${at(-3, -9)}L${at(0, -6.4)}L${at(3, -9)}M${at(-2, -5.2)}L${at(0, -3.4)}L${at(2, -5.2)}` : ''

      return `M0 0L${at(0, -10)}${branches}`
    })
    .join('')
const FLAKE = { big: flake(true), small: flake(false) }

function snowflakes(c: string, gain: number, isThread: boolean): { css: string; body: string } {
  // Most at the open sides of the text, a few small ones in the middle. Each is x, y, size and seconds to fall: the
  // big ones look nearer, so they fall faster. The y is where it is when the scene opens, and where it stays with
  // reduced motion on.
  const spots: [number, number, number, number][] = isThread ? [
    [265, 130, 15, 44], [330, 330, 8, 62], [300, 520, 20, 36], [355, 690, 10, 56], [240, 850, 13, 48],
    [1330, 70, 9, 58], [1305, 230, 19, 38], [1345, 420, 13, 47], [1250, 590, 8, 64], [1360, 760, 16, 42], [1275, 930, 10, 54],
    [480, 180, 7, 66], [640, 620, 9, 60], [790, 340, 7, 68], [940, 800, 8, 63], [1100, 480, 7, 66],
  ] : [
    [60, 130, 15, 44], [130, 330, 8, 62], [95, 520, 20, 36], [160, 690, 10, 56], [30, 850, 13, 48],
    [1580, 70, 9, 58], [1490, 230, 19, 38], [1530, 420, 13, 47], [1420, 590, 8, 64], [1560, 760, 16, 42], [1450, 930, 10, 54],
    // Two in the gap between the list of sessions and the text.
    [310, 450, 12, 50], [390, 790, 8, 60],
    [480, 180, 7, 66], [790, 620, 8, 60], [1100, 380, 7, 68],
  ]
  const o = pair(0.42, gain)
  const css =
    `.s{fill:none;stroke:${c};stroke-linecap:round;stroke-linejoin:round;stroke-opacity:${o.light}}@media (prefers-color-scheme: dark){.s{stroke-opacity:${o.dark}}}` +
    `.fall{animation:fall 40s linear infinite}@keyframes fall{from{transform:translateY(-40px)}to{transform:translateY(1040px)}}` +
    `.drift{animation:drift 9s ease-in-out infinite alternate}@keyframes drift{from{transform:translateX(-16px) rotate(-35deg)}to{transform:translateX(16px) rotate(35deg)}}` +
    `@media (prefers-reduced-motion: reduce){.fall,.drift{animation:none}}`
  const body = spots
    .map(([x, y, size, fall], n) => {
      const isBig = size > 9
      const start = num((-fall * (y + 40)) / 1080)

      return (
        `<g transform="translate(${x} 0)"><g class="fall" style="transform:translateY(${y}px);animation-duration:${fall}s;animation-delay:${start}s">` +
        `<g class="drift" style="animation-delay:-${(n * 5) % 18}s"><path class="s" transform="scale(${size / 10})" stroke-width="${num(isBig ? 1.1 : 1.6)}" d="${isBig ? FLAKE.big : FLAKE.small}"/></g></g></g>`
      )
    })
    .join('')

  return { css, body }
}

// The pets are drawn in the project's color, with their details (eyes, muzzle, bib, inner ears) and the thin lines
// that part the ears and paws from the body cut out in the page's color. In dark mode the details turn light instead,
// so the faces still read.
//
// A pet sits at the right, just above the message box, at a fixed size and a fixed distance from the scene's right edge,
// both in points, so it lands in the same clear spot in any window, until the app says how wide the chat is. A project thread cuts about 202 points off each side
// at any width (measured in threads 678 to 1178 points wide), so there it sits a little further in than that. `view` is
// the box around the drawing, and `width` how wide it draws.
const ABOVE = 150
// Where a pet goes in an ordinary session, in points. The app frosts the chat itself, so a pet behind it would be a
// blur: it sits just right of the message box. `right` is how far its left edge is from the window's right edge, which
// holds whatever is open at the left. `isAway` draws no pet: a small one is in the band. With nothing measured yet, it
// sits near the window's right edge. `left` is for when a side panel may be open that nothing told of: how far the
// pet's left edge is from the left edge of the chat's part of the window, and `pane` how wide that part is.
export type Spot = { right?: number; left?: number; pane?: number; isAway?: true }
// The widths the pets draw at, so the hooks can tell whether one fits beside the message box.
export const PET_WIDTH = { cat: 88, dog: 130, penguin: 95, redpanda: 140 } as const
export const PET_EDGE = 12
const EDGE = 20
const THREAD_EDGE = 214
// The list of sessions at the window's left, in points, and how much wider than the chat's part the window is from
// which more than the list must be open. Only the drawing knows how wide the window is. Up to that much it takes the
// rest to be the list, which a pet placed from the right doesn't need to know. Past it, one of the app's own panels is
// open at the right, so the pet is placed from the left, past the list.
export const SIDEBAR = 254
export const MORE_THAN_LIST = 480
// The app's own page, measured in the app in dark mode; the light one is close to the app's.
const APP_PAGE = { light: '#faf9f5', dark: '#151515' }
function pet(c: string, gain: number, isThread: boolean, spot: Spot, isAlone: boolean, css: string, drawing: string, view: string, full: number): { css: string; body: string; corner: true; alone: string } {
  const [vx, vy, vw, vh] = view.split(' ').map(Number) as [number, number, number, number]
  const right = isThread ? undefined : spot.right
  const width = full
  const scale = width / vw
  const up = `${num(-ABOVE - vh * scale)}) scale(${num(scale)}) translate(${-vx} ${-vy})`
  const body =
    !isThread && spot.isAway
      ? ''
      : `<svg x="100%" y="100%" overflow="visible"><g class="sb"><g transform="translate(${num(-(right ?? (isThread ? THREAD_EDGE : EDGE) + width))} ${up}">${drawing}</g></g></svg>`
  const shift =
    right === undefined || spot.left === undefined || spot.pane === undefined
      ? ''
      : `@media (min-width:${spot.pane + MORE_THAN_LIST}px){.sb{transform:translateX(calc(${num(SIDEBAR + spot.left + right)}px - 100vw))}}`

  const o = pair(0.36, gain)
  // The thin lines that part the ears and paws take the color of the page behind the pet: a scene's tinted ground,
  // or the app's own page when the pet is by itself.
  const page = isAlone ? APP_PAGE : { light: tone(c, 0.12, 0.965), dark: tone(c, 0.14, 0.085) }

  return {
    css:
      `.p{opacity:${o.light}}.p .f{fill:${c}}.p .cs{fill:none;stroke:${c};stroke-linecap:round;stroke-linejoin:round}` +
      `.k{fill:${page.light}}.ks{fill:none;stroke:${page.light};stroke-linecap:round;stroke-linejoin:round}.ol{stroke:${page.light};stroke-width:7;paint-order:stroke;stroke-linejoin:round}.kl{fill:none;stroke:${page.light}}` +
      `@media (prefers-color-scheme: dark){.p{opacity:${num(Math.min(0.36 * gain * 1.5, 0.92))}}.k{fill:${tone(c, 0.2, 0.92)}}.kl{stroke:${tone(c, 0.2, 0.92)}}.ks,.ol{stroke:${page.dark}}}` +
      `.eyes{transform-box:fill-box;transform-origin:center;animation:blink 6s infinite}` +
      `@keyframes blink{0%,93%,100%{transform:scaleY(1)}96%{transform:scaleY(0.08)}}` +
      shift +
      css +
      // Every moving part of a pet is inside .p.
      still('.p *'),
    body,
    corner: true,
    alone: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vx - 12} ${vy - 12} ${vw + 24} ${vh + 24}">${drawing}</svg>`,
  }
}

// An eye: the white, the pupil in the color, and two highlights. It blinks.
const eye = (x: number, y: number, rx: number, ry: number, r: number, style = ''): string =>
  `<g class="eyes"${style}><ellipse class="k" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>` +
  `<ellipse class="f" cx="${x + 2}" cy="${y + 3}" rx="${r}" ry="${num(r * 1.3)}"/>` +
  `<circle class="k" cx="${x - 4}" cy="${y - 6}" r="${num(r * 0.45)}"/><circle class="k" cx="${x + 6}" cy="${y + 8}" r="${num(r * 0.2)}"/></g>`

function cat(c: string, gain: number, isThread: boolean, spot: Spot, isAlone: boolean): { css: string; body: string; alone: string } {
  // A kitten sitting and facing us: tall ears, big eyes, whiskers, a bib and toes.
  // Every few seconds its tail flicks, it blinks slowly, or one ear twitches, with a rest between. The gaps are uneven and
  // the three run at their own pace, so it doesn't look like a loop.
  const css =
    `.swish{animation:swish 13s ease-in-out infinite}` +
    `@keyframes swish{0%,8%{transform:rotate(0)}13%{transform:rotate(-13deg)}18%{transform:rotate(9deg)}23%{transform:rotate(-7deg)}29%,55%{transform:rotate(0)}60%{transform:rotate(11deg)}66%{transform:rotate(-12deg)}72%,100%{transform:rotate(0)}}` +
    `.cat .eyes{animation:drowse 9s ease-in-out infinite}` +
    `@keyframes drowse{0%,40%{transform:scaleY(1)}43%,45%{transform:scaleY(0.08)}48.5%,88%{transform:scaleY(1)}90%{transform:scaleY(0.08)}92%,100%{transform:scaleY(1)}}` +
    `.ear{animation:ear 11s ease-in-out infinite}` +
    `@keyframes ear{0%,70%,76%,100%{transform:rotate(0)}71.5%{transform:rotate(11deg)}73%{transform:rotate(-3deg)}74.5%{transform:rotate(8deg)}}`
  const body =
    `<g class="p cat">` +
    `<g class="swish" style="transform-origin:280px 372px"><path class="cs" stroke-width="30" d="M270 372 C 345 372 368 300 336 248 C 320 222 334 198 352 210"/></g>` +
    `<path class="f" d="M118 392 C 98 330 108 258 150 218 L 250 218 C 292 258 302 330 282 392 Z"/>` +
    `<path class="k" d="M168 228 C 184 262 216 262 232 228 C 230 286 214 318 200 330 C 186 318 170 286 168 228 Z"/>` +
    `<path class="ks" stroke-width="4" d="M182 300 L 180 372 M 218 300 L 220 372"/>` +
    `<ellipse class="f" cx="168" cy="386" rx="32" ry="17"/><ellipse class="f" cx="232" cy="386" rx="32" ry="17"/>` +
    `<path class="ks" stroke-width="3.5" d="M158 380 L 158 395 M 170 380 L 170 396 M 182 382 L 182 395 M 222 382 L 222 395 M 234 380 L 234 396 M 246 380 L 246 395"/>` +
    `<path class="f" d="M120 124 L 112 36 L 178 90 Z"/><path class="k" d="M130 110 L 126 60 L 164 92 Z"/>` +
    `<g class="ear" style="transform-origin:252px 112px"><path class="f" d="M280 124 L 288 36 L 222 90 Z"/><path class="k" d="M270 110 L 274 60 L 236 92 Z"/></g>` +
    `<ellipse class="f" cx="200" cy="158" rx="96" ry="80"/>` +
    `<path class="f" d="M108 170 L 96 182 L 112 186 L 102 200 L 120 198 Z"/><path class="f" d="M292 170 L 304 182 L 288 186 L 298 200 L 280 198 Z"/>` +
    eye(162, 152, 22, 25, 12) + eye(238, 152, 22, 25, 12) +
    `<ellipse class="k" cx="200" cy="202" rx="36" ry="22"/><path class="f" d="M188 190 L 212 190 L 200 202 Z"/>` +
    `<path class="cs" stroke-width="3" d="M200 202 C 196 212 186 214 181 207 M 200 202 C 204 212 214 214 219 207"/>` +
    `<path class="ks" stroke-width="3" d="M160 200 L 112 192 M 160 208 L 114 214 M 240 200 L 288 192 M 240 208 L 286 214"/>` +
    `</g>`

  return pet(c, gain, isThread, spot, isAlone, css, body, '90 30 290 375', PET_WIDTH.cat)
}

function dog(c: string, gain: number, isThread: boolean, spot: Spot, isAlone: boolean): { css: string; body: string; alone: string } {
  // A Cavapoo puppy lying down and facing us: long wavy ears, big eyes, a round muzzle and a
  // tongue. It rests its chin on its paws, lifts its head and tilts it, then rests again. Its tail wags in short bursts, with uneven rests between.
  const css =
    `.wag{animation:wag 11s ease-in-out infinite}` +
    `@keyframes wag{0%,10%{transform:rotate(0)}13%{transform:rotate(-16deg)}16%{transform:rotate(14deg)}19%{transform:rotate(-16deg)}22%{transform:rotate(14deg)}25%,47%{transform:rotate(0)}50%{transform:rotate(-16deg)}53%{transform:rotate(14deg)}56%{transform:rotate(-12deg)}59%,78%{transform:rotate(0)}81%{transform:rotate(-16deg)}84%{transform:rotate(14deg)}87%{transform:rotate(-10deg)}90%,100%{transform:rotate(0)}}` +
    `.lift{animation:lift 11.5s ease-in-out infinite}` +
    `@keyframes lift{0%,28%{transform:translateY(46px)}38%,50%{transform:none}58%,68%{transform:rotate(-7deg)}76%,84%{transform:none}94%,100%{transform:translateY(46px)}}`
  // One ear, drawn for the left side and mirrored for the right.
  const ear = (side: -1 | 1): string => {
    const x = (at: number): number => 200 + side * (200 - at)

    return (
      `<path class="f ol" d="M${x(140)} 204 C ${x(100)} 210 ${x(86)} 280 ${x(92)} 330 C ${x(86)} 344 ${x(96)} 356 ${x(106)} 352 ` +
      `C ${x(108)} 366 ${x(124)} 372 ${x(132)} 362 C ${x(142)} 372 ${x(156)} 362 ${x(152)} 348 C ${x(158)} 310 ${x(158)} 250 ${x(146)} 208 Z"/>` +
      `<path class="ks" stroke-width="2.5" d="M${x(104)} 300 C ${x(110)} 312 ${x(110)} 322 ${x(106)} 334 M ${x(122)} 300 C ${x(128)} 314 ${x(128)} 326 ${x(124)} 340"/>`
    )
  }
  const body =
    `<g class="p">` +
    `<g class="wag" style="transform-origin:372px 312px"><path class="cs" stroke-width="26" d="M368 314 C 410 286 420 250 402 222"/><circle class="f" cx="402" cy="218" r="18"/><circle class="f" cx="414" cy="234" r="13"/></g>` +
    `<ellipse class="f" cx="290" cy="338" rx="112" ry="52"/>` +
    `<path class="f" d="M96 394 C 86 342 116 300 156 290 L 244 290 C 284 300 312 342 302 394 Z"/>` +
    `<path class="k" d="M172 300 C 186 326 214 326 228 300 C 226 336 212 356 200 362 C 188 356 174 336 172 300 Z"/>` +
    `<path class="ks" stroke-width="4" d="M160 330 L 154 376 M 240 330 L 246 376"/>` +
    `<ellipse class="f ol" cx="148" cy="384" rx="44" ry="18"/><ellipse class="f ol" cx="252" cy="384" rx="44" ry="18"/>` +
    `<path class="ks" stroke-width="3.5" d="M134 378 L 134 396 M 148 376 L 148 398 M 162 378 L 162 396 M 238 378 L 238 396 M 252 376 L 252 398 M 266 378 L 266 396"/>` +
    `<g class="lift" style="transform-origin:200px 300px">` +
    `<ellipse class="f" cx="200" cy="250" rx="84" ry="74"/>` + ear(-1) + ear(1) +
    `<path class="ks" stroke-width="3" d="M186 196 C 190 204 190 210 186 216 M 200 192 C 204 200 204 208 200 214 M 214 196 C 210 204 210 210 214 216"/>` +
    eye(172, 238, 16, 18, 10, ' style="animation-duration:7.5s"') + eye(228, 238, 16, 18, 10, ' style="animation-duration:7.5s"') +
    `<ellipse class="k" cx="200" cy="288" rx="40" ry="28"/>` +
    `<ellipse class="f" cx="200" cy="275" rx="16" ry="11"/><circle class="k" cx="194" cy="271" r="4"/>` +
    `<path class="cs" stroke-width="3" d="M200 286 L 200 294 C 196 303 186 304 182 297 M 200 294 C 204 303 214 304 218 297"/>` +
    `<path class="f" d="M193 300 C 193 314 207 314 207 300 Z"/>` +
    `</g></g>`

  return pet(c, gain, isThread, spot, isAlone, css, body, '80 150 360 255', PET_WIDTH.dog)
}

function redpanda(c: string, gain: number, isThread: boolean, spot: Spot, isAlone: boolean): { css: string; body: string; alone: string } {
  // A red panda napping, with its striped tail curled around it: white brows and cheeks, and dark tear marks.
  // It breathes slowly as it sleeps, then lifts its head and looks around while the tail sways, and nods off again.
  const css =
    `.breathe{animation:breathe 4s ease-in-out infinite}@keyframes breathe{0%,100%{transform:none}50%{transform:scale(1.015,1.045)}}` +
    `.nod{animation:nod 14s ease-in-out infinite}` +
    `@keyframes nod{0%,46%{transform:translateY(22px)}52%{transform:translateY(-4px)}55%,60%{transform:none}64%,70%{transform:rotate(-6deg)}75%,80%{transform:rotate(3deg)}84%{transform:none}96%,100%{transform:translateY(22px)}}` +
    `.shut{animation:shut 14s linear infinite}@keyframes shut{0%,49%{opacity:1}50%,88%{opacity:0}89%,100%{opacity:1}}` +
    `.open{animation:open 14s linear infinite}@keyframes open{0%,49%{opacity:0}50%,88%{opacity:1}89%,100%{opacity:0}}` +
    `.open .eyes{animation:peek 14s ease-in-out infinite}@keyframes peek{0%,49%{transform:scaleY(0.08)}52%,65%{transform:none}66.5%{transform:scaleY(0.08)}68%,83%{transform:none}88%,100%{transform:scaleY(0.08)}}` +
    `.brush{animation:brush 14s ease-in-out infinite}` +
    `@keyframes brush{0%,18%,28%,50%{transform:none}23%{transform:rotate(-3deg)}56%{transform:rotate(-7deg)}62%{transform:rotate(1deg)}69%{transform:rotate(-7deg)}76%{transform:rotate(1deg)}84%,100%{transform:none}}` +
    `.flick{animation:flick 14s ease-in-out infinite}@keyframes flick{0%,30%,37%,100%{transform:none}32%{transform:rotate(12deg)}33.5%{transform:rotate(-4deg)}35%{transform:rotate(9deg)}}` +
    `.z{opacity:0;animation:zed 14s linear infinite}.z2{animation-delay:-11.5s}` +
    `@keyframes zed{0%,23%,100%{opacity:0;transform:translate(0,14px)}5%,16%{opacity:1}22%{opacity:0;transform:translate(16px,-20px)}}`
  const ear = (side: -1 | 1): string => {
    const x = (at: number): number => 170 + side * (170 - at)

    return `<path class="f" d="M${x(88)} 262 C ${x(76)} 226 ${x(78)} 204 ${x(90)} 198 C ${x(112)} 196 ${x(132)} 212 ${x(142)} 230 Z"/><path class="k" d="M${x(98)} 248 C ${x(90)} 228 ${x(90)} 216 ${x(96)} 212 C ${x(108)} 212 ${x(120)} 222 ${x(127)} 232 Z"/>`
  }
  const face = (side: -1 | 1): string => {
    const x = (at: number): number => 170 + side * (170 - at)

    // A brow, a cheek, and the dark mark between the cheek and the muzzle.
    return (
      `<path class="k" d="M${x(116)} 254 C ${x(118)} 240 ${x(142)} 236 ${x(150)} 250 C ${x(140)} 252 ${x(128)} 254 ${x(116)} 254 Z"/>` +
      `<path class="k" d="M${x(84)} 292 C ${x(96)} 296 ${x(112)} 302 ${x(120)} 312 C ${x(126)} 324 ${x(124)} 336 ${x(120)} 344 C ${x(98)} 334 ${x(80)} 316 ${x(84)} 292 Z"/>`
    )
  }
  const tail = 'M396 316 C 426 352 392 384 330 382 L 176 382 C 150 382 128 380 112 374'
  const body =
    `<g class="p">` +
    `<g class="cs" stroke-width="5"><path class="z" d="M262 206 L 280 206 L 262 226 L 280 226"/><path class="z z2" d="M290 178 L 304 178 L 290 194 L 304 194"/></g>` +
    `<g class="breathe" style="transform-origin:290px 396px"><path class="f" d="M150 396 C 150 290 210 244 290 244 C 372 244 420 300 414 360 C 412 384 396 396 370 396 Z"/>` +
    `<path class="ks" stroke-width="4" d="M330 372 C 296 366 290 322 326 304"/></g>` +
    `<g class="nod" style="transform-origin:170px 350px">` +
    ear(-1) + `<g class="flick" style="transform-origin:236px 250px">${ear(1)}</g>` +
    `<path class="f ol" d="M170 220 C 224 220 262 250 262 296 C 262 338 220 360 170 360 C 120 360 78 338 78 296 C 78 250 116 220 170 220 Z"/>` +
    face(-1) + face(1) +
    `<g class="shut"><path class="ks" stroke-width="4.5" d="M116 278 C 122 288 138 288 144 278 M 196 278 C 202 288 218 288 224 278"/></g>` +
    `<g class="open">${eye(131, 278, 16, 17, 10)}${eye(209, 278, 16, 17, 10)}</g>` +
    `<ellipse class="k" cx="170" cy="324" rx="36" ry="27"/>` +
    `<path class="f" d="M156 310 C 160 303 180 303 184 310 C 184 318 176 324 170 325 C 164 324 156 318 156 310 Z"/><ellipse class="k" cx="166" cy="310" rx="4" ry="2.6"/>` +
    `<path class="cs" stroke-width="3" d="M170 324 L 170 331 C 166 340 156 341 152 334 M 170 331 C 174 340 184 341 188 334"/>` +
    `</g>` +
    `<g class="brush" style="transform-origin:396px 340px">` +
    `<path class="ks" stroke-width="60" d="${tail}"/><path class="cs" stroke-width="48" d="${tail}"/>` +
    `<path d="${tail}" class="kl" stroke-width="48" stroke-dasharray="17 27" stroke-dashoffset="-58"/>` +
    `</g></g>`

  return pet(c, gain, isThread, spot, isAlone, css, body, '70 168 392 242', PET_WIDTH.redpanda)
}

function penguin(c: string, gain: number, isThread: boolean, spot: Spot, isAlone: boolean): { css: string; body: string; alone: string } {
  // A penguin chick standing and facing us: a big round head with a pale mask, a small beak, a fluffy tummy and stubby wings.
  // It waddles from foot to foot, flaps its wings in short bursts, and tips its head, with rests between.
  const css =
    `.waddle{animation:waddle 12s ease-in-out infinite}` +
    `@keyframes waddle{0%,8%{transform:none}12%,20%,28%{transform:rotate(-6deg)}16%,24%{transform:rotate(6deg)}32%,100%{transform:none}}` +
    `.fl{animation:fl 12s ease-in-out infinite}.fr{animation:fr 12s ease-in-out infinite}` +
    `@keyframes fl{0%,8%,16%,24%,32%,100%{transform:none}12%,20%,28%{transform:translateY(-9px)}}` +
    `@keyframes fr{0%,12%,20%,28%,100%{transform:none}16%,24%{transform:translateY(-9px)}}` +
    `.wl{animation:wl 12s ease-in-out infinite}.wr{animation:wr 12s ease-in-out infinite}` +
    `@keyframes wl{0%,8%{transform:none}14%,28%{transform:rotate(22deg)}34%,50%{transform:none}52%,56%,60%,64%{transform:rotate(58deg)}54%,58%,62%{transform:rotate(18deg)}68%,100%{transform:none}}` +
    `@keyframes wr{0%,8%{transform:none}14%,28%{transform:rotate(-22deg)}34%,50%{transform:none}52%,56%,60%,64%{transform:rotate(-58deg)}54%,58%,62%{transform:rotate(-18deg)}68%,100%{transform:none}}` +
    `.tip{animation:tip 12s ease-in-out infinite}` +
    `@keyframes tip{0%,48%{transform:none}52%,64%{transform:translateY(-5px)}69%,74%{transform:none}79%,88%{transform:rotate(-9deg)}94%,100%{transform:none}}`
  const wing = (side: -1 | 1): string => {
    const x = (at: number): number => 200 + side * (200 - at)

    return `<g class="${side < 0 ? 'wl' : 'wr'}" style="transform-origin:${x(126)}px 262px"><path class="f ol" d="M${x(136)} 246 C ${x(108)} 256 ${x(88)} 296 ${x(90)} 334 C ${x(92)} 344 ${x(102)} 344 ${x(108)} 336 C ${x(126)} 318 ${x(138)} 296 ${x(142)} 270 Z"/></g>`
  }
  const foot = (x: number, name: string): string =>
    `<g class="${name}"><path class="f ol" d="M${x - 30} 396 C ${x - 34} 380 ${x - 14} 372 ${x} 372 C ${x + 14} 372 ${x + 34} 380 ${x + 30} 396 C ${x + 22} 402 ${x + 14} 398 ${x + 10} 396 C ${x + 5} 402 ${x - 5} 402 ${x - 10} 396 C ${x - 14} 398 ${x - 22} 402 ${x - 30} 396 Z"/></g>`
  const body =
    `<g class="p"><g class="waddle" style="transform-origin:200px 396px">` +
    `<path class="f" d="M200 212 C 264 212 292 268 290 320 C 288 366 250 388 200 388 C 150 388 112 366 110 320 C 108 268 136 212 200 212 Z"/>` +
    `<path class="k" d="M200 236 C 244 236 266 276 264 318 C 262 352 236 370 200 370 C 164 370 138 352 136 318 C 134 276 156 236 200 236 Z"/>` +
    // Tufts of down on the tummy.
    `<path class="cs" stroke-width="3" opacity="0.45" d="M168 300 q 6 8 12 0 M 194 316 q 6 8 12 0 M 220 300 q 6 8 12 0 M 180 338 q 6 8 12 0 M 208 338 q 6 8 12 0"/>` +
    foot(162, 'fl') + foot(238, 'fr') + wing(-1) + wing(1) +
    `<g class="tip" style="transform-origin:200px 250px">` +
    `<path class="cs" stroke-width="7" d="M198 92 C 196 78 186 70 176 72 M 201 92 C 202 74 208 64 218 64 M 204 94 C 212 82 222 80 230 84"/>` +
    `<path class="f ol" d="M200 86 C 254 86 292 124 292 172 C 292 224 250 254 200 254 C 150 254 108 224 108 172 C 108 124 146 86 200 86 Z"/>` +
    `<path class="k" d="M200 146 C 184 116 126 122 124 176 C 124 216 162 240 200 240 C 238 240 276 216 276 176 C 274 122 216 116 200 146 Z"/>` +
    `<g class="eyes"><ellipse class="f" cx="160" cy="172" rx="16" ry="19"/><circle class="k" cx="155" cy="165" r="6"/><circle class="k" cx="166" cy="180" r="2.8"/></g>` +
    `<g class="eyes"><ellipse class="f" cx="240" cy="172" rx="16" ry="19"/><circle class="k" cx="235" cy="165" r="6"/><circle class="k" cx="246" cy="180" r="2.8"/></g>` +
    `<g opacity="0.28"><ellipse class="f" cx="144" cy="204" rx="13" ry="8"/><ellipse class="f" cx="256" cy="204" rx="13" ry="8"/></g>` +
    `<path class="f" d="M178 192 C 186 182 214 182 222 192 C 216 206 206 214 200 216 C 194 214 184 206 178 192 Z"/><path class="ks" stroke-width="2.5" d="M182 194 C 192 199 208 199 218 194"/>` +
    `</g></g></g>`

  return pet(c, gain, isThread, spot, isAlone, css, body, '52 58 296 347', PET_WIDTH.penguin)
}

const SCENERY: Record<Scene, (c: string, gain: number, isThread: boolean, hasPet: boolean) => { css: string; body: string }> = { bubbles, firefly, snowflakes }
const PET = { cat, dog, penguin, redpanda }

const made = new Map<string, string>()

// The app says how wide the chat and the room beside the message box are in columns, but not how wide a column is. That
// follows the person's text size and zoom: 7.86 points was measured once, and 7.2 in the same window later, which put the
// pet behind the chat. So it is worked out: the message box sits in the middle of the chat and is 770 points wide
// wherever a pet fits beside it, so the chat's columns without those on both sides of the box are the box's own.
const CHAT_COLUMN = 7.86
const BOX_WIDTH = 770
// The room beside the message box stops about 16 points short of the box. Measured in the app at four widths.
export const ROOM_PAD = 16
export function columnWidth(chat: number, room: number): number {
  // Each count is rounded down, which leaves the difference about half a column too high.
  const width = (BOX_WIDTH + 2 * ROOM_PAD) / (chat - 2 * room - 0.5)

  // A chat too narrow for the box at its full width says nothing about a column. No pet fits beside the box there.
  return width >= 5 && width <= 12 ? width : CHAT_COLUMN
}

// The whole SVG for a scene or a pet, or for a `guest` pet on a scene, built once for each look and place and then kept.
export function sceneSvg(what: Scene | Pet, strength: Strength, color: string, isThread = false, spot: Spot = {}, guest?: Guest): string {
  const id = `${what}|${strength}|${color}|${isThread}|${spot.right}|${spot.left}|${spot.pane}|${spot.isAway}|${guest?.pet}|${guest?.strength}`
  const kept = made.get(id)

  if (kept !== undefined) {
    return kept
  }
  // The ground: a near-neutral page with a hint of the color, light or dark to match the app.
  const under = groundOf(color)
  const ground = `.g{fill:${under.light}}@media (prefers-color-scheme: dark){.g{fill:${under.dark}}}`
  const rest = isPet(what) ? { pet: what, strength } : guest
  const pet = rest === undefined ? { css: '', body: '' } : PET[rest.pet](color, GAIN[rest.strength], isThread, spot, isPet(what))
  const scenery = isPet(what) ? { css: '', body: '' } : SCENERY[what](color, GAIN[strength], isThread, rest !== undefined)
  // A pet by itself has no ground: the app's own page shows behind it, untinted unless `page` is on.
  const css = `<style>${isPet(what) ? '' : ground}${scenery.css}${pet.css}</style>`
  // A scene fills the window and crops to it. A pet keeps its own size and places itself from the bottom right, so on a
  // scene the two are drawn side by side in one SVG: the scene in a box of its own, and the pet over it.
  const fills = 'viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice"'
  const field = `<rect class="g" x="-400" y="-400" width="2400" height="1800"/>${scenery.body}`
  const svg = isPet(what)
    ? `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">${css}${pet.body}</svg>`
    : guest === undefined
      ? `<svg xmlns="http://www.w3.org/2000/svg" ${fills}>${css}${field}</svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">${css}<svg width="100%" height="100%" ${fills}>${field}</svg>${pet.body}</svg>`
  made.set(id, svg)

  return svg
}

// A pet by itself, small, for the band: the same drawing and movement as in the backdrop.
export function petSvg(pet: Pet, strength: Strength, color: string): string {
  const { css, alone } = PET[pet](color, GAIN[strength], false, {}, true)

  return alone.replace('>', `><style>${css}</style>`)
}

// When a nudge calls out: quiet at first, so the eye has settled, then the pet hops and the word pops out of it.
export const CALL_WAIT_S = 2
// How long the word stays once it is out.
export const CALL_STAY_S = 4.5

// A nudge's pet, turned to face the words at its right, in a place 22 points wide and 26 tall (5 units a point). At
// rest it is as large as it can be up to 20 points wide and 15 tall, with its feet where the words' baseline is, 21
// points down, so it stands in line with them. The room above its head is all it has to jump into, since the line
// must not grow: it crouches, rises as high as that room allows with a stretch and a tip of the head, and lands with
// a squash, three times. The mod draws it this way only when the call begins. The movement is the drawing's own, so
// it plays where it is drawn, and not at all where the viewer asked for less motion.
export const NUDGE_PET = { width: 22, height: 26 } as const
export function petNudgeSvg(pet: Pet, strength: Strength, color: string, isCalling: boolean): string {
  const small = petSvg(pet, strength, color)
  const [, , wide = 1, tall = 1] = (/viewBox="([^"]*)"/.exec(small)?.[1] ?? '').split(/\s+/).map(Number)
  const scale = Math.min(100 / wide, 75 / tall)
  const width = Math.round(wide * scale)
  const height = Math.round(tall * scale)
  // All the room above the head. The pet is its own shape at the top, so none of that room goes to the stretch or
  // the tip of the head: it stretches on the way up and tips on the way down, lower, where there is room for both.
  const lift = Math.max(8, 105 - height - 1)
  const css =
    '.nb{transform-box:fill-box;transform-origin:50% 100%;animation:nb 0.66s ease-in-out 3}' +
    `@keyframes nb{0%,100%{transform:translateY(0) scale(1,1) rotate(0deg)}14%{transform:translateY(0) scale(1.08,0.8) rotate(0deg)}32%{transform:translateY(-${Math.round(lift * 0.55)}px) scale(0.94,1.08) rotate(0deg)}48%{transform:translateY(-${lift}px) scale(1,1) rotate(3deg)}66%{transform:translateY(-${Math.round(lift * 0.55)}px) scale(1,1) rotate(8deg)}86%{transform:translateY(0) scale(1.08,0.86) rotate(0deg)}}` +
    '@media (prefers-reduced-motion: reduce){.nb{animation:none}}'

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 130">${isCalling ? `<style>${css}</style>` : ''}<g${isCalling ? ' class="nb"' : ''}>` +
    `<g transform="translate(110 0) scale(-1 1)">${small.replace('<svg ', `<svg x="${(110 - width) / 2}" y="${105 - height}" width="${width}" height="${height}" preserveAspectRatio="xMidYMax meet" `)}</g></g></svg>`
  )
}

/** How wide the word a nudge's pet says is drawn, in points, at 20 high. */
export const PSST_WIDTH = 46

// "psst!" in a small speech bubble with its tail toward the pet at its left, at the size of the words beside it. It
// pops out from the pet's side just after the hop begins, and swells once more, like a soft tap on the shoulder. It is
// drawn short of its picture's right edge, so its largest size fits. It is there when the movement is over, and where the viewer asked for less motion it is simply there.
export function psstSvg(color: string): string {
  const css =
    '.pp{transform-box:fill-box;transform-origin:0% 60%;animation:pp 1.4s ease-out 0.2s 1 backwards}' +
    '@keyframes pp{0%{transform:scale(0);opacity:0}18%{transform:scale(1.12);opacity:1}32%{transform:scale(1)}55%{transform:scale(1.06)}75%,100%{transform:scale(1)}}' +
    '@media (prefers-reduced-motion: reduce){.pp{animation:none}}'

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PSST_WIDTH} 20"><style>${css}</style><g class="pp">` +
    `<path d="M0 12l6-3.5v7z" fill="${color}"/><rect x="5" y="1.75" width="${PSST_WIDTH - 10}" height="16.5" rx="8.25" fill="${color}"/>` +
    `<text x="${5 + (PSST_WIDTH - 10) / 2}" y="14.2" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,sans-serif" font-size="12.5" font-weight="700" fill="#fff">psst!</text>` +
    '</g></svg>'
  )
}

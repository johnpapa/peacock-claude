import { tone } from './identity'

// The backdrop: a scene drawn behind the conversation in the project's color, in the desktop and mobile apps.
// Each scene is one SVG built from the color and a strength, the same for light and dark mode: the ground and
// the strength of the shapes switch with the app's mode inside the SVG itself.

export const SCENES = {
  waves: 'slow layers of waves rising from the bottom',
  bubbles: 'a few bubbles floating up at the open sides',
  aurora: 'soft bands of light drifting across the top',
  firefly: 'three fireflies with glowing tails, the boldest',
} as const

export type Scene = keyof typeof SCENES

export const STRENGTHS = {
  soft: 'barely there',
  medium: 'easy to see',
  bold: 'strong',
} as const

export type Strength = keyof typeof STRENGTHS

export const DEFAULT_SCENE: Scene = 'waves'
export const DEFAULT_STRENGTH: Strength = 'soft'

export const isScene = (word: string): word is Scene => Object.prototype.hasOwnProperty.call(SCENES, word)
export const isStrength = (word: string): word is Strength => Object.prototype.hasOwnProperty.call(STRENGTHS, word)

// How much stronger each level draws the shapes than soft.
const GAIN: Record<Strength, number> = { soft: 1, medium: 1.7, bold: 2.6 }

// The scene's name as the theme carries it: letters, digits and dashes only, so the color goes without its #.
export const sceneName = (scene: Scene, strength: Strength, color: string): string => `peacock-${scene}-${strength}-${color.replace('#', '').toLowerCase()}`

export function parseSceneName(name: string): { scene: Scene; strength: Strength; color: string } | undefined {
  const found = /^peacock-([a-z]+)-([a-z]+)-([0-9a-f]{6})$/.exec(name)

  if (found === null || !isScene(found[1]!) || !isStrength(found[2]!)) {
    return undefined
  }

  return { scene: found[1], strength: found[2], color: `#${found[3]}` }
}

const num = (value: number): string => (Math.round(value * 1000) / 1000).toString()

// An opacity for the light and the dark mode. A light page needs a little more to show the same amount of color.
const pair = (base: number, gain: number): { light: string; dark: string } => ({ light: num(Math.min(base * gain * 1.25, 0.9)), dark: num(Math.min(base * gain, 0.9)) })

function waves(c: string, gain: number): { css: string; body: string } {
  // Each layer slides sideways and rises and falls a little, at its own pace, so the water rolls.
  // The path repeats every 800 units, so sliding it by one repeat loops with no jump.
  const layer = (n: number, y: number, amp: number, base: number, seconds: number): { css: string; body: string } => {
    const o = pair(base, gain)
    const d = `M-1600 ${y} ${Array.from({ length: 6 }, () => `c 200 ${-amp}, 200 ${amp}, 400 0 s 200 ${-amp}, 400 0`).join(' ')} V 1100 H -1600 Z`
    const way = n % 2 === 0 ? 800 : -800

    return {
      css:
        `.w${n}{fill:${c};opacity:${o.light};animation:roll${n} ${seconds}s linear infinite}` +
        `.b${n}{animation:bob${n} ${Math.round(seconds * 0.45)}s ease-in-out infinite alternate}` +
        `@media (prefers-color-scheme: dark){.w${n}{opacity:${o.dark}}}` +
        `@keyframes roll${n}{from{transform:translateX(0)}to{transform:translateX(${way}px)}}` +
        `@keyframes bob${n}{from{transform:translateY(0)}to{transform:translateY(${n * 10}px)}}`,
      body: `<g class="b${n}"><path class="w${n}" d="${d}"/></g>`,
    }
  }
  const layers = [layer(1, 660, 48, 0.16, 22), layer(2, 770, 40, 0.13, 30), layer(3, 880, 32, 0.1, 38)]

  return { css: layers.map(one => one.css).join(''), body: layers.map(one => one.body).join('') }
}

function bubbles(c: string, gain: number): { css: string; body: string } {
  // Kept to the open sides and the space above the prompt, so the panels don't hide them.
  const spots: [number, number, number, number][] = [
    [40, 900, 14, 0], [90, 960, 9, 6], [60, 1000, 20, 12], [130, 940, 7, 19], [30, 980, 11, 25],
    [1500, 920, 16, 3], [1560, 980, 10, 9], [1470, 1000, 22, 15], [1540, 960, 8, 21], [1580, 940, 13, 27],
    [520, 1000, 9, 8], [820, 1000, 12, 17], [1120, 1000, 8, 24],
  ]
  const o = pair(0.32, gain)
  const fill = pair(0.06, gain)
  const css = `.b{fill:${c};fill-opacity:${fill.light};stroke:${c};stroke-opacity:${o.light};stroke-width:2;animation:rise 36s linear infinite}@media (prefers-color-scheme: dark){.b{fill-opacity:${fill.dark};stroke-opacity:${o.dark}}}@keyframes rise{from{transform:translateY(0);opacity:0}10%{opacity:1}85%{opacity:1}to{transform:translateY(-900px);opacity:0}}`
  const body = spots.map(([x, y, r, delay]) => `<circle class="b" cx="${x}" cy="${y}" r="${r}" style="animation-delay:-${delay}s"/>`).join('')

  return { css, body }
}

function aurora(c: string, gain: number): { css: string; body: string } {
  // Soft arcs of light across the sky, as an aurora: a bright, sharper lower edge, a glow fading upward, and faded
  // ends, so nothing has a hard line. Each arc sways and leans in a few seconds, and its light swells and dims.
  const o = pair(0.62, gain)
  const css =
    `.r{opacity:${o.light}}@media (prefers-color-scheme: dark){.r{opacity:${o.dark}}}` +
    `.c1{animation:sway1 7s ease-in-out infinite alternate}.c2{animation:sway2 9s ease-in-out infinite alternate}.c3{animation:sway3 8s ease-in-out infinite alternate}` +
    `.b1{animation:swell 3.5s ease-in-out infinite alternate}.b2{animation:swell 4.5s ease-in-out infinite alternate-reverse}.b3{animation:swell 4s ease-in-out infinite alternate}` +
    `@keyframes sway1{from{transform:translate(-280px,20px) skewX(12deg)}to{transform:translate(280px,-30px) skewX(-12deg)}}` +
    `@keyframes sway2{from{transform:translate(300px,-20px) skewX(-11deg)}to{transform:translate(-300px,30px) skewX(11deg)}}` +
    `@keyframes sway3{from{transform:translate(-240px,-25px) skewX(-10deg)}to{transform:translate(260px,25px) skewX(10deg)}}` +
    `@keyframes swell{from{opacity:0.35}to{opacity:1}}`
  // An arc's lower edge is a curve from (x0, y0) bowing to (x1, y1); its upper edge follows it, h higher.
  const curtain = (x0: number, y0: number, x1: number, y1: number, bow: number, h: number): string => {
    const mx = (x0 + x1) / 2
    const my = (y0 + y1) / 2 + bow
    const edge = (lift: number): string => `${x0} ${y0 - lift} Q ${mx} ${my - lift} ${x1} ${y1 - lift}`

    return `M ${edge(0)} L ${x1} ${y1 - h} Q ${mx} ${my - h} ${x0} ${y0 - h} Z`
  }
  // Each arc twice: a tall, very soft glow, and a thin band along its lower edge that is brighter and less blurred.
  const one = (n: number, x0: number, y0: number, x1: number, y1: number, bow: number, h: number): string =>
    `<g class="r c${n}"><g class="b${n}" mask="url(#ends)">` +
    `<path d="${curtain(x0, y0, x1, y1, bow, h)}" fill="url(#glow)" filter="url(#soft)"/>` +
    `<path d="${curtain(x0, y0, x1, y1, bow, 70)}" fill="url(#edge)" filter="url(#crisp)"/>` +
    `</g></g>`
  const body =
    `<defs>` +
    `<linearGradient id="glow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity="0"/><stop offset="0.45" stop-color="${c}" stop-opacity="0.55"/><stop offset="0.85" stop-color="${c}"/><stop offset="1" stop-color="${c}"/></linearGradient>` +
    `<linearGradient id="edge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity="0.2"/><stop offset="0.75" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0.6"/></linearGradient>` +
    `<linearGradient id="fadeEnds" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.22" stop-color="#fff"/><stop offset="0.78" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>` +
    `<mask id="ends" maskContentUnits="objectBoundingBox"><rect width="1" height="1" fill="url(#fadeEnds)"/></mask>` +
    `<filter id="soft" x="-30%" y="-40%" width="160%" height="180%"><feGaussianBlur stdDeviation="18"/></filter>` +
    `<filter id="crisp" x="-30%" y="-60%" width="160%" height="220%"><feGaussianBlur stdDeviation="7"/></filter>` +
    `</defs>` +
    one(1, -200, 560, 1100, 230, 130, 380) +
    one(2, 600, 170, 1800, 470, 120, 320) +
    one(3, 250, 400, 1400, 360, -110, 260)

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

function firefly(c: string, gain: number): { css: string; body: string } {
  const glow = num(Math.min(0.45 * gain, 1))
  const css =
    `.ff{animation:hover 14s ease-in-out infinite alternate}.ff2{animation-duration:19s}.ff3{animation-duration:23s}` +
    `.lit{opacity:${glow};animation:blink 4.5s ease-in-out infinite}.ff2 .lit{animation-delay:-1.6s}.ff3 .lit{animation-delay:-3.1s}` +
    `.far{opacity:0.6}` +
    `@keyframes hover{from{transform:translate(0,0)}50%{transform:translate(-24px,-14px)}to{transform:translate(12px,-26px)}}` +
    `@keyframes blink{0%{opacity:${glow}}40%{opacity:${glow}}55%{opacity:0.15}70%{opacity:${glow}}100%{opacity:${glow}}}`
  const body =
    `<defs><radialGradient id="bloom"><stop offset="0" stop-color="#eafffb" stop-opacity="0.95"/><stop offset="0.18" stop-color="${c}" stop-opacity="0.8"/><stop offset="0.5" stop-color="${c}" stop-opacity="0.22"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>` +
    `<linearGradient id="wing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6f5f3" stop-opacity="0.55"/><stop offset="1" stop-color="#9fd8d1" stop-opacity="0.12"/></linearGradient>` +
    `<filter id="soft"><feGaussianBlur stdDeviation="0.6"/></filter><filter id="far"><feGaussianBlur stdDeviation="2.2"/></filter></defs>` +
    `<g class="ff">${bug(1440, 760, 2.4, -18, c, '')}</g>` +
    `<g class="ff ff2 far" filter="url(#far)">${bug(260, 700, 1.4, 30, c, '')}</g>` +
    `<g class="ff ff3 far" filter="url(#far)">${bug(1500, 260, 1.2, -40, c, '')}</g>`

  return { css, body }
}

const BUILD: Record<Scene, (c: string, gain: number) => { css: string; body: string }> = { waves, bubbles, aurora, firefly }

const made = new Map<string, string>()

// The whole SVG for a scene, built once for each scene, strength and color and then kept.
export function sceneSvg(scene: Scene, strength: Strength, color: string): string {
  const id = `${scene}|${strength}|${color}`
  const kept = made.get(id)

  if (kept !== undefined) {
    return kept
  }
  const { css, body } = BUILD[scene](color, GAIN[strength])
  // The ground: a near-neutral page with a hint of the color, light or dark to match the app.
  const ground = `.g{fill:${tone(color, 0.12, 0.965)}}@media (prefers-color-scheme: dark){.g{fill:${tone(color, 0.14, 0.085)}}}`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice"><style>${ground}${css}</style><rect class="g" x="-400" y="-400" width="2400" height="1800"/>${body}</svg>`
  made.set(id, svg)

  return svg
}

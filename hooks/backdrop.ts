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
  const layer = (n: number, y: number, amp: number, base: number, seconds: number): { css: string; body: string } => {
    const o = pair(base, gain)
    const d = `M-400 ${y} C -200 ${y - amp}, 0 ${y + amp}, 200 ${y} S 600 ${y - amp}, 800 ${y} S 1200 ${y + amp}, 1400 ${y} S 1800 ${y - amp}, 2000 ${y} V 1000 H -400 Z`

    return {
      css: `.w${n}{fill:${c};opacity:${o.light};animation:drift${n} ${seconds}s ease-in-out infinite alternate}@media (prefers-color-scheme: dark){.w${n}{opacity:${o.dark}}}@keyframes drift${n}{from{transform:translateX(0)}to{transform:translateX(${n % 2 === 0 ? 200 : -200}px)}}`,
      body: `<path class="w${n}" d="${d}"/>`,
    }
  }
  const layers = [layer(1, 660, 46, 0.16, 26), layer(2, 770, 38, 0.13, 34), layer(3, 880, 30, 0.1, 42)]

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
  const o = pair(0.24, gain)
  const css = `.a{opacity:${o.light};animation:sway 40s ease-in-out infinite alternate}.a2{animation-duration:52s}@media (prefers-color-scheme: dark){.a{opacity:${o.dark}}}@keyframes sway{from{transform:translateX(-120px)}to{transform:translateX(120px)}}`
  const body =
    `<defs><linearGradient id="au" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c}" stop-opacity="0"/><stop offset="0.5" stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient>` +
    `<filter id="haze" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="40"/></filter></defs>` +
    `<g filter="url(#haze)"><path class="a" fill="url(#au)" d="M-200 180 C 200 60, 600 360, 1000 160 S 1600 100, 1800 220 L 1800 340 C 1400 260, 1000 470, 600 320 S 0 280, -200 380 Z"/>` +
    `<path class="a a2" fill="url(#au)" d="M-200 460 C 300 340, 700 620, 1200 440 S 1700 420, 1800 500 L 1800 580 C 1300 540, 900 700, 400 590 S 0 570, -200 640 Z"/></g>`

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

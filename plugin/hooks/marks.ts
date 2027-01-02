// The small pictures on the board and the nudges: arrows, status marks and pointer lines.

import { contrast } from './identity'

// The arrow beside a group's title: down while it is open, right while it is folded.
export const foldArrow = (isOpen: boolean): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 12 12"><path d="${isOpen ? 'M2 4.25 6 8.25l4-4' : 'M4.25 2l4 4-4 4'}" fill="none" stroke="#8f8f8a" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>`

export const markSvg = (at: number): string => {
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

// The line from a nudge's mark down to what its session needs, in pixels of the app: a text line is 20 tall, and the line
// ends halfway down the one it points at. The gray shows on light and dark.
export const HOOK_WIDTH = 18

export const hook = (rowsAbove: number): { source: string; height: number } => {
  const end = rowsAbove * 20 + 10

  return {
    height: end + 1,
    source: `<svg xmlns="http://www.w3.org/2000/svg" width="${HOOK_WIDTH}" height="${end + 1}" viewBox="0 0 ${HOOK_WIDTH} ${end + 1}"><path d="M9.5 1V${end - 6}q0 6 6 6H${HOOK_WIDTH}" fill="none" stroke="#8a8a86" stroke-opacity=".7"/></svg>`,
  }
}

// The same line on the board, where words wrap and only the app knows how tall a row is. So it is in two parts: a stem that is
// longer than any row and cut to the room the row has, and a corner as tall as a text line, at the row's bottom.
export const STEM_LINES = 30
export const HOOK_STEM = `<svg xmlns="http://www.w3.org/2000/svg" width="${HOOK_WIDTH}" height="${STEM_LINES * 20}" viewBox="0 0 ${HOOK_WIDTH} ${STEM_LINES * 20}" preserveAspectRatio="none"><path d="M9.5 0V${STEM_LINES * 20}" fill="none" stroke="#8a8a86" stroke-opacity=".7"/></svg>`
export const HOOK_CORNER = `<svg xmlns="http://www.w3.org/2000/svg" width="${HOOK_WIDTH}" height="20" viewBox="0 0 ${HOOK_WIDTH} 20"><path d="M9.5 0V4q0 6 6 6H${HOOK_WIDTH}" fill="none" stroke="#8a8a86" stroke-opacity=".7"/></svg>`

// The color list's pictures, as wide as they are tall, with square corners. A tile leaves a thin line free around its color: the
// line between two of them, and the one the pointer lights.
export const TILE_MOST = 32
const square = (size: number, inner: string): string => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 32 32">${inner}</svg>`

export const swatchSvg = (color: string, size: number): string => square(size, `<rect width="32" height="32" fill="${color}"/>`)

/** The tick is white, or dark on a favorite too pale for white. */
export const tileSvg = (color: string, size: number, isTicked: boolean): string =>
  square(
    size,
    `<rect x=".75" y=".75" width="30.5" height="30.5" fill="${color}"/>` +
      (isTicked ? `<path d="M9 16.5l5 5 9-10" fill="none" stroke="${contrast(color, '#ffffff') >= 3 ? '#ffffff' : '#1f1e1b'}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>` : ''),
  )

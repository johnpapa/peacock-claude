"""Draws the nudge arriving, as the app does: quiet, then the pet hops and "psst!" pops out of it.

The window, the words and "psst!" are from the real screenshot, which has a red panda and fireflies. The cat in its place is the mod's
own drawing, at the app's size. The movement is copied from petNudgeSvg and psstSvg in plugin/hooks/backdrop.ts, and where the
words stand before "psst!" is measured from light-node-hello.png, which shows the quiet nudge.
Usage: python3 media/nudge-arrives.py [cat|penguin]      needs bun, Pillow and NumPy, writes nudge-arrives.svg beside this file
"""
import base64, io, json, pathlib, re, subprocess, sys
import numpy as np
from PIL import Image

here = pathlib.Path(__file__).resolve().parent
repo = here.parent
pet = sys.argv[1] if len(sys.argv) > 1 else 'cat'
if pet not in ('cat', 'penguin'):
    sys.exit('Pick cat or penguin. The others need their own size in WIDTH.')
drawn = json.loads(subprocess.run(['bun', str(here / 'pet.ts'), str(repo), pet, '#9a45cf'], check=True, capture_output=True, text=True).stdout)
shot = Image.open(repo / 'docs/screenshots/dark-node-hello.png').convert('RGB')
POINT = 1.85  # the screenshot's pixels in one of the app's points
QUIET, SHIFT = 1.2, 116  # seconds before the call; how far the words move over
WIDTH = {'cat': (88, 290), 'penguin': (95, 296)}[pet]  # the large pet's width in points, and in its drawing's units

def part(image, x, y):
    data = io.BytesIO(); image.save(data, 'PNG')
    return f'<image x="{x}" y="{y}" width="{image.width}" height="{image.height}" href="data:image/png;base64,{base64.b64encode(data.getvalue()).decode()}"/>'

def place(svg, x, y, w, h):
    return svg.replace('<svg ', f'<svg x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" ', 1)

word, title = [(b, shot.crop(b)) for b in ((608, 1016, 698, 1055), (722, 1016, 1206, 1055))]
ground = np.asarray(shot).copy()
ground[1003:1055, 544:1208] = ground[1012, 710]
# The fireflies and the large red panda go: beside the chat, each column fades from a clean row above to one below.
for left, right in ((6, 436), (1990, 2414)):
    above, below = (np.median(shot_rows, axis=0) for shot_rows in (ground[110:150, left:right], ground[1200:1230, left:right]))
    k = np.linspace(0, 1, 1200 - 150)[:, None, None]
    ground[150:1200, left:right] = np.round(above * (1 - k) + below * k)

_, top, wide, tall = map(float, re.search(r'viewBox="([^"]*)"', drawn['large'])[1].split())
scale = WIDTH[0] * POINT / WIDTH[1]
large = place(re.sub(r' (width|height)="[^"]*"', '', drawn['large'].split('>', 1)[0]) + '>' + drawn['large'].split('>', 1)[1], 2190 - wide * scale / 2, 1139 - (405 - top) * scale, wide * scale, tall * scale)
unit = POINT / 5
small = place(drawn['small'], 567 - 55 * unit, 1044 - 105 * unit, 110 * unit, 130 * unit)
lift = (105 - round(tall * min(100 / wide, 75 / tall)) - 1) * unit

css = f'''.na-t{{animation:na-t {QUIET}s linear backwards}}@keyframes na-t{{0%,100%{{transform:translateX(-{SHIFT}px)}}}}
.na-n{{transform-origin:567px 1044px;animation:na-n .66s ease-in-out {QUIET}s 3}}@keyframes na-n{{0%,100%{{transform:none}}14%{{transform:scale(1.08,.8)}}32%{{transform:translateY(-{lift * .55:.1f}px) scale(.94,1.08)}}48%{{transform:translateY(-{lift:.1f}px) rotate(3deg)}}66%{{transform:translateY(-{lift * .55:.1f}px) rotate(8deg)}}86%{{transform:scale(1.08,.86)}}}}
.na-w{{transform-origin:612px 1040px;animation:na-w 1.4s ease-out {QUIET + .2}s backwards}}@keyframes na-w{{0%{{transform:scale(0);opacity:0}}18%{{transform:scale(1.12);opacity:1}}32%{{transform:scale(1)}}55%{{transform:scale(1.06)}}75%,100%{{transform:scale(1)}}}}'''
(here / 'nudge-arrives.svg').write_text(
    f'<svg xmlns="http://www.w3.org/2000/svg" width="{shot.width}" height="{shot.height}" viewBox="0 0 {shot.width} {shot.height}"><style>{css}</style><g style="clip-path:inset(1px round 26px)">'
    + part(Image.fromarray(ground), 0, 0) + large
    + ''.join(f'<g class="na-{c}">{part(i, b[0], b[1])}</g>' for c, (b, i) in (('t', title), ('w', word))) + f'<g class="na-n">{small}</g></g></svg>')

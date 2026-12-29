"""Draws where the board is: a plain diagram of a Claude Code window, with the real board screenshot as its side panel.

The gray bars stand for a chat, so nobody takes the diagram for a screenshot.
Usage: python3 media/board-in-app.py      needs Pillow, writes board-in-app.svg beside this file
A point (x, y) in the board screenshot is at (x + 1420, y + 20) in the drawing.
"""
import base64, io, pathlib
from PIL import Image

repo = pathlib.Path(__file__).resolve().parent.parent
data = io.BytesIO()
Image.open(repo / 'docs/screenshots/board.png').convert('RGB').crop((0, 80, 697, 1500)).save(data, 'PNG')
bar = lambda x, y, w, h=26, fill='#8a8a93': f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="13" fill="{fill}"/>'
chat = [bar(720, 190, 580, 92, '#66666f')] + [bar(120, y, w) for y, w in ((380, 300), (440, 960), (496, 1040), (552, 820), (660, 260), (720, 1000), (776, 900), (832, 640))]
pathlib.Path(__file__).with_name('board-in-app.svg').write_text(
    '<svg xmlns="http://www.w3.org/2000/svg" width="2140" height="1540" viewBox="0 0 2140 1540">'
    '<clipPath id="win"><rect width="2140" height="1540" rx="36"/></clipPath><g clip-path="url(#win)"><rect width="2140" height="1540" fill="#34343a"/>'
    '<rect x="1418" width="722" height="1540" fill="#151515"/><rect width="2140" height="84" fill="#404047"/>'
    + ''.join(f'<circle cx="{x}" cy="42" r="13" fill="{c}"/>' for x, c in ((46, '#ff5f57'), (90, '#febc2e'), (134, '#28c840'))) + ''.join(chat)
    + '<rect x="110" y="1330" width="1200" height="120" rx="34" fill="#1d1d20" stroke="#8a8a93" stroke-width="3"/>' + bar(160, 1377, 420)
    + f'<image x="1420" y="100" width="697" height="1420" href="data:image/png;base64,{base64.b64encode(data.getvalue()).decode()}"/></g></svg>')

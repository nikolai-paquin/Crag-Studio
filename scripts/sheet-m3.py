#!/usr/bin/env python3
# The M3 review sheet: each rock beside a reference photograph. Run from the repo's root after the pictures are
# drawn (scripts/look.mjs into loop/shots/m3 and loop/shots/kit, scripts/slope.mjs into loop/shots/slope and
# loop/shots/m3). Needs Pillow. Writes loop/shots/review-m3.png.
from PIL import Image, ImageDraw
import json
prov = {p['path']: p for p in json.load(open('PROVENANCE.json'))}
rows = [('loop/shots/m3/canyon-wall', 'sandstone-wall-1', 'Canyon wall (sandstone, 14 m by 12 m): one massive face'),
        ('WIDE:loop/shots/kit/canyon-kit_kit_15.png', 'sandstone-wall-2', 'The canyon kit in a row (three walls and the cap joined, then the nose), in the same sandstone'),
        ('WIDE:loop/shots/slope/slope_-95_3_11.png', 'sandstone-wall-3', 'The canyon kit stood on the test slope by stand(), with sandstone boulders at its foot'),
        ('loop/shots/m3/sandstone-boulder', 'sandstone-blocks', 'Sandstone boulder (2.2 m), in the wall\'s rock'),
        ('loop/shots/m3/house-block', 'sandstone-blocks', 'House block (11 m), in the wall\'s rock'),
        ('loop/shots/m3/granite-wall', 'granite-outcrop', 'Granite wall, reworked: no grid of joints'),
        ('loop/shots/m3/granite-boulder', 'granite-boulders', 'Granite boulder (2.6 m)'),
        ('loop/shots/m3/basalt-wall', 'basalt-columns-1', 'Basalt wall (10 m): a colonnade of columns 0.65 m wide'),
        ('WIDE:loop/shots/m3/slope_-95_3_11.png', 'basalt-columns-2', 'The basalt wall stood on the test slope, with fallen pieces at its foot (the ground is the test slope\'s own colour)'),
        ('loop/shots/m3/basalt-knob', 'basalt-columns-3', 'Basalt knob (4.6 m)'),
        ('loop/shots/m3/basalt-piece', 'talus', 'Basalt piece (1.5 m): a fallen length of column, for the talus'),
        ('loop/shots/m3/slate-wall', 'slate-quarry', 'Slate wall'),
        ('loop/shots/m3/limestone-wall', 'limestone-cliff', 'Limestone wall, reworked: no grid of clefts; runnels in patches'),
        ('loop/shots/m3/limestone-block', 'limestone-runnels', 'Limestone block (3 m)'),
        ('loop/shots/m3/pebble', 'pebbles', 'Pebble (8 cm)')]
W = 1440; tw = W // 3; th = 330
sheet = Image.new('RGB', (W, 60 + len(rows) * (th + 34)), (8, 9, 10)); d = ImageDraw.Draw(sheet)
d.text((16, 14), 'Crag review sheet, M3: kinds of rock. Left: a reference photograph (CC0, Wikimedia Commons). Middle and right: the piece by itself in the studio, from two sides, or stood.', fill=(247, 248, 248))
d.text((16, 34), 'The photographs were chosen from their titles before being seen; some suit their row better than others. Whether a rock looks like its photograph is the owner\'s call.', fill=(138, 143, 152))
def fit(im, w=tw):
    iw, ih = im.size; s = max(w / iw, th / ih); im = im.resize((int(iw * s) + 1, int(ih * s) + 1)); iw, ih = im.size
    return im.crop(((iw - w) // 2, (ih - th) // 2, (iw - w) // 2 + w, (ih - th) // 2 + th))
y = 60
for base, ref, caption in rows:
    sheet.paste(fit(Image.open(f'reference/{ref}.jpg').convert('RGB')), (0, y))
    if base.startswith('WIDE:'):
        im = Image.open(base[5:]).convert('RGB'); w, h = im.size
        sheet.paste(fit(im.crop((0, int(h * 0.3), w, int(h * 0.76))), 2 * tw), (tw, y))
    else:
        for k, t in enumerate(['25', '-50']):
            im = Image.open(f'{base}_{t}.png').convert('RGB'); w, h = im.size
            sheet.paste(fit(im.crop((int(w * 0.12), int(h * 0.2), int(w * 0.88), int(h * 0.82)))), ((k + 1) * tw, y))
    p = prov[f'reference/{ref}.jpg']
    y += th; d.text((16, y + 8), f"{caption}.   Reference: {ref}.jpg, by {p['author'][:40]}, CC0.", fill=(138, 143, 152)); y += 34
sheet.save('loop/shots/review-m3.png'); print('wrote loop/shots/review-m3.png', sheet.size)

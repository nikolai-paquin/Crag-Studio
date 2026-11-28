#!/usr/bin/env python3
# The M4 review sheet: each rock beside a reference photograph. Run from the repo's root after the pictures are
# drawn (scripts/look.mjs into loop/shots/m3, and with "kit" into loop/shots/kit; scripts/slope.mjs into
# loop/shots/slope for the canyon kit and loop/shots/kit/<kit> for the others). Needs Pillow. Writes loop/shots/review-m4.png.
from PIL import Image, ImageDraw
import json
prov = {p['path']: p for p in json.load(open('PROVENANCE.json'))}
rows = [('loop/shots/m4/granite-tor', 'outcrop-tor-1', 'Granite tor (7 m): an outcrop, blocks weathered into corestones'),
        ('loop/shots/m4/granite-tor', 'outcrop-tor-2', 'Granite tor again, beside a tor on a hillside'),
        ('loop/shots/m4/sandstone-knob', 'outcrop-knob', 'Sandstone knob (6 m): flat beds stacked'),
        ('loop/shots/m4/sandstone-knob', 'outcrop-sandstone-2', 'Sandstone knob again, beside a sandstone knob'),
        ('WIDE:loop/shots/m4/outcrops-alone/slope_-95_6_11.png', 'outcrop-tor-2', 'Outcrops stood by stand() on six made-up rocks on the bare test slope'),
        ('WIDE:loop/shots/m4/outcrops-alone/slope_-150_12_11.png', 'outcrop-mountain', 'The same from the side'),
        ('WIDE:loop/shots/m4/outcrops-in-kit/slope_-95_6_11.png', 'granite-outcrop', 'Granite tors stood among the granite kit')]
W = 1440; tw = W // 3; th = 330
sheet = Image.new('RGB', (W, 60 + len(rows) * (th + 34)), (8, 9, 10)); d = ImageDraw.Draw(sheet)
d.text((16, 14), 'Crag review sheet, M4: outcrops. Left: a reference photograph (CC0, Wikimedia Commons). Middle and right: the piece by itself in the studio, from two sides, or stood.', fill=(247, 248, 248))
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
sheet.save('loop/shots/review-m4.png'); print('wrote loop/shots/review-m4.png', sheet.size)

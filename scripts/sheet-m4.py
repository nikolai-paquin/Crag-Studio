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
        ('WIDE:loop/shots/m4/outcrops-in-kit/slope_-95_6_11.png', 'granite-outcrop', 'Granite tors stood among the granite kit'),
        ('WIDE:loop/shots/m4/cave/limestone-cave_kit_inside_6.png', 'cave-mouth-1', 'Limestone cave, mouth: from 6 m in front (the passage joined behind it)'),
        ('WIDE:loop/shots/m4/cave/limestone-cave_kit_inside_-1.png', 'cave-passage-1', 'Limestone cave: just inside the mouth, by lamp, looking into the tunnel'),
        ('WIDE:loop/shots/m4/cave/limestone-cave_kit_inside_-9.png', 'cave-passage-2', 'Limestone cave, tunnel: looking toward the chamber'),
        ('WIDE:loop/shots/m4/cave/limestone-cave_kit_inside_-16.5.png', 'cave-chamber', 'Limestone cave, chamber: the passage leaves through the arch, the pillar beyond'),
        ('WIDE:loop/shots/m4/cave/limestone-cave_kit_inside_-24.5.png', 'cave-passage-3', 'Limestone cave, pillar: a chamber with a column left standing'),
        ('WIDE:loop/shots/m4/cave/limestone-cave_kit_inside_-33.png', 'cave-passage-2', 'Limestone cave, squeeze: narrowing to a crawl'),
        ('WIDE:loop/shots/m4/cave/limestone-cave_kit_inside_-41.png', 'cave-breakdown', 'Limestone cave, rise: the floor climbing toward the end'),
        ('WIDE:loop/shots/m4/cave/limestone-cave_kit_inside_-49.png', 'cave-chamber', 'Limestone cave, end'),
        ('WIDE:loop/shots/m4/cave/limestone-cave_piece_bend-left_inside_-0.4.png', 'cave-mouth-2', 'Limestone cave, bend-left: from its front opening'),
        ('WIDE:loop/shots/m4/cave/limestone-cave_piece_fork_inside_-0.4.png', 'rock-shelter-1', 'Limestone cave, fork: the main passage ahead, the side passage leaving on the left'),
        ('WIDE:loop/shots/m4/lava/lava-tube_kit_inside_-1.png', 'lava-tube-1', 'Lava tube: just inside the mouth'),
        ('WIDE:loop/shots/m4/lava/lava-tube_kit_inside_-9.png', 'lava-tube-2', 'Lava tube: in the tunnel'),
        ('WIDE:loop/shots/m4/cave-dripstone_kit_25.png', 'dripstone', 'Dripstone: a stalagmite, a stalactite (hung at roof height) and a column'),
        ('WIDE:loop/shots/m4/dripstone-cluster_kit_25.png', 'dripstone', 'Dripstone in groups: a cluster of three stalagmites and a fringe of three stalactites')]
W = 1440; tw = W // 3; th = 330
sheet = Image.new('RGB', (W, 60 + len(rows) * (th + 34)), (8, 9, 10)); d = ImageDraw.Draw(sheet)
d.text((16, 14), 'Crag review sheet, M4: outcrops and caves. Left: a reference photograph (CC0, Wikimedia Commons). Middle and right: the piece by itself in the studio, from two sides, or stood.', fill=(247, 248, 248))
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

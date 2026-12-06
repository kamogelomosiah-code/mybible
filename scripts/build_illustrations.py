"""Draws the simple, flat pictures for the starter reading plans (public/illustrations/<name>.svg).
Each one is a clean scene from the story of that book, in the app's warm, quiet colours.
    python3 scripts/build_illustrations.py
"""
import math
import os
import random

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'illustrations')
W, H = 640, 280

C = dict(
    cream='#fbf4e9', sand='#f0e2cc', sand2='#e6d2b3', sand3='#d9bf98', peach='#f4c7a8', peach2='#eaa57f', terra='#c97b55', terra2='#a8603f',
    gold='#f2c46d', gold2='#e9b04f', sage='#c7d8bd', sage2='#a5c09b', sage3='#7fa078', sage4='#5f8260', sky='#e3eef3', sky2='#c4dce8',
    sea='#86afc5', sea2='#5f8ea9', sea3='#3f6f8c', navy='#2c3a57', night='#232f48', brown='#8b6f47', brown2='#6b5236', white='#fffaf2', stone='#d8c9b2',
)


def svg(name, body, defs=''):
    s = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice">'
         f'<defs>{defs}</defs>{body}</svg>\n')
    with open(os.path.join(OUT, f'{name}.svg'), 'w') as f:
        f.write(s)


def grad(id_, top, bottom, x2=0, y2=1):
    return f'<linearGradient id="{id_}" x1="0" y1="0" x2="{x2}" y2="{y2}"><stop offset="0" stop-color="{top}"/><stop offset="1" stop-color="{bottom}"/></linearGradient>'


def glow(id_, color, opacity=0.8):
    return (f'<radialGradient id="{id_}"><stop offset="0" stop-color="{color}" stop-opacity="{opacity}"/>'
            f'<stop offset="1" stop-color="{color}" stop-opacity="0"/></radialGradient>')


def bg(fill):
    return f'<rect width="{W}" height="{H}" fill="{fill}"/>'


def hill(points_y, base, color, smooth=True):
    """A rolling hill through (x, y) points, filled down to the bottom."""
    d = f'M0 {H} L0 {points_y[0][1]} '
    pts = points_y
    for i in range(1, len(pts)):
        x0, y0 = pts[i - 1]
        x1, y1 = pts[i]
        mx = (x0 + x1) / 2
        d += f'C{mx:.0f} {y0} {mx:.0f} {y1} {x1} {y1} '
    d += f'L{W} {H} Z'
    return f'<path d="{d}" fill="{color}"/>'


def circle(cx, cy, r, fill, extra=''):
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}"{extra}/>'


def cloud(x, y, s, fill, op=1):
    return (f'<g fill="{fill}" opacity="{op}"><ellipse cx="{x}" cy="{y}" rx="{34*s:.0f}" ry="{12*s:.0f}"/>'
            f'<circle cx="{x-12*s:.0f}" cy="{y-8*s:.0f}" r="{13*s:.0f}"/><circle cx="{x+8*s:.0f}" cy="{y-12*s:.0f}" r="{16*s:.0f}"/></g>')


def birds(items, color=C['brown2']):
    out = ''
    for x, y, s in items:
        out += (f'<path d="M{x-9*s:.1f} {y-3*s:.1f} Q{x-4*s:.1f} {y-7*s:.1f} {x} {y} Q{x+4*s:.1f} {y-7*s:.1f} {x+9*s:.1f} {y-3*s:.1f}" '
                f'fill="none" stroke="{color}" stroke-width="{2.2*s:.1f}" stroke-linecap="round"/>')
    return out


def sheep(x, y, s=1.0, flip=False):
    t = f'translate({x} {y}) scale({-s if flip else s} {s})'
    wool = ''.join(circle(cx, cy, r, C['white']) for cx, cy, r in [(-14, -4, 11), (0, -9, 12), (14, -4, 11), (-6, 3, 11), (8, 3, 11)])
    return (f'<g transform="{t}"><path d="M-12 8 v12 M-4 9 v12 M6 9 v12 M13 8 v12" stroke="{C["brown2"]}" stroke-width="3" stroke-linecap="round"/>'
            f'{wool}<ellipse cx="25" cy="-5" rx="8" ry="10" fill="{C["brown2"]}"/><circle cx="27" cy="-7" r="1.4" fill="{C["white"]}"/></g>')


def tree(x, y, s=1.0, canopy=C['sage3'], dark=C['sage4']):
    return (f'<g transform="translate({x} {y}) scale({s})"><path d="M-5 0 Q-3 -30 -6 -55 L6 -55 Q3 -30 5 0 Z" fill="{C["brown"]}"/>'
            f'{circle(-20, -62, 22, dark)}{circle(18, -64, 24, dark)}{circle(0, -82, 28, canopy)}{circle(-24, -70, 18, canopy)}{circle(24, -72, 18, canopy)}</g>')


def stars(n, seed, area=(0, 0, W, 160)):
    rnd = random.Random(seed)
    out = ''
    for _ in range(n):
        x = rnd.uniform(area[0], area[2])
        y = rnd.uniform(area[1], area[3])
        r = rnd.choice([0.9, 1.1, 1.3, 1.6, 2.2])
        out += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="{r}" fill="#fff6dc" opacity="{rnd.uniform(0.5, 1):.2f}"/>'
    return out


def flowers(items):
    out = ''
    for x, y, color in items:
        out += f'<path d="M{x} {y} v14" stroke="{C["sage4"]}" stroke-width="2"/>'
        out += ''.join(circle(x + dx, y + dy, 3.6, color) for dx, dy in [(-4, 0), (4, 0), (0, -4), (0, 4)]) + circle(x, y, 2.6, C['gold'])
    return out


def build():
    os.makedirs(OUT, exist_ok=True)

    # John: "The light shines in the darkness" (John 1:5). A clay lamp glowing at night.
    svg('john',
        bg('url(#sky)') + stars(45, 1, (0, 0, W, 200)) + circle(320, 160, 170, 'url(#glow)') +
        f'<rect y="222" width="{W}" height="58" fill="#1c2639"/>'
        f'<path d="M244 197 C222 196 222 172 246 177" fill="none" stroke="{C["terra"]}" stroke-width="10" stroke-linecap="round"/>'
        f'<ellipse cx="312" cy="203" rx="72" ry="24" fill="{C["terra"]}"/>'
        f'<path d="M352 188 Q390 180 410 186 Q414 198 386 206 Q364 210 352 207 Z" fill="{C["terra"]}"/>'
        f'<ellipse cx="300" cy="190" rx="38" ry="9" fill="{C["terra2"]}"/>'
        f'<ellipse cx="312" cy="224" rx="60" ry="5" fill="#141c2b"/>'
        f'<path d="M408 132 C424 152 426 168 408 182 C390 168 392 152 408 132 Z" fill="{C["gold"]}"/>'
        f'<path d="M408 152 C415 162 416 170 408 178 C400 170 401 162 408 152 Z" fill="{C["white"]}"/>',
        grad('sky', '#1f2a42', '#3a4a6c') + glow('glow', '#f7cf7c', 0.55))

    # Joseph: Egypt, where the slave became ruler. Pyramids, a palm and the desert sun.
    svg('joseph',
        bg('url(#sky)') + circle(468, 86, 36, C['gold']) + circle(468, 86, 60, 'url(#glow)') +
        f'<path d="M470 120 L540 206 L400 206 Z" fill="#e8c48f"/><path d="M470 120 L540 206 L470 206 Z" fill="#d7a96d"/>'
        f'<path d="M300 72 L430 210 L170 210 Z" fill="#ebc791"/><path d="M300 72 L430 210 L300 210 Z" fill="#d6a463"/>'
        + hill([(0, 214), (200, 202), (420, 216), (640, 200)], H, '#efd4a6') + hill([(0, 246), (260, 232), (640, 248)], H, '#e5c48e') +
        f'<path d="M110 250 Q100 200 118 150" fill="none" stroke="{C["brown"]}" stroke-width="9" stroke-linecap="round"/>'
        + ''.join(f'<ellipse cx="{118 + math.cos(a)*26:.0f}" cy="{150 + math.sin(a)*12:.0f}" rx="30" ry="8" fill="{C["sage3"]}" transform="rotate({math.degrees(a):.0f} {118 + math.cos(a)*26:.0f} {150 + math.sin(a)*12:.0f})"/>'
                  for a in [-2.8, -2.0, -1.2, -0.4, 0.4]) + circle(118, 150, 6, C['brown2']),
        grad('sky', '#f8dcc0', '#fbf0e0') + glow('glow', '#f7d38a', 0.6))

    # Ruth: the barley harvest in Boaz's field at Bethlehem.
    stalks = ''
    rnd = random.Random(7)
    for i, x in enumerate(range(24, W, 40)):
        top = 222 + rnd.uniform(-14, 14)
        lean = rnd.uniform(-8, 8)
        stalks += f'<path d="M{x} {H} Q{x + lean/2:.0f} {(top + H)/2:.0f} {x + lean:.0f} {top:.0f}" fill="none" stroke="#c99a45" stroke-width="2"/>'
        for k in range(4):
            gy = top - 4 - k * 7
            stalks += f'<ellipse cx="{x + lean - 4:.0f}" cy="{gy:.0f}" rx="3" ry="5.5" fill="#d9ab52" transform="rotate(-25 {x + lean - 4:.0f} {gy:.0f})"/>'
            stalks += f'<ellipse cx="{x + lean + 4:.0f}" cy="{gy:.0f}" rx="3" ry="5.5" fill="#d9ab52" transform="rotate(25 {x + lean + 4:.0f} {gy:.0f})"/>'
    svg('ruth',
        bg('url(#sky)') + circle(330, 158, 66, '#f8dc9e') + circle(330, 158, 110, 'url(#glow)') +
        hill([(0, 168), (180, 150), (360, 172), (520, 150), (640, 162)], H, C['sage2']) +
        hill([(0, 196), (240, 178), (460, 196), (640, 182)], H, '#e8c777') + hill([(0, 232), (320, 214), (640, 230)], H, '#e0b862') + stalks
        + birds([(150, 70, 1), (178, 84, 0.8)]),
        grad('sky', '#f7d9bd', '#fcf2e3') + glow('glow', '#fbe3a8', 0.6))

    # Jonah: the little ship on the sea, and the great fish below.
    waves = 'M0 132 ' + ''.join(f'Q{x + 20} {122} {x + 40} {132} ' for x in range(0, W, 40)) + f'L{W} {H} L0 {H} Z'
    svg('jonah',
        bg('url(#sky)') + cloud(120, 56, 1.6, '#b9c9d4') + cloud(250, 40, 1.1, '#cbd8e0') + cloud(520, 60, 1.4, '#b9c9d4') +
        f'<path d="{waves}" fill="{C["sea"]}"/><rect y="170" width="{W}" height="{H-170}" fill="url(#deep)"/>'
        f'<path d="M398 124 L486 124 Q478 146 446 148 L418 148 Q404 144 398 124 Z" fill="{C["brown"]}"/>'
        f'<path d="M442 124 V62" stroke="{C["brown2"]}" stroke-width="4"/><path d="M446 66 L446 118 L486 118 Z" fill="{C["white"]}"/>'
        f'<path d="M438 70 L438 118 L408 118 Z" fill="#efe5d4"/>'
        f'<ellipse cx="250" cy="222" rx="118" ry="38" fill="{C["sea3"]}"/>'
        f'<path d="M138 222 L92 192 Q100 222 92 252 Z" fill="{C["sea3"]}"/>'
        f'<path d="M230 186 Q250 168 276 186 Z" fill="{C["sea3"]}"/>'
        f'<path d="M260 232 Q320 238 366 222" fill="none" stroke="#2e5873" stroke-width="3" stroke-linecap="round"/>'
        + circle(330, 212, 5, C['white']) + circle(331, 212, 2.4, C['navy']) +
        circle(382, 196, 5, '#cfe3ee') + circle(394, 180, 3.5, '#cfe3ee') + circle(388, 166, 2.5, '#cfe3ee'),
        grad('sky', '#dfe9ee', '#f3efe6') + grad('deep', C['sea'], C['sea2']))

    # David: the shepherd's hills, his sheep, and five smooth stones from the stream (1 Samuel 17:40).
    stones = ''.join(f'<ellipse cx="{x}" cy="{y}" rx="9" ry="6.5" fill="{c}"/>' for x, y, c in
                     [(452, 238, '#c9bfb0'), (472, 246, '#bdb2a1'), (492, 236, '#d3cabd'), (466, 228, '#bdb2a1'), (486, 250, '#c9bfb0')])
    svg('david',
        bg('url(#sky)') + circle(130, 70, 30, C['gold']) + circle(130, 70, 56, 'url(#glow)') +
        hill([(0, 150), (160, 120), (330, 150), (500, 118), (640, 140)], H, C['sage2']) +
        hill([(0, 196), (220, 170), (430, 192), (640, 172)], H, C['sage']) +
        f'<path d="M640 214 C560 214 540 236 470 252 C420 262 400 280 380 280 L640 280 Z" fill="{C["sky2"]}"/>'
        f'<path d="M640 226 C580 226 560 244 500 258" fill="none" stroke="#e6f1f6" stroke-width="3" stroke-linecap="round"/>'
        + stones + sheep(170, 214, 1.0) + sheep(250, 228, 0.9, flip=True) + sheep(320, 204, 0.75) +
        f'<path d="M96 262 V170 Q96 150 112 150 Q126 150 126 164" fill="none" stroke="{C["brown"]}" stroke-width="6" stroke-linecap="round"/>',
        grad('sky', '#e2eef2', '#f7f2e8') + glow('glow', '#f7d38a', 0.5))

    # The first Easter: sunrise over the garden, the stone rolled away, the tomb empty.
    svg('easter',
        bg('url(#sky)') + circle(452, 178, 62, '#fbe0a0') + circle(452, 178, 130, 'url(#glow)') +
        hill([(0, 188), (180, 170), (380, 190), (640, 176)], H, C['sage2']) +
        f'<path d="M120 236 C120 150 180 112 260 116 C330 120 360 170 362 236 Z" fill="{C["stone"]}"/>'
        f'<path d="M190 236 V196 Q190 170 216 170 Q242 170 242 196 V236 Z" fill="#4f4438"/>'
        + hill([(0, 236), (320, 228), (640, 240)], H, C['sage3']) +
        circle(300, 214, 34, '#c8b391') + circle(292, 206, 22, '#d4c2a4') +
        flowers([(80, 238, C['white']), (102, 248, C['peach']), (400, 244, C['white']), (520, 236, C['peach']), (560, 250, C['white']), (606, 240, C['peach'])])
        + birds([(520, 80, 1), (548, 94, 0.8), (500, 100, 0.7)]),
        grad('sky', '#f6cfb0', '#fdf1de') + glow('glow', '#fde7b0', 0.75))

    # Psalms: "He leads me beside still waters" (Psalm 23). A quiet lake, a tree and a resting sheep.
    svg('psalms',
        bg('url(#sky)') + circle(500, 72, 28, C['gold']) + circle(500, 72, 54, 'url(#glow)') +
        hill([(0, 146), (200, 124), (420, 150), (640, 128)], H, C['sage2']) +
        f'<ellipse cx="380" cy="200" rx="230" ry="34" fill="{C["sky2"]}"/>'
        f'<path d="M260 196 H360 M400 206 H500 M300 214 H380" stroke="#e8f2f6" stroke-width="3" stroke-linecap="round"/>'
        + hill([(0, 214), (160, 200), (320, 236), (640, 238)], H, C['sage']) + tree(110, 214, 1.15) + sheep(220, 238, 0.85)
        + birds([(300, 70, 1), (326, 84, 0.8)]),
        grad('sky', '#e5eff2', '#f8f3ea') + glow('glow', '#f7d38a', 0.5))

    # The Sermon on the Mount: a hillside by the lake, "the birds of the air" and "the lilies of the field".
    svg('sermon',
        bg('url(#sky)') + circle(120, 64, 26, C['gold']) + circle(120, 64, 50, 'url(#glow)') +
        hill([(0, 138), (300, 128), (640, 136)], H, '#b7cbd6') + f'<rect y="146" width="{W}" height="40" fill="{C["sky2"]}"/>'
        f'<path d="M60 160 H180 M380 168 H520" stroke="#e8f2f6" stroke-width="3" stroke-linecap="round"/>'
        + hill([(0, 230), (180, 198), (380, 150), (520, 170), (640, 196)], H, C['sage2']) +
        hill([(0, 250), (300, 232), (640, 244)], H, C['sage3']) +
        flowers([(70, 250, C['white']), (120, 258, C['peach']), (190, 244, C['white']), (260, 252, C['peach']), (330, 240, C['white']),
                 (400, 252, C['white']), (470, 246, C['peach']), (540, 254, C['white']), (600, 244, C['peach'])])
        + birds([(300, 66, 1.1), (330, 52, 0.9), (360, 72, 0.8)]),
        grad('sky', '#e3eef3', '#f8f3ea') + glow('glow', '#f7d38a', 0.5))

    # Mark: a fishing boat on the Sea of Galilee, where Jesus called the fishermen.
    svg('mark',
        bg('url(#sky)') + circle(470, 92, 30, C['gold']) + circle(470, 92, 58, 'url(#glow)') +
        hill([(0, 142), (140, 118), (300, 140), (470, 122), (640, 138)], H, C['sage2']) +
        f'<rect y="150" width="{W}" height="{H-150}" fill="url(#lake)"/>'
        f'<path d="M80 176 H200 M420 196 H560 M240 240 H380" stroke="#e8f2f6" stroke-width="3" stroke-linecap="round"/>'
        f'<path d="M222 192 L392 192 Q378 222 338 224 L270 224 Q238 220 222 192 Z" fill="{C["brown"]}"/>'
        f'<path d="M226 200 H388" stroke="{C["brown2"]}" stroke-width="3"/>'
        f'<path d="M304 192 V88" stroke="{C["brown2"]}" stroke-width="4"/><path d="M308 94 L308 184 L372 184 Z" fill="{C["white"]}"/>'
        f'<path d="M374 198 Q402 214 404 250" fill="none" stroke="#a48a63" stroke-width="2" stroke-dasharray="3 4"/>'
        f'<ellipse cx="306" cy="232" rx="80" ry="5" fill="{C["sea2"]}" opacity=".5"/>'
        + birds([(140, 70, 1), (166, 82, 0.8)]),
        grad('sky', '#e3eef3', '#f8f3ea') + grad('lake', C['sea'], C['sea2']) + glow('glow', '#f7d38a', 0.5))

    # Genesis: "Look toward heaven, and number the stars" (Genesis 15:5). Abraham's tents under the night sky.
    svg('genesis',
        bg('url(#sky)') + stars(110, 3, (0, 0, W, 190)) +
        f'<path d="M520 40 A26 26 0 1 0 546 76 A20 20 0 1 1 520 40 Z" fill="#fbe7b5"/>'
        + hill([(0, 214), (220, 200), (420, 216), (640, 204)], H, '#4a4152') + hill([(0, 246), (320, 232), (640, 246)], H, '#3b3444') +
        f'<path d="M190 236 L250 170 L310 236 Z" fill="{C["sand2"]}"/><path d="M250 170 L310 236 L250 236 Z" fill="{C["sand3"]}"/>'
        f'<path d="M238 236 L250 204 L262 236 Z" fill="{C["gold"]}"/>'
        f'<path d="M330 236 L372 190 L414 236 Z" fill="{C["terra"]}"/><path d="M372 190 L414 236 L372 236 Z" fill="{C["terra2"]}"/>'
        + circle(250, 230, 50, 'url(#glow)'),
        grad('sky', '#1c2640', '#3c4a70') + glow('glow', '#f7cf7c', 0.35))

    # Romans: the letter went to the church in the capital of the empire. A Roman aqueduct and cypress trees.
    arches = ''
    band = '#e4cba6'
    shade = '#d3b385'
    piers = list(range(70, 600, 76))
    arches += f'<rect x="52" y="86" width="560" height="32" fill="{band}"/><rect x="52" y="86" width="560" height="6" fill="#ecd7b8"/><rect x="52" y="118" width="560" height="5" fill="{shade}"/>'
    for i in range(len(piers) - 1):
        x1, x2 = piers[i] + 22, piers[i + 1]
        r = (x2 - x1) / 2
        arches += f'<path d="M{x1} 123 V{150} A{r} {r} 0 0 1 {x2} {150} V123 Z" fill="{band}"/>'
    for x in piers:
        arches += f'<rect x="{x}" y="118" width="22" height="120" fill="{band}"/><rect x="{x + 15}" y="118" width="7" height="120" fill="{shade}"/>'
    svg('romans',
        bg('url(#sky)') + circle(130, 62, 26, C['gold']) + circle(130, 62, 52, 'url(#glow)') +
        hill([(0, 190), (300, 176), (640, 192)], H, C['sage']) +
        arches +
        hill([(0, 236), (320, 226), (640, 238)], H, C['sage2']) +
        ''.join(f'<ellipse cx="{x}" cy="{y}" rx="12" ry="{h}" fill="{C["sage4"]}"/>' for x, y, h in [(30, 206, 40), (56, 214, 30), (590, 204, 44), (616, 214, 32)]),
        grad('sky', '#f6dcc4', '#fcf3e6') + glow('glow', '#f7d38a', 0.5))

    # Proverbs: wisdom "is a tree of life to those who take hold of her" (Proverbs 3:18).
    fruit = ''.join(circle(x, y, 5, C['terra']) for x, y in [(292, 104), (346, 92), (318, 132), (370, 124), (270, 136), (330, 70)])
    svg('proverbs',
        bg('url(#sky)') + circle(520, 70, 26, C['gold']) + circle(520, 70, 50, 'url(#glow)') +
        hill([(0, 196), (240, 180), (440, 198), (640, 184)], H, C['sage']) +
        tree(320, 214, 1.7) + fruit + hill([(0, 246), (320, 236), (640, 250)], H, C['sage2']) +
        flowers([(120, 246, C['white']), (160, 256, C['peach']), (480, 250, C['white'])]),
        grad('sky', '#e5eff2', '#f8f3ea') + glow('glow', '#f7d38a', 0.5))

    # The New Testament in 90 days: a road toward the sunrise.
    svg('new-testament',
        bg('url(#sky)') + circle(320, 150, 48, '#fbe0a0') + circle(320, 150, 120, 'url(#glow)') +
        hill([(0, 150), (180, 134), (320, 152), (480, 132), (640, 148)], H, C['sage2']) +
        hill([(0, 196), (240, 176), (420, 194), (640, 178)], H, C['sage']) +
        f'<path d="M260 280 C300 240 400 224 330 196 C310 188 318 170 322 160 L326 160 C328 172 326 186 344 194 C430 226 370 250 400 280 Z" fill="{C["sand"]}"/>'
        + hill([(0, 250), (160, 238), (260, 262), (640, 262)], H, C['sage3']) + tree(90, 246, 0.8) + tree(560, 250, 0.9)
        + birds([(420, 90, 1), (446, 104, 0.8)]),
        grad('sky', '#f6d3b6', '#fcf2e3') + glow('glow', '#fde7b0', 0.7))

    # The whole Bible in a year: a long road through the mountains.
    svg('whole-bible',
        bg('url(#sky)') + circle(470, 70, 28, C['gold']) + circle(470, 70, 56, 'url(#glow)') +
        f'<path d="M60 190 L190 70 L320 190 Z" fill="#a8bccf"/><path d="M190 70 L320 190 L190 190 Z" fill="#8ea6bd"/>'
        f'<path d="M190 70 L214 92 L202 100 L190 90 L178 100 L166 92 Z" fill="{C["white"]}"/>'
        f'<path d="M250 190 L400 52 L550 190 Z" fill="#b6c8d8"/><path d="M400 52 L550 190 L400 190 Z" fill="#9bb2c6"/>'
        f'<path d="M400 52 L428 78 L414 86 L400 76 L386 86 L372 78 Z" fill="{C["white"]}"/>'
        + hill([(0, 186), (200, 172), (420, 190), (640, 176)], H, C['sage2']) +
        f'<path d="M150 280 C190 250 330 240 300 220 C280 206 340 198 388 194 L394 196 C350 202 300 210 318 222 C350 244 250 260 250 280 Z" fill="{C["sand"]}"/>'
        + hill([(0, 236), (220, 226), (420, 244), (640, 232)], H, C['sage3']) + tree(520, 236, 0.85) + tree(600, 246, 0.7) + tree(60, 244, 0.75),
        grad('sky', '#e1ecf2', '#f8f3ea') + glow('glow', '#f7d38a', 0.5))


if __name__ == '__main__':
    build()
    print('wrote', sorted(os.listdir(OUT)))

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


    # --- Plans added for the plans refresh ---

    # Peace: "Look at the birds of the air" (Matthew 6:26). A still lake at evening, a branch and two small birds.
    svg('peace',
        bg('url(#sky)') + circle(470, 118, 40, '#fbe3b4') + circle(470, 118, 96, 'url(#glow)') +
        hill([(0, 150), (200, 132), (400, 154), (640, 136)], H, '#c9d6dd') +
        f'<rect y="160" width="{W}" height="{H-160}" fill="url(#lake)"/>'
        f'<ellipse cx="470" cy="190" rx="36" ry="4" fill="#fbe3b4" opacity=".55"/><ellipse cx="470" cy="204" rx="22" ry="3" fill="#fbe3b4" opacity=".4"/>'
        f'<path d="M90 200 H210 M300 226 H420 M500 246 H600" stroke="#eef5f8" stroke-width="3" stroke-linecap="round"/>'
        f'<path d="M0 74 Q90 70 170 92 Q200 100 230 96" fill="none" stroke="{C["brown2"]}" stroke-width="6" stroke-linecap="round"/>'
        + ''.join(f'<ellipse cx="{x}" cy="{y}" rx="12" ry="5" fill="{C["sage3"]}" transform="rotate({r} {x} {y})"/>' for x, y, r in [(60, 64, -20), (120, 80, 25), (196, 88, -15), (226, 104, 30)]) +
        f'<g transform="translate(150 78)"><ellipse rx="11" ry="8" fill="{C["terra"]}"/>{circle(9, -5, 6, C["terra"])}<path d="M14 -6 l6 2 l-6 2z" fill="{C["gold2"]}"/><path d="M-10 0 l-10 4 l10 2z" fill="{C["terra2"]}"/>{circle(11, -6, 1.3, C["navy"])}</g>'
        + birds([(330, 70, 1), (356, 84, 0.8)]),
        grad('sky', '#e9d9e6', '#f8efe4') + grad('lake', '#b9d0dc', '#8fb3c6') + glow('glow', '#fbe3b4', 0.6))

    # Prayer: early morning. A small house with a lamp in the window, and the sun coming up behind the hills.
    rays = ''.join(f'<path d="M320 196 L{320 + math.cos(a)*420:.0f} {196 + math.sin(a)*420:.0f}" stroke="#fde7b0" stroke-width="16" opacity=".35"/>' for a in [-2.9, -2.5, -2.1, -1.57, -1.05, -0.65, -0.25])
    svg('prayer',
        bg('url(#sky)') + rays + circle(320, 196, 60, '#fbe0a0') + circle(320, 196, 130, 'url(#glow)') +
        hill([(0, 196), (200, 176), (420, 196), (640, 180)], H, C['sage2']) + hill([(0, 236), (320, 222), (640, 238)], H, C['sage3']) +
        f'<rect x="420" y="170" width="110" height="72" fill="{C["cream"]}"/><path d="M408 174 L475 128 L542 174 Z" fill="{C["terra"]}"/>'
        f'<rect x="440" y="192" width="26" height="24" rx="3" fill="{C["gold"]}"/><path d="M453 192 V216 M440 204 H466" stroke="{C["terra2"]}" stroke-width="2"/>'
        f'<rect x="488" y="200" width="24" height="42" rx="12" fill="{C["brown"]}"/>' + circle(453, 204, 36, 'url(#lamp)') + tree(120, 244, 0.9) + birds([(220, 90, 1), (246, 104, 0.8)]),
        grad('sky', '#f3c9b2', '#fcefdc') + glow('glow', '#fde7b0', 0.75) + glow('lamp', '#f9d27c', 0.5))

    # Forgiveness: "While he was still a long way off, his father saw him" (Luke 15:20). A long road home to an open door.
    svg('forgiveness',
        bg('url(#sky)') + circle(170, 120, 44, '#fbd9a0') + circle(170, 120, 110, 'url(#glow)') +
        hill([(0, 170), (200, 150), (430, 170), (640, 152)], H, C['sage2']) +
        f'<path d="M80 280 C160 250 260 240 330 214 C380 196 430 186 470 182 L480 184 C440 192 400 204 360 222 C300 250 260 262 250 280 Z" fill="{C["sand"]}"/>'
        f'<rect x="470" y="136" width="96" height="58" fill="{C["cream"]}"/><path d="M460 140 L518 104 L576 140 Z" fill="{C["terra"]}"/>'
        f'<rect x="506" y="156" width="24" height="38" rx="12" fill="#f7d58e"/>' + circle(518, 176, 40, 'url(#door)') +
        hill([(0, 238), (180, 226), (300, 250), (640, 236)], H, C['sage3']) + tree(600, 230, 0.7) +
        flowers([(60, 246, C['white']), (420, 246, C['peach']), (560, 252, C['white'])]),
        grad('sky', '#f6cdb4', '#fdf0de') + glow('glow', '#fde3b0', 0.7) + glow('door', '#f9d27c', 0.55))

    # Love: "I am the vine; you are the branches" (John 15:5). A vine heavy with grapes.
    grapes = ''
    for gx, gy in [(210, 150), (330, 136), (450, 152)]:
        for row in range(5):
            for k in range(5 - row):
                grapes += circle(gx - (4 - row) * 7 + k * 14, gy + row * 12, 7.5, '#8a5a8c' if (row + k) % 2 else '#9d6aa0')
    svg('love',
        bg('url(#sky)') + circle(520, 70, 26, C['gold']) + circle(520, 70, 52, 'url(#glow)') +
        hill([(0, 200), (240, 186), (440, 204), (640, 190)], H, C['sage']) +
        f'<path d="M60 270 V120 M580 270 V120" stroke="{C["brown"]}" stroke-width="8" stroke-linecap="round"/>'
        f'<path d="M50 120 H590" stroke="{C["brown"]}" stroke-width="6" stroke-linecap="round"/>'
        f'<path d="M60 270 Q70 180 60 130 Q160 100 260 128 Q360 150 460 122 Q540 104 580 128" fill="none" stroke="{C["brown2"]}" stroke-width="7" stroke-linecap="round"/>'
        + ''.join(f'<path d="M{x} {y} q14 -22 30 -4 q-2 20 -30 4z" fill="{c}"/>' for x, y, c in [(100, 118, C['sage3']), (170, 112, C['sage4']), (250, 124, C['sage3']), (300, 134, C['sage4']), (380, 136, C['sage3']), (420, 126, C['sage4']), (500, 112, C['sage3']), (548, 118, C['sage4'])])
        + grapes + hill([(0, 252), (320, 242), (640, 254)], H, C['sage2']),
        grad('sky', '#efe3ef', '#f9f2ea') + glow('glow', '#f7d38a', 0.5))

    # The big story: "the river of the water of life … and the tree of life" (Revelation 22:1–2).
    svg('big-story',
        bg('url(#sky)') + circle(320, 96, 46, '#fbe0a0') + circle(320, 96, 120, 'url(#glow)') +
        hill([(0, 160), (200, 140), (420, 162), (640, 144)], H, C['sage2']) + hill([(0, 200), (240, 184), (440, 200), (640, 188)], H, C['sage']) +
        f'<path d="M300 280 C300 240 340 230 330 206 C324 194 320 188 322 180 L330 180 C332 190 340 196 352 210 C380 240 380 260 420 280 Z" fill="{C["sky2"]}"/>'
        f'<path d="M340 270 C346 250 356 236 344 214" fill="none" stroke="#eef5f8" stroke-width="3" stroke-linecap="round"/>'
        + tree(200, 250, 1.25) + ''.join(circle(x, y, 5, C['terra']) for x, y in [(184, 160), (214, 150), (196, 184), (226, 176), (170, 178)])
        + tree(470, 252, 1.15) + ''.join(circle(x, y, 5, C['gold2']) for x, y in [(456, 166), (486, 156), (470, 188), (500, 180)])
        + birds([(520, 70, 1), (546, 84, 0.8), (110, 80, 0.9)]),
        grad('sky', '#f6d6bc', '#fcf3e6') + glow('glow', '#fde7b0', 0.7))

    # Parables: "A farmer went out to sow his seed" (Matthew 13:3). A ploughed field, and birds after the seed.
    rows = ''.join(f'<path d="M{-40 + i*20} {H} Q{200 + i*14} {200} {320 + i*6} {176}" fill="none" stroke="{"#b99367" if i % 2 else "#c9a57a"}" stroke-width="7"/>' for i in range(0, 36))
    svg('parables',
        bg('url(#sky)') + circle(130, 70, 28, C['gold']) + circle(130, 70, 56, 'url(#glow)') +
        hill([(0, 170), (220, 156), (420, 172), (640, 158)], H, C['sage2']) +
        f'<path d="M0 {H} L0 196 Q320 168 640 196 L640 {H} Z" fill="#d4b088"/>' + rows +
        ''.join(f'<ellipse cx="{x}" cy="{y}" rx="2.4" ry="1.6" fill="{C["cream"]}"/>' for x, y in [(240, 230), (262, 214), (300, 240), (330, 222), (380, 248), (410, 228), (452, 240)])
        + tree(560, 196, 0.9) + birds([(300, 120, 1.1), (330, 106, 0.9), (360, 128, 0.8)]),
        grad('sky', '#e6eef1', '#f8f2e8') + glow('glow', '#f7d38a', 0.5))

    # Moses: "the waters were a wall to them on their right hand and on their left" (Exodus 14:22).
    svg('moses',
        bg('url(#sky)') + circle(320, 70, 30, C['gold']) + circle(320, 70, 64, 'url(#glow)') +
        f'<path d="M0 120 Q120 100 220 116 Q250 180 262 280 L0 280 Z" fill="url(#wall)"/>'
        f'<path d="M640 120 Q520 100 420 116 Q390 180 378 280 L640 280 Z" fill="url(#wall)"/>'
        f'<path d="M30 140 Q120 126 200 140 M40 180 Q130 166 220 182 M30 222 Q130 210 236 226" fill="none" stroke="#d7e9f1" stroke-width="3" stroke-linecap="round" opacity=".7"/>'
        f'<path d="M610 140 Q520 126 440 140 M600 180 Q510 166 420 182 M610 222 Q510 210 404 226" fill="none" stroke="#d7e9f1" stroke-width="3" stroke-linecap="round" opacity=".7"/>'
        f'<path d="M262 280 Q268 180 236 128 L404 128 Q372 180 378 280 Z" fill="{C["sand"]}"/>'
        f'<path d="M300 280 Q306 200 318 132 L322 132 Q334 200 340 280 Z" fill="{C["sand2"]}"/>',
        grad('sky', '#f3dcc4', '#fbf1e4') + grad('wall', C['sea'], C['sea3']) + glow('glow', '#f7d38a', 0.6))

    # Elijah: fire on Mount Carmel, and "a cloud as small as a man's hand" rising from the sea (1 Kings 18).
    svg('elijah',
        bg('url(#sky)') + cloud(520, 70, 0.6, '#c9d6dd') +
        f'<rect y="210" width="{W}" height="70" fill="{C["sea"]}"/><path d="M380 230 H480 M500 252 H600" stroke="#e8f2f6" stroke-width="3" stroke-linecap="round"/>'
        f'<path d="M0 280 L0 200 Q140 100 240 92 Q320 96 420 200 L420 280 Z" fill="#b19a7a"/><path d="M240 92 Q320 96 420 200 L420 280 L260 280 Z" fill="#9c8464"/>'
        + ''.join(f'<rect x="{214 + (i % 4) * 14}" y="{80 - (i // 4) * 10}" width="13" height="9" rx="2" fill="{C["stone"]}"/>' for i in range(8)) +
        circle(242, 50, 54, 'url(#fire)') +
        f'<path d="M242 8 C262 34 266 52 250 70 L234 70 C220 52 224 32 242 8 Z" fill="{C["gold2"]}"/><path d="M242 30 C252 44 252 56 244 68 L240 68 C232 56 232 44 242 30 Z" fill="{C["white"]}"/>'
        f'<path d="M222 34 C232 48 232 60 228 70 L218 70 C210 58 214 46 222 34 Z" fill="{C["terra"]}"/><path d="M264 30 C272 46 272 60 266 70 L256 70 C252 56 256 42 264 30 Z" fill="{C["terra"]}"/>',
        grad('sky', '#f4d6c0', '#fbf0e2') + glow('fire', '#f7b54f', 0.7))

    # Esther: the palace at Susa, with its tall columns, and a crown.
    cols = ''.join(f'<rect x="{x}" y="130" width="16" height="104" fill="{C["sand"]}"/><rect x="{x - 6}" y="122" width="28" height="10" rx="3" fill="{C["sand3"]}"/><rect x="{x + 11}" y="130" width="5" height="104" fill="{C["sand2"]}"/>' for x in range(170, 470, 46))
    svg('esther',
        bg('url(#sky)') + circle(530, 76, 28, C['gold']) + circle(530, 76, 56, 'url(#glow)') +
        hill([(0, 200), (240, 190), (440, 204), (640, 194)], H, '#e8cfa6') +
        f'<path d="M140 122 H500 L480 100 H160 Z" fill="{C["sand3"]}"/><rect x="140" y="232" width="360" height="12" fill="{C["sand3"]}"/>' + cols +
        f'<path d="M290 92 L300 66 L312 84 L320 58 L328 84 L340 66 L350 92 Z" fill="{C["gold"]}"/>' + circle(320, 58, 4, C['terra']) +
        hill([(0, 250), (320, 242), (640, 252)], H, '#dfc08f') + tree(80, 250, 0.8) + tree(580, 252, 0.8),
        grad('sky', '#eedcf0', '#fbf1e6') + glow('glow', '#f7d38a', 0.5))

    # Daniel: night in Babylon. A sleeping lion, and an angel's light (Daniel 6:22).
    svg('daniel',
        bg('url(#sky)') + stars(70, 9, (0, 0, W, 170)) + circle(320, 60, 80, 'url(#glow)') +
        f'<path d="M520 40 A26 26 0 1 0 546 76 A20 20 0 1 1 520 40 Z" fill="#fbe7b5"/>'
        + hill([(0, 214), (240, 204), (420, 218), (640, 206)], H, '#4a4152') +
        f'<g transform="translate(310 226)"><ellipse cx="0" cy="0" rx="86" ry="26" fill="#d9a35a"/>'
        f'<circle cx="-78" cy="-14" r="34" fill="#a8693a"/><circle cx="-80" cy="-12" r="20" fill="#e2b06a"/>'
        f'<path d="M-90 -14 q4 4 8 0 M-76 -14 q4 4 8 0" stroke="#5b3a1e" stroke-width="2" fill="none" stroke-linecap="round"/>'
        f'<path d="M84 4 Q120 0 118 -22" stroke="#d9a35a" stroke-width="6" fill="none" stroke-linecap="round"/>{circle(118, -24, 7, "#a8693a")}</g>'
        + hill([(0, 258), (320, 250), (640, 260)], H, '#3b3444'),
        grad('sky', '#1f2944', '#3d4a6e') + glow('glow', '#f7e2b0', 0.45))

    # Acts: Paul's ship on the Mediterranean, the coast of a new city ahead.
    svg('acts',
        bg('url(#sky)') + circle(150, 92, 34, C['gold']) + circle(150, 92, 70, 'url(#glow)') +
        f'<path d="M420 160 L420 132 L450 132 L450 120 L480 120 L480 136 L520 136 L520 126 L560 126 L560 160 Z" fill="#e6d3b4"/>'
        + hill([(380, 164), (500, 150), (640, 156)], H, C['sage2']) +
        f'<rect y="166" width="{W}" height="{H-166}" fill="url(#sea)"/>'
        f'<path d="M40 200 H160 M420 210 H560 M240 256 H380" stroke="#e8f2f6" stroke-width="3" stroke-linecap="round"/>'
        f'<path d="M188 204 L356 204 Q344 232 306 236 L236 236 Q204 230 188 204 Z" fill="{C["brown"]}"/>'
        f'<path d="M270 204 V96" stroke="{C["brown2"]}" stroke-width="4"/><path d="M226 104 H314 L306 190 H234 Z" fill="{C["white"]}"/>'
        f'<path d="M226 104 H314" stroke="{C["brown2"]}" stroke-width="3"/><path d="M356 204 L380 190" stroke="{C["brown2"]}" stroke-width="3"/>'
        + birds([(420, 80, 1), (446, 94, 0.8)]),
        grad('sky', '#f4dcc6', '#fbf2e6') + grad('sea', C['sea'], C['sea2']) + glow('glow', '#f7d38a', 0.55))

    # Philippians: joy from a prison cell. A barred window full of light, and a bird on the sill.
    bars = ''.join(f'<rect x="{x}" y="70" width="8" height="150" rx="3" fill="#7d6d5c"/>' for x in range(252, 392, 34))
    svg('philippians',
        bg('#e4d6c2') + ''.join(f'<rect x="{x}" y="{y}" width="58" height="26" rx="3" fill="#dbcab2"/>' for y in range(10, 280, 32) for x in range(((y // 32) % 2) * -29, W, 62)) +
        f'<rect x="228" y="62" width="184" height="166" rx="8" fill="#8f7c66"/>'
        f'<rect x="240" y="72" width="160" height="146" fill="url(#out)"/>' + circle(352, 120, 22, C['gold']) + cloud(290, 110, 0.6, C['white']) + bars +
        f'<rect x="220" y="218" width="200" height="14" rx="4" fill="#a8927a"/>'
        f'<g transform="translate(392 206)"><ellipse rx="12" ry="9" fill="{C["sea2"]}"/>{circle(9, -6, 6.5, C["sea2"])}<path d="M15 -6 l6 2 l-6 2z" fill="{C["gold2"]}"/><path d="M-11 0 l-10 5 l10 2z" fill="{C["sea3"]}"/>{circle(11, -7, 1.3, C["navy"])}</g>'
        + circle(320, 145, 150, 'url(#glow)'),
        grad('out', '#cfe4ef', '#f7e8cf') + glow('glow', '#fde7b0', 0.35))

    # James: "the farmer waits for the precious fruit of the earth … until it receives the early and late rains" (James 5:7).
    rain = ''.join(f'<path d="M{x} {y} l-6 16" stroke="#9fbccd" stroke-width="2.4" stroke-linecap="round"/>' for x, y in [(400, 104), (430, 120), (460, 100), (490, 116), (520, 102), (550, 118), (420, 146), (470, 140), (510, 150), (540, 136)])
    sprouts = ''.join(f'<path d="M{x} {y} v-12 M{x} {y-8} q-8 -6 -12 -2 M{x} {y-10} q8 -6 12 -2" stroke="{C["sage4"]}" stroke-width="2.4" fill="none" stroke-linecap="round"/>' for y in (226, 248, 270) for x in range(40 + (y % 3) * 10, W, 56))
    svg('james',
        bg('url(#sky)') + cloud(470, 80, 1.8, '#b9c9d4') + cloud(380, 70, 1.0, '#cbd8e0') + rain + circle(130, 80, 26, C['gold']) + circle(130, 80, 52, 'url(#glow)') +
        hill([(0, 180), (220, 166), (420, 182), (640, 170)], H, C['sage2']) +
        f'<path d="M0 {H} L0 206 Q320 186 640 206 L640 {H} Z" fill="#c9a57a"/>' + sprouts,
        grad('sky', '#dfe8ee', '#f6f0e6') + glow('glow', '#f7d38a', 0.5))


if __name__ == '__main__':
    build()
    print('wrote', sorted(os.listdir(OUT)))

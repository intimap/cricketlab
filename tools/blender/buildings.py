"""The grounds' buildings, in pieces that repeat to any width: x across (seen from the field), y back from the front,
z up, in metres. src/render/y2k/y2k-buildings.js puts them together and stretches them to each ground's sizes."""
from math import cos, pi, sin

# What each face is painted with: the same names as PAINT in src/render/poster/solids.js. `team` is the building's trim.
PAINTS = ["paper", "brick", "dark", "stone", "window", "wood", "lamp", "team", "steel", "shirt", "skin", "hair", "legs"]

# The sizes they're built at.
PAV = dict(bay=3.4, depth=12.0, floor=5.2, eave=9.0, ridge=13.2)
STAND = dict(bay=6.0, depth=10.0, eave=6.0)
BOARD = dict(width=12.0, base=3.0, tall=7.5)


class Piece:
    def __init__(self):
        self.at, self.faces, self.paints = [], [], []

    def face(self, points, paint):
        n = len(self.at)
        self.at += points
        self.faces.append(tuple(range(n, n + len(points))))
        self.paints.append(PAINTS.index(paint))

    def solid(self, a, b, paint, caps=True):
        """Between two outlines with as many corners."""
        n, k = len(self.at), len(a)
        self.at += list(a) + list(b)
        for i in range(k):
            j = (i + 1) % k
            self.faces.append((n + i, n + j, n + k + j, n + k + i))
            self.paints.append(PAINTS.index(paint))
        if caps:
            self.faces += [tuple(range(n + k - 1, n - 1, -1)), tuple(range(n + k, n + 2 * k))]
            self.paints += [PAINTS.index(paint)] * 2

    def box(self, x0, x1, y0, y1, z0, z1, paint):
        ring = lambda z: [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]
        self.solid(ring(z0), ring(z1), paint)

    def turned(self, x, y, profile, paint, sides=8, spin=0.5):
        """A turned shape on a line straight up: profile [(radius, z) …]."""
        ring = lambda r, z: [(x + r * cos((i + spin) * 2 * pi / sides), y + r * sin((i + spin) * 2 * pi / sides), z) for i in range(sides)]
        rings = [ring(*p) for p in profile]
        n = len(self.at)
        for r in rings:
            self.at += r
        for j in range(len(rings) - 1):
            for i in range(sides):
                k = (i + 1) % sides
                self.faces.append((n + j * sides + i, n + j * sides + k, n + (j + 1) * sides + k, n + (j + 1) * sides + i))
                self.paints.append(PAINTS.index(paint))
        self.faces.append(tuple(range(n + (len(rings) - 1) * sides, n + len(rings) * sides)))
        self.paints.append(PAINTS.index(paint))

    def bar(self, a, b, r, paint, sides=4):
        """A straight rail or strut."""
        d = [q - p for p, q in zip(a, b)]
        l = sum(v * v for v in d) ** 0.5
        d = [v / l for v in d]
        u = (0, 0, 1) if abs(d[2]) < 0.9 else (1, 0, 0)
        s = (d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0])
        l = sum(v * v for v in s) ** 0.5
        s = [v / l for v in s]
        t = (d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0])
        ring = lambda p: [tuple(p[k] + r * (s[k] * cos((i + 0.5) * 2 * pi / sides) + t[k] * sin((i + 0.5) * 2 * pi / sides)) for k in range(3)) for i in range(sides)]
        self.solid(ring(a), ring(b), paint, caps=False)

    def front(self, outline, y0, y1, paint):
        """An outline [(x, z) …] seen from the front, y0 to y1 deep."""
        self.solid([(x, y0, z) for x, z in outline], [(x, y1, z) for x, z in outline], paint)

    def slab(self, x0, x1, side, thick, paint):
        """A sloping sheet right across: `side` [(y, z) …] along its top."""
        for (y0, z0), (y1, z1) in zip(side, side[1:]):
            self.solid([(x0, y0, z0 - thick), (x1, y0, z0 - thick), (x1, y1, z1 - thick), (x0, y1, z1 - thick)], [(x0, y0, z0), (x1, y0, z0), (x1, y1, z1), (x0, y1, z1)], paint)


def arch(cx, half, z0, z1, rise, steps=6):
    """A window's outline with a curved head."""
    return [(cx - half, z0), (cx + half, z0)] + [(cx + half * cos(i * pi / steps), z1 + rise * sin(i * pi / steps)) for i in range(steps + 1)]


def window(p, cx, half, z0, z1, rise=0.0, y=0.0, bars=1, sill=True):
    """Glass in a deep pale frame with glazing bars."""
    shape = (lambda grow: arch(cx, half + grow, z0 - grow, z1, rise + grow)) if rise else (lambda g: [(cx - half - g, z0 - g), (cx + half + g, z0 - g), (cx + half + g, z1 + g), (cx - half - g, z1 + g)])
    p.front(shape(0.16), y - 0.14, y, "stone")
    p.face([(x, y - 0.15, z) for x, z in shape(0.0)], "window")
    for i in range(bars):
        x = cx - half + 2 * half * (i + 1) / (bars + 1)
        p.box(x - 0.05, x + 0.05, y - 0.2, y - 0.14, z0, z1 + rise * 0.96, "paper")
    mid = z0 + (z1 - z0) * 0.62
    p.box(cx - half, cx + half, y - 0.2, y - 0.14, mid - 0.05, mid + 0.05, "paper")
    if sill:
        p.box(cx - half - 0.28, cx + half + 0.28, y - 0.32, y, z0 - 0.3, z0 - 0.14, "stone")


def roof_run(p, x0, x1, deep, eave, ridge, over=0.7):
    """A tiled roof right across, its ridge along the building, with its courses stepped."""
    mid, n = deep / 2, 5
    for back in (False, True):
        for i in range(n):
            a, b = i / n, (i + 1) / n
            y0, y1 = -over + (mid + over) * a, -over + (mid + over) * b + 0.12
            z0, z1 = eave - 0.35 + (ridge - eave + 0.35) * a, eave - 0.35 + (ridge - eave + 0.35) * b
            side = [(y0, z0 + 0.16), (y1, z1 + 0.05)]
            p.slab(x0, x1, [(deep - y, z) for y, z in side] if back else side, 0.12, "brick")
    p.box(x0, x1, mid - 0.2, mid + 0.2, ridge - 0.02, ridge + 0.24, "brick")


def railing(p, x0, x1, y, z, paint="paper", tall=1.0, step=0.42):
    p.box(x0, x1, y - 0.07, y + 0.07, z + tall - 0.1, z + tall, paint)
    p.box(x0, x1, y - 0.04, y + 0.04, z + 0.12, z + 0.2, paint)
    n = max(1, round((x1 - x0) / step))
    for i in range(n):
        x = x0 + (x1 - x0) * (i + 0.5) / n
        p.box(x - 0.045, x + 0.045, y - 0.04, y + 0.04, z + 0.2, z + tall - 0.1, paint)


def column(p, x, y, z0, z1, paint="paper", r=0.13):
    """Cast iron: a square foot, a slim shaft and a flared head."""
    p.box(x - r * 1.9, x + r * 1.9, y - r * 1.9, y + r * 1.9, z0, z0 + 0.35, paint)
    p.turned(x, y, [(r * 1.3, z0 + 0.35), (r, z0 + 0.6), (r * 0.85, z1 - 0.7), (r * 1.2, z1 - 0.62), (r * 0.9, z1 - 0.5), (r * 1.9, z1 - 0.12), (r * 1.9, z1)], paint, sides=8)


def spandrel(p, x0, x1, y, z, drop=0.95, paint="paper"):
    """Ironwork arching between two columns, under a beam."""
    n = 7
    under = [(x0 + (x1 - x0) * i / n, z - drop * (abs(2 * i / n - 1) ** 2.6)) for i in range(n + 1)]
    for (xa, za), (xb, zb) in zip(under, under[1:]):
        p.front([(xa, za - 0.1), (xb, zb - 0.1), (xb, z), (xa, z)], y - 0.05, y + 0.05, paint)


def pav_bay():
    """One bay of a pavilion: a shop front below, a long window on to a balcony above, and its share of the roof."""
    p, w, d, eave, floor = Piece(), PAV["bay"], PAV["depth"], PAV["eave"], PAV["floor"]
    h, deep = w / 2, 2.4
    p.box(-h, h, 0, d, 0, eave, "paper")
    p.box(-h, h, -0.12, 0, 0, 0.9, "stone")
    window(p, 0, 0.95, 1.1, 3.2, 0.5, bars=2)
    # Upstairs: glazed doors on to the balcony.
    window(p, 0, 0.72, floor + 0.12, floor + 2.3, 0.42, bars=1, sill=False)
    p.box(-h, h, -0.2, 0, eave - 0.5, eave - 0.28, "stone")
    for i in range(6):
        x = -h + w * (i + 0.5) / 6
        p.box(x - 0.11, x + 0.11, -0.42, 0, eave - 0.28, eave - 0.06, "paper")
    # The balcony on its columns, and the roof over it.
    p.box(-h, h, -deep, 0, floor - 0.28, floor, "paper")
    p.box(-h, h, -deep - 0.1, -deep, floor - 0.42, floor + 0.06, "team")
    railing(p, -h, h, -deep + 0.1, floor)
    column(p, -h, -deep + 0.1, 0, floor - 0.28)
    column(p, -h, -deep + 0.1, floor, eave - 1.0, r=0.1)
    spandrel(p, -h, h, -deep + 0.1, floor - 0.28)
    spandrel(p, -h, h, -deep + 0.1, eave - 1.0, 0.7)
    p.box(-h, h, -deep, -deep + 0.2, eave - 1.0, eave - 0.8, "paper")
    p.slab(-h, h, [(-deep - 0.45, eave - 0.86), (-deep * 0.45, eave - 0.52), (0, eave - 0.02)], 0.1, "team")
    roof_run(p, -h, h, d, eave, PAV["ridge"])
    return p


def pav_dormer():
    """A dormer window in the roof."""
    p, y, z = Piece(), 1.7, 10.35
    p.box(-0.85, 0.85, y, y + 3, z - 0.3, z + 1.15, "paper")
    window(p, 0, 0.5, z + 0.1, z + 0.95, y=y, sill=False)
    for s in (-1, 1):
        p.solid([(s * 1.15, y - 0.35, z + 0.98), (0, y - 0.35, z + 1.95), (0, y + 3.6, z + 1.95), (s * 1.15, y + 3.6, z + 0.98)], [(s * 1.15, y - 0.35, z + 1.12), (0, y - 0.35, z + 2.1), (0, y + 3.6, z + 2.1), (s * 1.15, y + 3.6, z + 1.12)], "brick")
    p.front([(-0.95, z + 1.1), (0.95, z + 1.1), (0, z + 1.9)], y - 0.12, y + 0.1, "paper")
    return p


def pav_chimney():
    p, z = Piece(), PAV["ridge"]
    p.box(-0.55, 0.55, 6.9, 7.8, z - 1.8, z + 1.5, "brick")
    p.box(-0.7, 0.7, 6.75, 7.95, z + 1.5, z + 1.8, "stone")
    for x in (-0.28, 0.28):
        p.turned(x, 7.35, [(0.17, z + 1.8), (0.13, z + 2.4), (0.17, z + 2.5)], "brick", sides=6)
    return p


def pav_gable():
    """The middle, 8 m wide: steps, a great window, a clock in the gable and a flagpole."""
    p, y, h = Piece(), -2.9, 4.0
    top = 11.4
    peak = top + 3.3
    p.front([(-h, 0), (h, 0), (h, top), (0, peak - 0.2), (-h, top)], y, 6, "paper")
    p.box(-h - 0.1, h + 0.1, y - 0.12, y, 0, 0.9, "stone")
    for s in (-1, 1):
        # Corner stones, long and short.
        for i in range(12):
            wide = 0.75 if i % 2 else 0.48
            x = s * (h + 0.06)
            p.box(min(x, x - s * wide), max(x, x - s * wide), y - 0.1, y + 0.6, 0.95 + i * 0.86, 0.95 + i * 0.86 + 0.76, "stone")
        # The roof's slopes and their carved boards.
        a, b = (s * (h + 0.75), top - 0.62), (0, peak)
        p.solid([(a[0], y - 0.7, a[1]), (0, y - 0.7, b[1]), (0, 7, b[1]), (a[0], 7, a[1])], [(a[0], y - 0.7, a[1] + 0.24), (0, y - 0.7, b[1] + 0.3), (0, 7, b[1] + 0.3), (a[0], 7, a[1] + 0.24)], "brick")
        p.front([(a[0], a[1] - 0.42), (0, b[1] - 0.52), (0, b[1] + 0.06), (a[0], a[1] + 0.06)][:: s], y - 0.78, y - 0.62, "team")
        window(p, s * 2.55, 0.55, 5.5, 7.6, 0.35, y=y)
        window(p, s * 2.7, 0.5, 1.3, 3.1, 0.3, y=y)
        column(p, s * 1.35, y - 1.5, 0.5, 3.9)
    # The door under its porch, up its steps.
    p.face([(x, y - 0.03, z) for x, z in arch(0, 0.85, 0.5, 2.7, 0.7)], "dark")
    for i in range(3):
        p.box(-2.2 + i * 0.2, 2.2 - i * 0.2, y - 2.6 + i * 0.4, y, 0, 0.17 * (i + 1), "stone")
    p.box(-1.8, 1.8, y - 1.8, y, 3.9, 4.2, "team")
    p.front([(-1.9, 4.2), (1.9, 4.2), (0, 5.0)], y - 1.85, y, "paper")
    window(p, 0, 1.05, 5.5, 7.6, 0.8, y=y, bars=3)
    p.box(-h - 0.05, h + 0.05, y - 0.16, y, 8.9, 9.2, "stone")
    # The clock.
    z, n = 11.15, 16
    ring = lambda r, y: [(r * cos(i * 2 * pi / n), y, z + r * sin(i * 2 * pi / n)) for i in range(n)]
    p.solid(ring(1.25, y - 0.05), ring(1.18, y - 0.3), "stone")
    p.face(ring(0.98, y - 0.33), "lamp")
    for i in range(12):
        c, s = cos(i * pi / 6), sin(i * pi / 6)
        p.bar((0.74 * c, y - 0.35, z + 0.74 * s), (0.9 * c, y - 0.35, z + 0.9 * s), 0.04, "dark")
    p.bar((0, y - 0.37, z - 0.1), (0.42, y - 0.37, z + 0.36), 0.07, "dark")
    p.bar((0, y - 0.37, z - 0.12), (-0.18, y - 0.37, z + 0.74), 0.05, "dark")
    p.turned(0, y + 1.2, [(0.3, peak), (0.16, peak + 0.5), (0.07, peak + 0.6), (0.05, peak + 4.6), (0.13, peak + 4.7), (0.02, peak + 4.95)], "paper", sides=6)
    return p


def pav_tower():
    """A corner tower, 5 m square, with an eight-sided spire."""
    p, y, h, top = Piece(), -0.9, 2.5, 12.4
    p.box(-h, h, y, y + 5, 0, top, "paper")
    p.box(-h - 0.12, h + 0.12, y - 0.12, y + 5.1, 0, 0.9, "stone")
    for z in (4.7, 8.9):
        p.box(-h - 0.12, h + 0.12, y - 0.12, y + 5.12, z, z + 0.26, "stone")
    for x in (-1.05, 1.05):
        window(p, x, 0.6, 1.2, 3.2, 0.4, y=y)
        window(p, x, 0.6, 5.7, 7.6, 0.4, y=y)
    # An open top with louvres, under the eaves.
    for x in (-1.45, 0, 1.45):
        p.front(arch(x, 0.56, 9.6, 11.2, 0.5), y - 0.06, y, "dark")
        for i in range(4):
            p.box(x - 0.55, x + 0.55, y - 0.16, y - 0.05, 9.75 + i * 0.42, 9.87 + i * 0.42, "wood")
    p.box(-h - 0.45, h + 0.45, y - 0.45, y + 5.45, top - 0.1, top + 0.22, "team")
    c, z = y + 2.5, top + 0.22
    p.turned(0, c, [(3.5, z), (2.5, z + 0.9), (1.45, z + 2.3), (0.55, z + 3.9), (0.14, z + 4.7)], "brick", sides=8)
    p.turned(0, c, [(0.12, z + 4.6), (0.22, z + 4.9), (0.05, z + 5.1), (0.03, z + 6.0)], "steel", sides=6)
    return p


def stand_bay():
    """One bay of a covered stand: a column, its truss, the roof on it and the wall behind."""
    p, w, d, eave = Piece(), STAND["bay"], STAND["depth"], STAND["eave"]
    h = w / 2
    x, front = -h, 0.4
    column(p, x, front, 0, eave, "steel", r=0.12)
    for s in (0, 1):
        # Brackets from the column out to the beam, and back to the truss.
        p.bar((x, front, eave - 1.3), (x + 1.2, front, eave - 0.1) if s else (x, front + 1.4, eave + 0.1), 0.07, "steel")
    p.bar((h, front, eave - 1.3), (h - 1.2, front, eave - 0.1), 0.07, "steel")
    p.box(-h, h, front - 0.12, front + 0.12, eave - 0.2, eave + 0.1, "steel")
    # The roof: up to a ridge two thirds back.
    line = [(-1.3, eave + 0.35), (d * 0.62, eave + 2.5), (d + 0.5, eave + 1.2)]
    p.slab(-h, h, line, 0.12, "brick")
    n = 8
    for i in range(n + 1):
        # Standing seams.
        sx = -h + w * i / n
        for a, b in zip(line, line[1:]):
            p.solid([(sx - 0.05, a[0], a[1]), (sx + 0.05, a[0], a[1]), (sx + 0.05, b[0], b[1]), (sx - 0.05, b[0], b[1])], [(sx - 0.05, a[0], a[1] + 0.09), (sx + 0.05, a[0], a[1] + 0.09), (sx + 0.05, b[0], b[1] + 0.09), (sx - 0.05, b[0], b[1] + 0.09)], "brick")
    # The truss across, seen from below.
    foot, tip = (x, d, eave + 0.1), (x, d * 0.62, eave + 2.3)
    p.bar((x, -0.9, eave + 0.1), foot, 0.08, "steel")
    p.bar((x, -0.9, eave + 0.3), tip, 0.08, "steel")
    p.bar(foot, tip, 0.08, "steel")
    k = 4
    for i in range(k):
        a, b = (i + 0.5) / k, (i + 1) / k
        across = lambda t, up: (x, -0.9 + (d * 0.62 + 0.9) * t, eave + 0.1 + (2.2 * t if up else 0))
        p.bar(across(a, False), across(b, True), 0.05, "steel")
        p.bar(across(a, False), across(i / k, True), 0.05, "steel")
    # A scalloped board along the front.
    m = 12
    for i in range(m):
        a, b = -h + w * i / m, -h + w * (i + 1) / m
        p.front([(a, eave + 0.3), (a, eave - 0.02), ((a + b) / 2, eave - 0.26), (b, eave - 0.02), (b, eave + 0.3)][::-1], -1.36, -1.28, "team")
    # The back wall with a strip of windows high up.
    p.box(-h, h, d, d + 0.4, 0, eave + 1.2, "paper")
    window(p, -h / 2, h / 2 - 0.3, eave - 1.1, eave - 0.2, y=d, sill=False)
    window(p, h / 2, h / 2 - 0.3, eave - 1.1, eave - 0.2, y=d, sill=False)
    return p


def stand_end():
    """The side of a stand, at its right-hand end: a wall as high as the seats, glass over it, and the gable filled in."""
    p, d, eave = Piece(), STAND["depth"], STAND["eave"]
    side = lambda x, pts: [(x, y, z) for y, z in pts]
    for pts, paint, a, b in (
        ([(0, 0), (d, 0), (d, eave * 0.62), (0, eave * 0.26)], "paper", 0, 0.3),
        ([(d * 0.3, eave * 0.36), (d, eave * 0.62), (d, eave), (d * 0.3, eave)], "window", 0.1, 0.18),
        ([(-1.2, eave + 0.1), (d + 0.4, eave + 0.1), (d + 0.4, eave + 1.1), (d * 0.62, eave + 2.4), (-1.2, eave + 0.3)], "team", 0.02, 0.2),
    ):
        p.solid(side(a, pts), side(b, pts), paint)
    column(p, 0.1, 0.4, 0, eave, "steel", r=0.12)
    for i in range(4):
        y = d * (0.3 + 0.7 * i / 3)
        p.box(0.05, 0.25, y - 0.07, y + 0.07, eave * (0.36 + 0.26 * i / 3), eave, "steel")
    return p


def stand_gable():
    """The middle of a long stand's roof: a gable with a round window and a flag."""
    p, e = Piece(), STAND["eave"]
    h, z, top = 3.4, e + 0.1, e + 3.7
    p.front([(-h, z), (h, z), (h, z + 0.9), (0, top - 0.15), (-h, z + 0.9)], -1.42, 4, "paper")
    for s in (-1, 1):
        a = (s * (h + 0.45), z + 0.62)
        p.solid([(a[0], -1.95, a[1]), (0, -1.95, top), (0, 5.5, top), (a[0], 5.5, a[1])], [(a[0], -1.95, a[1] + 0.2), (0, -1.95, top + 0.24), (0, 5.5, top + 0.24), (a[0], 5.5, a[1] + 0.2)], "brick")
        p.front([(a[0], a[1] - 0.32), (0, top - 0.4), (0, top + 0.05), (a[0], a[1] + 0.05)][::s], -2.0, -1.86, "team")
    n = 12
    ring = lambda r, y: [(r * cos(i * 2 * pi / n), y, z + 1.65 + r * sin(i * 2 * pi / n)) for i in range(n)]
    p.solid(ring(0.85, -1.4), ring(0.8, -1.58), "stone")
    p.face(ring(0.62, -1.6), "window")
    p.turned(0, -0.6, [(0.14, top), (0.05, top + 0.4), (0.04, top + 3.0), (0.12, top + 3.1), (0.02, top + 3.3)], "paper", sides=6)
    return p


def scoreboard():
    """What goes round a hand-turned scoreboard: its legs, a walkway, a timber frame and a little roof. The face is left clear."""
    p, w, base, tall = Piece(), BOARD["width"], BOARD["base"], BOARD["tall"]
    h, top = w / 2, base + tall
    for x in (-h + 0.3, h - 0.3):
        for y in (0.2, 2.3):
            p.box(x - 0.18, x + 0.18, y - 0.18, y + 0.18, 0, top if y < 1 else base, "wood")
        p.bar((x, 0.2, 0.2), (x, 2.3, base - 0.2), 0.08, "wood")
    for a, b in ((-1, 1), (1, -1)):
        p.bar((a * (h - 0.3), 0.3, 0.15), (b * (h - 0.3), 0.3, base - 0.3), 0.09, "wood")
    p.box(-h - 0.5, h + 0.5, -0.25, 2.6, base - 0.3, base, "wood")
    for x in (-h - 0.1, h + 0.1):
        p.box(x - 0.22, x + 0.22, -0.22, 1.8, base, top + 0.1, "paper")
    p.box(-h - 0.32, h + 0.32, -0.22, 1.8, top - 0.05, top + 0.45, "paper")
    p.box(-h - 0.32, h + 0.32, -0.2, 0.05, base, base + 0.3, "paper")
    # The roof over it, with a clock's gable.
    p.slab(-h - 0.9, h + 0.9, [(-1.0, top + 0.4), (0.8, top + 1.5)], 0.14, "brick")
    p.slab(-h - 0.9, h + 0.9, [(2.6, top + 0.4), (0.8, top + 1.5)], 0.14, "brick")
    p.front([(-1.5, top + 0.4), (1.5, top + 0.4), (1.5, top + 1.5), (0, top + 2.6), (-1.5, top + 1.5)], -0.95, 0.9, "paper")
    for s in (-1, 1):
        p.solid([(s * 1.85, -1.2, top + 1.3), (0, -1.2, top + 2.65), (0, 1.1, top + 2.65), (s * 1.85, 1.1, top + 1.3)], [(s * 1.85, -1.2, top + 1.45), (0, -1.2, top + 2.85), (0, 1.1, top + 2.85), (s * 1.85, 1.1, top + 1.45)], "brick")
    n = 12
    p.face([(0.6 * cos(i * 2 * pi / n), -0.98, top + 1.4 + 0.6 * sin(i * 2 * pi / n)) for i in range(n)], "lamp")
    p.bar((0, -1.02, top + 1.35), (0.28, -1.02, top + 1.55), 0.05, "dark")
    p.bar((0, -1.02, top + 1.35), (0, -1.02, top + 1.88), 0.04, "dark")
    # A ladder up the side.
    for x in (h + 0.75, h + 1.2):
        p.bar((x, 1.0, 0), (x, 1.0, base + 1.0), 0.05, "steel")
    for i in range(7):
        p.bar((h + 0.75, 1.0, 0.4 + i * 0.42), (h + 1.2, 1.0, 0.4 + i * 0.42), 0.035, "steel")
    return p


def fan(arms, seated=True, hat=False):
    """Someone in the crowd, in as few faces as will do: `arms` "lap", "up" or "clap"."""
    p = Piece()
    hip = 0.42 if seated else 0.82
    loop = lambda w, d, z, y=0.0: [(w * cos(a), y + d * sin(a), z) for a in (i * pi / 3 for i in range(6))]
    rings = [loop(0.17, 0.12, hip), loop(0.21, 0.13, hip + 0.38), loop(0.12, 0.08, hip + 0.54), loop(0.055, 0.055, hip + 0.6)]
    for a, b in zip(rings, rings[1:]):
        p.solid(a, b, "shirt", caps=False)
    z = hip + 0.73
    p.solid(loop(0.075, 0.08, z - 0.13), loop(0.1, 0.115, z), "skin", caps=False)
    p.solid(loop(0.1, 0.115, z), loop(0.105, 0.12, z + 0.05, 0.005), "skin", caps=False)
    p.solid(loop(0.108, 0.125, z + 0.05, 0.01), loop(0.07, 0.08, z + 0.15, 0.015), "team" if hat else "hair")
    if hat:
        p.face(loop(0.19, 0.2, z + 0.055, -0.03), "team")
    for s in (-1, 1):
        top = (s * 0.2, 0, hip + 0.45)
        elbow, hand = {
            "lap": ((s * 0.27, -0.06, hip + 0.18), (s * 0.12, -0.3, hip + 0.14)),
            "up": ((s * 0.33, -0.04, hip + 0.68), (s * 0.27, -0.08, hip + 0.98)),
            "clap": ((s * 0.27, -0.16, hip + 0.24), (s * 0.04, -0.34, hip + 0.44)),
        }[arms]
        p.bar(top, elbow, 0.055, "shirt", sides=3)
        p.bar(elbow, hand, 0.045, "skin", sides=3)
        if seated:
            p.bar((s * 0.1, 0, hip), (s * 0.12, -0.42, hip + 0.02), 0.085, "legs", sides=3)
            p.bar((s * 0.12, -0.42, hip + 0.04), (s * 0.12, -0.4, 0), 0.07, "legs", sides=3)
        else:
            p.bar((s * 0.09, 0, hip + 0.02), (s * 0.12, 0, 0), 0.09, "legs", sides=3)
    return p


FANS = dict(fanSits=lambda: fan("lap"), fanHat=lambda: fan("lap", hat=True), fanClaps=lambda: fan("clap"), fanCheers=lambda: fan("up"), fanStands=lambda: fan("clap", seated=False), fanJumps=lambda: fan("up", seated=False, hat=True))
PIECES = dict(**FANS, pavBay=pav_bay, pavDormer=pav_dormer, pavChimney=pav_chimney, pavGable=pav_gable, pavTower=pav_tower, standBay=stand_bay, standEnd=stand_end, standGable=stand_gable, scoreboard=scoreboard)

"""Builds the single-line letter data of the practice sheets (public/worksheet-fonts/).

Worksheets need a line through the middle of each stroke: a dashed font outline shows two edges per stroke.
This reads two SIL Open Font License fonts at their thinnest weight, takes the medial axis of every glyph and
writes it as polylines. The results are Modified Versions under the same licence, with names of their own.

  cursive.json  strokes by glyph id, from Playwrite US Trad (TypeTogether)
  cursive.ttf   the same font without outlines: only what HarfBuzz needs to pick the joining forms
  print.json    strokes by character, from Quicksand, refitted to school proportions: the lowercase body is
                exactly half the capital height, stems and tails are lengthened to the lines, I has bars

  python3 -m venv venv && venv/bin/pip install fonttools scipy networkx shapely skia-pathops
  venv/bin/python scripts/build-worksheet-fonts.py PlaywriteUSTrad[wght].ttf Quicksand[wght].ttf public/worksheet-fonts
(both from https://github.com/google/fonts, folders ofl/playwriteustrad and ofl/quicksand)
"""
import json, math, sys, unicodedata
import networkx as nx, numpy as np, pathops, shapely
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from scipy.spatial import Voronoi
from shapely.geometry import LineString, Point, Polygon


def area(glyphs, name):
    """The glyph's ink as a polygon, overlaps removed."""
    path = pathops.Path(); glyphs[name].draw(pathops.PathPen(path, glyphSet=glyphs)); path.simplify(fix_winding=True)
    rings, cur = [], []
    for verb, p in path:
        if verb.name == 'MOVE': cur = [p[0]]
        elif verb.name == 'LINE': cur.append(p[0])
        elif verb.name in ('QUAD', 'CUBIC'):
            c = [cur[-1], *p]; n = max(3, int(sum(math.dist(a, b) for a, b in zip(c, c[1:]))) // 6 + 1); k = len(c) - 1
            for t in np.linspace(0, 1, n + 1)[1:]:
                cur.append(tuple(sum(math.comb(k, i) * (1 - t) ** (k - i) * t ** i * c[i][j] for i in range(k + 1)) for j in (0, 1)))
        elif verb.name == 'CLOSE':
            if len(cur) > 3: rings.append(Polygon(cur).buffer(0))
            cur = []
    shape = Polygon()
    for ring in sorted(rings, key=lambda r: -r.area): shape = shape.symmetric_difference(ring)
    return shape


def part_lines(part, spur=1.3, step=4):
    """Medial axis of one connected shape as long lines that run straight through crossings."""
    x0, y0, x1, y1 = part.bounds; w = 2 * part.area / part.length
    if part.length < w * 9 and max(x1 - x0, y1 - y0) < w * 2.6 and max(x1 - x0, y1 - y0) < 1.7 * min(x1 - x0, y1 - y0):
        return [[(part.centroid.x, part.centroid.y)] * 2]  # a dot
    P = np.array([r.interpolate(d).coords[0] for r in (part.exterior, *part.interiors) for d in np.arange(0, r.length, step)])
    V = Voronoi(P + np.random.default_rng(1).normal(0, 1e-3, P.shape)); pos = V.vertices
    inside = shapely.contains_xy(part, pos[:, 0], pos[:, 1])
    G = nx.Graph()
    for a, b in V.ridge_vertices:
        if a >= 0 and b >= 0 and inside[a] and inside[b]: G.add_edge(a, b, w=math.dist(pos[a], pos[b]))
    G = G.subgraph(max(nx.connected_components(G), key=len)).copy()
    for _ in range(6):  # spurs at corners
        cut = False
        for n in [n for n in G if G.degree(n) == 1]:
            if n not in G or G.degree(n) != 1: continue
            path, length = [n], 0
            while length <= w * spur:
                nb = [m for m in G[path[-1]] if len(path) < 2 or m != path[-2]]
                if not nb or (len(nb) != 1 and len(path) > 1): break
                length += G[path[-1]][nb[0]]['w']; path.append(nb[0])
            if length <= w * spur and G.degree(path[-1]) > 2: G.remove_nodes_from(path[:-1]); cut = True
        if not cut: break
    # a crossing is several branch points close together: treat each cluster as one node
    H = nx.Graph(); branch = [n for n in G if G.degree(n) > 2]; H.add_nodes_from(branch)
    for a in branch:
        for b in nx.single_source_dijkstra_path_length(G, a, cutoff=w * 1.6, weight='w'):
            if b != a and G.degree(b) > 2: H.add_edge(a, b)
    rep, centre = {}, {}
    for c in nx.connected_components(H):
        inner = set(c)
        for a in c:
            for b in c:
                if a < b:
                    try: inner |= set(nx.single_source_dijkstra(G, a, b, cutoff=w * 4, weight='w')[1])
                    except nx.NetworkXNoPath: pass
        for n in inner: rep[n] = min(c)
        centre[min(c)] = tuple(np.mean([pos[n] for n in c], 0))
    at = lambda n: centre[rep[n]] if n in rep else tuple(pos[n])
    chains, done = [], set()
    for s in [n for n in G if G.degree(n) == 1 or n in rep]:
        for m in G[s]:
            if (s, m) in done or (s in rep and rep.get(m) == rep[s]): continue
            path = [s, m]; done.add((s, m))
            while path[-1] not in rep and G.degree(path[-1]) == 2: path.append(next(k for k in G[path[-1]] if k != path[-2]))
            done.add((path[-1], path[-2])); chains.append([[at(n) for n in path], rep.get(path[0]), rep.get(path[-1])])
    if not chains:  # a plain ring
        path, prev = [min(G)], None
        while len(path) < 2 or path[-1] != path[0]: nxt = next(k for k in G[path[-1]] if k != prev); prev = path[-1]; path.append(nxt)
        return [[tuple(pos[n]) for n in path]]
    chains = [c for c in chains if LineString(c[0]).length > w * .8]

    def trim(points, end):
        """Drops the last bit before a crossing, where the axis is pulled sideways; returns the rest and its direction."""
        q = points if end == 0 else points[::-1]; line = LineString(q); cut = min(w * 1.1, line.length * .35)
        rest = [line.interpolate(cut).coords[0]] + [p for p in q if line.project(Point(p)) > cut and Point(p).distance(Point(q[0])) > cut * .8]
        rest = rest if len(rest) > 1 else [rest[0], q[-1]]
        far = LineString(rest).interpolate(min(w * 1.5, LineString(rest).length)).coords[0]
        d = np.array(far) - rest[0]
        return (rest if end == 0 else rest[::-1]), d / (np.hypot(*d) + 1e-9)
    ends = {}
    for i, c in enumerate(chains):
        for e in (0, 1):
            if c[1 + e] is not None: c[0], d = trim(c[0], e); ends.setdefault(c[1 + e], []).append((i, e, d))
    link = {}
    for node, es in ends.items():
        for d, a, b in sorted((float(a[2] @ b[2]), a[:2], b[:2]) for x, a in enumerate(es) for b in es[x + 1:]):
            if d < -.7 and a not in link and b not in link: link[a] = b; link[b] = a
    # branches that end at a crossing go on in their own direction until they meet the line running through
    tip = lambda i, e: chains[i][0][0 if e == 0 else -1]
    for node, es in ends.items():
        through = [LineString([tip(*a[:2]), tip(*link[a[:2]])]) for a in es if a[:2] in link]
        for i, e, d in es:
            if (i, e) in link: continue
            start = np.array(tip(i, e)); goal = centre[node]
            if through:
                ray = LineString([start, start - d * w * 4]); hits = [h for t in through if not (h := ray.intersection(t)).is_empty and h.geom_type == 'Point']
                goal = min(hits, key=Point(start).distance).coords[0] if hits else min((t.interpolate(t.project(Point(start))) for t in through), key=Point(start).distance).coords[0]
            chains[i][0] = [goal, *chains[i][0]] if e == 0 else [*chains[i][0], goal]
    lines, used = [], set()
    for i, e in [(i, e) for i in range(len(chains)) for e in (0, 1) if (i, e) not in link] + [(i, 0) for i in range(len(chains))]:
        pts, first = [], (i, e)
        while i not in used:
            used.add(i); pts += chains[i][0] if e == 0 else chains[i][0][::-1]
            if (i, 1 - e) not in link: break
            i, e = link[(i, 1 - e)]
            if (i, e) == first: pts.append(pts[0])  # closed loop
        if pts: lines.append(pts)
    return lines


def even_ends(line, w):
    """The axis bends towards a corner of the stroke's end: continue the clean part straight instead."""
    if len(line) < 3 or math.dist(line[0], line[-1]) < w * 3 or LineString(line).length < w * 4: return line
    for _ in (0, 1):
        s = LineString(line); a, b = (np.array(s.interpolate(d).coords[0]) for d in (w, w * 2)); d = (a - b) / np.hypot(*(a - b))
        line = ([tuple(a + d * w), tuple(a)] + [p for p in line if s.project(Point(p)) > w])[::-1]
    return line


def smooth(line, sigma):
    """Evens out the small steps where two cursive strokes run into each other."""
    s = LineString(line)
    if s.length < sigma * 5: return line
    n = max(8, int(s.length / 5)); q = np.array([s.interpolate(i / n, normalized=True).coords[0] for i in range(n + 1)]); h = s.length / n; r = int(sigma * 3 / h) + 1
    kernel = np.exp(-.5 * (np.arange(-r, r + 1) * h / sigma) ** 2); kernel /= kernel.sum(); closed = math.dist(line[0], line[-1]) < 1
    pad = np.vstack([q[-r - 1:-1], q, q[1:r + 1]]) if closed else np.vstack([2 * q[0] - q[r:0:-1], q, 2 * q[-1] - q[-2:-r - 2:-1]])
    return [tuple(p) for p in np.column_stack([np.convolve(pad[:, k], kernel, 'valid') for k in (0, 1)])]


def ruled(line, reach, corner):
    """Sharp corners between straight strokes, and stems and bars that are exactly straight."""
    if len(line) < 3: return line
    q = list(LineString(line).simplify(3).coords); out = [q[0]]; i = 0
    while i < len(q) - 1:
        a, b = np.array(q[i]), np.array(q[i + 1]); j = i + 1; run = 0
        if math.dist(a, b) > reach * 1.7:
            while j < len(q) - 1 and math.dist(q[j], q[j + 1]) <= reach * 1.7 and run <= reach * corner: run += math.dist(q[j], q[j + 1]); j += 1
            if 0 < run <= reach * corner and j < len(q) - 1:
                c, d = np.array(q[j]), np.array(q[j + 1]); u, v = b - a, d - c; cross = u[0] * v[1] - u[1] * v[0]
                if abs(cross) > .35 * np.hypot(*u) * np.hypot(*v):
                    t = ((c - a)[0] * v[1] - (c - a)[1] * v[0]) / cross; out.append(tuple(a + u * t)); i = j; continue
        out.append(q[i + 1]); i += 1
    fine = LineString(line)
    dense = []
    for a, b in zip(out, out[1:]):  # keep the curves, take only the new corners from the coarse copy
        da, db = fine.project(Point(a)), fine.project(Point(b)); dense.append(a)
        if math.dist(a, b) <= reach * 6 and da < db: dense += [p for p in line if da < fine.project(Point(p)) < db and fine.distance(Point(a)) < 3 and fine.distance(Point(b)) < 3]
    q = [list(p) for p in [*dense, out[-1]]]
    for k in (0, 1):
        i = 0
        while i < len(q):
            j = n = i  # j: the last point back on the line it started on, with no more than a small step between
            while n + 1 < len(q) and max(p[k] for p in q[i:n + 2]) - min(p[k] for p in q[i:n + 2]) <= 9:
                n += 1
                if abs(q[n][k] - q[i][k]) <= 3: j = n
            if abs(q[j][1 - k] - q[i][1 - k]) > 200:
                m = np.average([p[k] for p in q[i:j + 1]])
                for p in q[i:j + 1]: p[k] = m
            i = j + 1
    return [tuple(p) for p in q]


def lines_of(glyphs, name, spur=1.3, sigma=0, corner=1.9):
    shape = area(glyphs, name); out = []
    for part in [] if shape.is_empty else getattr(shape, 'geoms', [shape]):
        if part.area > 20:
            w = 2 * part.area / part.length
            found = part_lines(part, spur) or [[(part.centroid.x, part.centroid.y)] * 2]  # never lose a piece
            for l in found: out.append(smooth(l, sigma) if sigma else ruled(even_ends(l, w), w, corner))
    return out


def pack(lines, tolerance=1.0):
    """[[x0,y0,dx,dy,...], ...] in whole units; a dot is a single point."""
    out = []
    for line in lines:
        q = [(round(x), round(y)) for x, y in LineString(line).simplify(tolerance).coords]
        flat = [*q[0]]
        for a, b in zip(q, q[1:]):
            if a != b: flat += [b[0] - a[0], b[1] - a[1]]
        out.append(flat)
    return sorted(out, key=lambda l: (l[0], -l[1]))


ys = lambda lines: [y for l in lines for _, y in l]
copyright_of = lambda f: f['name'].getDebugName(0)


def cursive(path, out):
    f = instantiateVariableFont(TTFont(path), {'wght': 100}); glyphs = f.getGlyphSet(); order = f.getGlyphOrder()
    lines = [lines_of(glyphs, n, sigma=14) for n in order]
    ref = {c: ys(lines[order.index(c)]) for c in 'xHp'}
    data = {'name': 'Integ Cursive Lines', 'copyright': copyright_of(f), 'license': 'SIL Open Font License 1.1, see OFL-cursive.txt',
            'base': round(min(ref['x'])), 'x': round(max(ref['x'])), 'cap': round(max(ref['H'])), 'desc': round(min(ref['p'])), 'chars': ''.join(map(chr, sorted(f.getBestCmap()))), 'glyphs': [pack(l) for l in lines]}
    json.dump(data, open(f'{out}/cursive.json', 'w'), separators=(',', ':'), ensure_ascii=False)
    for tag in list(f.keys()):
        if tag not in ('GlyphOrder', 'cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'GDEF', 'GSUB', 'GPOS', 'post'): del f[tag]
    f['post'].formatType = 3.0
    for r in f['name'].names:
        if r.nameID in (1, 3, 4, 6, 16): r.string = 'IntegCursiveJoins' if r.nameID == 6 else 'Integ Cursive Joins'
    f.save(f'{out}/cursive.ttf')


def print_letters(path, out):
    f = instantiateVariableFont(TTFont(path), {'wght': 300}); glyphs = f.getGlyphSet(); cmap = f.getBestCmap(); widths = f['hmtx']
    raw = lambda c: lines_of(glyphs, cmap[ord(c)])
    base, mid, top = min(ys(raw('x'))), max(ys(raw('x'))), max(ys(raw('H')))
    big, small = 1000 / (top - base), 500 / (mid - base)
    letters = {}
    for code, name in sorted(cmap.items()):
        c = chr(code); kind = unicodedata.category(c)
        if code > 0x1EFF and not 0x2010 <= code <= 0x2026 or kind[0] in 'CZM' or (kind[0] == 'S' and c not in '+=$€£&@<>'): continue
        root = unicodedata.normalize('NFD', c)[0]; lines = lines_of(glyphs, name, 2.4 if root in 'AMNVWZvwz47' else 1.3, corner=0 if root in 'abcdefghijlmnopqrstuy' else 1.9)
        root = {'ł': 'l', 'đ': 'd', 'ħ': 'h', 'ŧ': 't', 'ı': 'i', 'ȷ': 'j', 'ŋ': 'p', 'Đ': 'D'}.get(root, root)
        if kind == 'Ll' and c not in 'ßðþ':
            k, low, high = small, 0, 0; own = ys(raw(root)) if ord(root) in cmap else ys(lines)
            if root in 'bdhklft': high = 500 - (max(own) - mid) * k   # lengthen the stem to the top line
            if root in 'gjpqy': low = -500 - (min(own) - base) * k     # and the tail to the descender line
            fit = lambda x, y: (x * k, (y - base) * k + (high if y > mid + 25 else low if y < base - 25 else 0))
        elif kind == 'Ll':
            k, t, b = small * 1.08, max(ys(lines)), min(ys(lines))
            fit = lambda x, y: (x * k, (y - base) * 1000 / (t - base) if y > base else (y - base) * (500 / (base - b) if c == 'þ' else k))
        else:
            k = big; fit = lambda x, y: (x * k, (y - base) * k)
        dense = [list(LineString(l).segmentize(8).coords) if l[0] != l[-1] or len(l) > 2 else l for l in lines]
        lines = [[fit(x, y) for x, y in l] for l in dense]; adv = widths[name][0] * k + (45 if kind == 'Ll' else 0)
        if kind == 'Lu' and ord(root) in cmap or root == 'u':  # bars sit half a stroke lower than stems end: bring them to the line
            goal = 500 if root == 'u' else 1000; reach = (max(ys(raw(root))) - base) * k / goal
            if .97 < reach < 1: lines = [[(x, y / reach if y > 0 else y) for x, y in l] for l in lines]
        if c == 'Q':  # a plain slanted tail
            ring = [l for l in lines_of(glyphs, cmap[ord('O')])]; x1 = max(x for l in ring for x, _ in l) * k
            lines = [[fit(x, y) for x, y in l] for l in ring] + [[(x1 - 340, 300), (x1, -40)]]
        if root == 'R':  # a straight leg
            leg = next(l for l in lines if min(l, key=lambda p: p[1])[1] < 60 and max(y for _, y in l) < 700 and max(x for x, _ in l) - min(x for x, _ in l) > 120)
            a, b = max(leg, key=lambda p: p[1]), min(leg, key=lambda p: p[1]); lines = [l for l in lines if l is not leg] + [[a, (max(x for l in lines for x, _ in l), 0)]]
        if root == 'I' and kind == 'Lu' and c != 'Ĳ':
            lines = [[(x + 110, y) for x, y in l] for l in lines]; adv += 220
            stem = next(l for l in lines if max(y for _, y in l) - min(y for _, y in l) > 900)[0][0]
            lines += [[(stem - 150, y), (stem + 150, y)] for y in (1000, 0)]
        letters[c] = [round(adv), *pack(lines, 1.2)]
    letters[' '] = [450]
    data = {'name': 'Integ Print Lines', 'copyright': copyright_of(f), 'license': 'SIL Open Font License 1.1, see OFL-print.txt',
            'base': 0, 'x': 500, 'cap': 1000, 'desc': -500, 'letters': letters}
    json.dump(data, open(f'{out}/print.json', 'w'), separators=(',', ':'), ensure_ascii=False)


if __name__ == '__main__':
    cursive(sys.argv[1], sys.argv[3]); print_letters(sys.argv[2], sys.argv[3])

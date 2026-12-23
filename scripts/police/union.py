# Réunit les traits superposés d'une lettre en un seul contour propre (règle « non nul »).
# Les polices variables dessinent souvent un A ou un E en plusieurs morceaux qui se chevauchent :
# sans cette étape, les biseaux et les coupes de la lettre imprimée seraient faux.
# Un segment = (p0, contrôle, p1), une droite ayant son contrôle au milieu.

def q(s, t):
    (x0, y0), (cx, cy), (x1, y1) = s
    a, b, c = (1 - t) ** 2, 2 * t * (1 - t), t * t
    return (a * x0 + b * cx + c * x1, a * y0 + b * cy + c * y1)

def split(s, a, b):
    p0, p1 = q(s, a), q(s, b)
    # Contrôle du morceau [a, b] : forme polaire de la courbe en (a, b).
    (x0, y0), (cx, cy), (x1, y1) = s
    f = lambda v0, vc, v1: (1 - a) * (1 - b) * v0 + (a * (1 - b) + b * (1 - a)) * vc + a * b * v1
    return (p0, (f(x0, cx, x1), f(y0, cy, y1)), p1)

def box(s):
    xs, ys = [p[0] for p in s], [p[1] for p in s]
    return min(xs), min(ys), max(xs), max(ys)

def hits(a, b, a0=0.0, a1=1.0, b0=0.0, b1=1.0, tol=0.02, out=None, depth=0):
    out = [] if out is None else out
    sa, sb = split(a, a0, a1), split(b, b0, b1)
    A, B = box(sa), box(sb)
    if A[2] < B[0] or B[2] < A[0] or A[3] < B[1] or B[3] < A[1] or len(out) > 40:
        return out
    if max(A[2] - A[0], A[3] - A[1], B[2] - B[0], B[3] - B[1]) < tol or depth > 26:
        out.append(((a0 + a1) / 2, (b0 + b1) / 2))
        return out
    am, bm = (a0 + a1) / 2, (b0 + b1) / 2
    for u in ((a0, am), (am, a1)):
        for v in ((b0, bm), (bm, b1)):
            hits(a, b, *u, *v, tol, out, depth + 1)
    return out

def flat(segs, n=16):
    e = []
    for s in segs:
        k = 1 if abs((s[0][0] + s[2][0]) / 2 - s[1][0]) + abs((s[0][1] + s[2][1]) / 2 - s[1][1]) < 1e-9 else n
        pts = [q(s, i / k) for i in range(k + 1)]
        e += list(zip(pts, pts[1:]))
    return e

def winding(edges, x, y):
    w = 0
    for (x0, y0), (x1, y1) in edges:
        if (y0 <= y) != (y1 <= y) and (x1 - x0) * (y - y0) / (y1 - y0) + x0 > x:
            w += 1 if y1 > y0 else -1
    return w

def union(contours):
    segs = [s for c in contours for s in c]
    ids = [(i, j, len(c)) for i, c in enumerate(contours) for j in range(len(c))]
    cuts = [[0.0, 1.0] for _ in segs]
    crossed = False
    for a in range(len(segs)):
        A = box(segs[a])
        for b in range(a + 1, len(segs)):
            B = box(segs[b])
            if A[2] < B[0] or B[2] < A[0] or A[3] < B[1] or B[3] < A[1]:
                continue
            near = ids[a][0] == ids[b][0] and (abs(ids[a][1] - ids[b][1]) in (1, ids[a][2] - 1))
            for t, u in hits(segs[a], segs[b]):
                if near and (min(t, 1 - t) < 1e-3 and min(u, 1 - u) < 1e-3):
                    continue
                cuts[a].append(t)
                cuts[b].append(u)
                crossed = True
    if not crossed:
        return contours
    edges = flat(segs)
    kept = []
    for s, ts in zip(segs, cuts):
        ts = sorted(ts)
        clean = [ts[0]]
        for t in ts[1:]:
            if t - clean[-1] > 2e-3:
                clean.append(t)
        clean[-1] = 1.0
        for t0, t1 in zip(clean, clean[1:]):
            p = split(s, t0, t1)
            m, e0, e1 = q(p, 0.5), q(p, 0.49), q(p, 0.51)
            dx, dy = e1[0] - e0[0], e1[1] - e0[1]
            L = (dx * dx + dy * dy) ** 0.5
            if L < 1e-9:
                continue
            nx, ny = -dy / L * 0.9, dx / L * 0.9
            left, right = winding(edges, m[0] + nx, m[1] + ny), winding(edges, m[0] - nx, m[1] - ny)
            if left == 0 and right != 0:
                kept.append(p)
            elif right == 0 and left != 0:
                kept.append((p[2], p[1], p[0]))
    out = []
    while kept:
        c = [kept.pop(0)]
        while True:
            ex, ey = c[-1][2]
            sx, sy = c[0][0]
            best = min(kept, key=lambda s: (s[0][0] - ex) ** 2 + (s[0][1] - ey) ** 2, default=None)
            dbest = (best[0][0] - ex) ** 2 + (best[0][1] - ey) ** 2 if best else 1e9
            if (sx - ex) ** 2 + (sy - ey) ** 2 <= dbest + 1e-6 or dbest > 9:
                break
            kept.remove(best)
            c.append(best)
        out.append(c)
    return [c for c in out if len(c) > 1]

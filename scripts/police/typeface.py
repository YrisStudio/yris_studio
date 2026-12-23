# Fabrique public/fonts/yris-rond.typeface.json : les lettres des objets personnalisés, pour three.js.
# Source : la police Google Sans Flex (licence OFL) que `next build` télécharge déjà pour le site.
# Usage : python scripts/police/typeface.py <fichier.woff2 latin> [graisse=700]
# Le format woff2 est décompressé avec Node (zlib), aucun paquet à installer.
import json, subprocess, sys, types, os

brotli = types.ModuleType("brotli")
def _decompress(data):
    js = "const c=[];process.stdin.on('data',d=>c.push(d)).on('end',()=>process.stdout.write(require('zlib').brotliDecompressSync(Buffer.concat(c))))"
    return subprocess.run(["node", "-e", js], input=data, capture_output=True, check=True).stdout
brotli.decompress = _decompress
brotli.error = Exception
sys.modules["brotli"] = brotli

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.recordingPen import DecomposingRecordingPen
from union import union

src, wght = sys.argv[1], float(sys.argv[2]) if len(sys.argv) > 2 else 700
CHARS = " !&'-.,:/+@#0123456789?ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz" + "".join(
    chr(c) for c in range(0xC0, 0x100) if c not in (0xD7, 0xF7, 0xD0, 0xDE, 0xF0, 0xFE)
) + "ŒœŸ"

font = TTFont(src)
axes = {a.axisTag: (a.minValue, a.defaultValue, a.maxValue) for a in font["fvar"].axes}
print("axes", axes)
font = instancer.instantiateVariableFont(font, {"wght": wght, "ROND": 100, **{k: v[1] for k, v in axes.items() if k not in ("wght", "ROND")}})
gs, cmap, upem = font.getGlyphSet(), font.getBestCmap(), font["head"].unitsPerEm
missing = [c for c in CHARS if ord(c) not in cmap]
print("absents :", missing)

n = lambda v: int(round(v))
glyphs, names, points = {}, {}, 0
for ch in CHARS:
    if ord(ch) not in cmap:
        continue
    g = cmap[ord(ch)]
    names[g] = ch
    pen = DecomposingRecordingPen(gs)
    gs[g].draw(pen)
    # Contours en segments (point, contrôle, point), puis réunion des morceaux superposés.
    cs, cur = [], None
    line = lambda a, b: (a, ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), b)
    for op, args in pen.value:
        if op == "moveTo":
            cur = args[0]
            cs.append([])
        elif op == "lineTo":
            if args[0] != cur:
                cs[-1].append(line(cur, args[0]))
            cur = args[0]
        elif op == "qCurveTo":
            pts = list(args)
            if pts[-1] is None:  # contour sans aucun point sur la courbe
                pts = pts[:-1]
                cur = ((pts[-1][0] + pts[0][0]) / 2, (pts[-1][1] + pts[0][1]) / 2)
                cs.append([])
                pts.append(cur)
            for i in range(len(pts) - 1):
                c = pts[i]
                e = pts[i + 1] if i == len(pts) - 2 else ((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2)
                cs[-1].append((cur, c, e))
                cur = e
        elif op == "closePath" and cs[-1] and cs[-1][0][0] != cur:
            cs[-1].append(line(cur, cs[-1][0][0]))
    o = []
    for c in union([c for c in cs if c]):
        o.append(f"m {n(c[0][0][0])} {n(c[0][0][1])}")
        for p0, k, p1 in c:
            flat = abs((p0[0] + p1[0]) / 2 - k[0]) + abs((p0[1] + p1[1]) / 2 - k[1]) < 0.6
            if (n(p0[0]), n(p0[1])) == (n(p1[0]), n(p1[1])):
                continue
            o.append(f"l {n(p1[0])} {n(p1[1])}" if flat else f"q {n(p1[0])} {n(p1[1])} {n(k[0])} {n(k[1])}")
            points += 1
    glyphs[ch] = {"ha": n(font["hmtx"][g][0]), "x_min": 0, "x_max": 0, "o": (" ".join(o) + " ") if o else ""}

# Crénage (Va, To, LT…) : paires de la table GPOS, gardées si elles dépassent 6 millièmes.
kern = {}
gpos = font["GPOS"].table if "GPOS" in font else None
if gpos:
    idx = sorted({i for f in gpos.FeatureList.FeatureRecord if f.FeatureTag == "kern" for i in f.Feature.LookupListIndex})
    for i in idx:
        lk = gpos.LookupList.Lookup[i]
        for st in lk.SubTable:
            if lk.LookupType == 9:
                st = st.ExtSubTable
            if st.LookupType != 2:
                continue
            cov = st.Coverage.glyphs
            for gi, a in enumerate(cov):
                if a not in names:
                    continue
                if st.Format == 1:
                    for r in st.PairSet[gi].PairValueRecord:
                        if r.SecondGlyph in names and r.Value1 and getattr(r.Value1, "XAdvance", 0):
                            kern.setdefault((a, r.SecondGlyph), r.Value1.XAdvance)
                else:
                    c1 = st.ClassDef1.classDefs.get(a, 0)
                    for b in names:
                        v = st.Class1Record[c1].Class2Record[st.ClassDef2.classDefs.get(b, 0)].Value1
                        if v and getattr(v, "XAdvance", 0):
                            kern.setdefault((a, b), v.XAdvance)
k = {}
for (a, b), v in kern.items():
    if abs(v) * 1000 / upem >= 6:
        k.setdefault(names[a], {})[names[b]] = n(v)

out = {
    "glyphs": glyphs,
    "familyName": "Yris Rond",
    "ascender": font["hhea"].ascent, "descender": font["hhea"].descent,
    "underlinePosition": -100, "underlineThickness": 50,
    "boundingBox": {"yMin": font["head"].yMin, "xMin": font["head"].xMin, "yMax": font["head"].yMax, "xMax": font["head"].xMax},
    "resolution": upem,
    "capHeight": font["OS/2"].sCapHeight, "xHeight": font["OS/2"].sxHeight,
    "original_font_information": {"font": "Google Sans Flex", "license": "SIL Open Font License 1.1", "url": "https://fonts.google.com/specimen/Google+Sans+Flex"},
    "cssFontWeight": "bold", "cssFontStyle": "normal",
    "kern": k,
}
dst = os.path.join(os.path.dirname(__file__), "..", "..", "public", "fonts", "yris-rond.typeface.json")
json.dump(out, open(dst, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(len(glyphs), "signes,", points, "courbes,", sum(map(len, k.values())), "paires de crénage,", os.path.getsize(dst) // 1024, "Ko, em", upem, "capitale", out["capHeight"], "x", out["xHeight"])

"""Draws the app's own icons and packs them into a small font, assets/icons.ttf.

Run it after changing an icon: pip install fonttools skia-pathops && python3 scripts/make-icons.py
The names below, in this order, are also in src/components/icons.tsx.
"""

import pathlib
import re

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.svgLib.path import parse_path
from pathops import LineCap, LineJoin, Path, op, PathOp

# Lines on a 24 x 24 grid. A leading "fill " fills the shape instead of drawing its outline.
CIRCLE = "M{x0} {y}a{r} {r} 0 1 0 {d} 0a{r} {r} 0 1 0 -{d} 0z"


def circle(x, y, r):
    return CIRCLE.format(x0=x - r, y=y, r=r, d=2 * r)


def box(x, y, w, h, r):
    return (
        f"M{x + r} {y}h{w - 2 * r}a{r} {r} 0 0 1 {r} {r}v{h - 2 * r}a{r} {r} 0 0 1 -{r} {r}"
        f"h-{w - 2 * r}a{r} {r} 0 0 1 -{r} -{r}v-{h - 2 * r}a{r} {r} 0 0 1 {r} -{r}z"
    )


ICONS = {
    "today": ["M13 3 5 14h6l-1 7 8-11h-6z"],
    "plan": [circle(12, 12, 9), circle(12, 12, 5), circle(12, 12, 1)],
    "guides": [box(3, 5, 18, 14, 3), "m10 9 5 3-5 3z"],
    "party": [
        circle(9, 8, 3.2),
        "M3 20c0-4 2.5-6 6-6s6 2 6 6M16 5.2a3.2 3.2 0 0 1 0 5.8M18 14.6c2 .8 3 2.6 3 5.4",
    ],
    "progress": ["M4 20V11M10 20V5M16 20v-7M21 20H3"],
    "gear": [
        circle(12, 12, 3),
        "M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2",
    ],
    "chat": ["M4 5h16v11H10l-5 4v-4H4z", "M8 9.5h8M8 12.5h5"],
    "ok": ["m5 12.5 4.5 4.5L19 7.5"],
    "plus": ["M12 5v14M5 12h14"],
    "minus": ["M5 12h14"],
    "back": ["m14.5 5-7 7 7 7"],
    "x": ["m6 6 12 12M18 6 6 18"],
    "go": ["m9.5 5 7 7-7 7"],
    "swap": ["M4 9h14l-4-4M20 15H6l4 4"],
    "play": ["fill m8 5 11 7-11 7z"],
    "pause": ["M8.5 6v12M15.5 6v12"],
    "shield": [
        "M12 3 4.5 6v5.5c0 4.5 3 7.8 7.5 9.5 4.5-1.7 7.5-5 7.5-9.5V6z",
        "m8.8 12 2.3 2.3 4.2-4.5",
    ],
    "warn": ["M12 4 2.8 20h18.4z", "M12 10v4.5M12 17.3v.2"],
    "cheer": [
        "M7 11v9H4v-9zM7 11l4-8c2 0 2.6 1.5 2.2 3.2L12.5 9H19c1.2 0 1.8 1 1.5 2.2l-1.7 7c-.3 1.1-1 1.8-2.2 1.8H7"
    ],
    "run": [
        circle(15, 4.5, 1.8),
        "m7 9 4-2 3 2-2.5 5 3.5 2.5V21M11.5 14 9 18l-5 1M14 9l2 2.5 3.5-.5",
    ],
    "stretch": [circle(12, 4.5, 1.8), "M4 7c3 2 5 3 8 3s5-1 8-3M12 10v5M12 15l-6 5M12 15l6 5"],
    "watch": [
        box(6.5, 6.5, 11, 11, 3.2),
        "M9 6.5 9.7 3h4.6l.7 3.5M9 17.5l.7 3.5h4.6l.7-3.5M12 9.8V12l1.5 1",
    ],
    "heart": ["M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z"],
    "kit": ["M7 8v8M4.5 9.5v5M17 8v8M19.5 9.5v5M7 12h10M2.5 12h2M19.5 12h2"],
    "home": ["m4 11 8-7 8 7v9h-5.5v-5.5h-5V20H4z"],
    "water": ["M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"],
    "protein": [
        "M4 11h16a8 8 0 0 1-5 7.5V20H9v-1.5A8 8 0 0 1 4 11z",
        "M8 8c0-2 1.5-2 1.5-4M13 8c0-2 1.5-2 1.5-4",
    ],
    "sleep": ["M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"],
    "steps": ["M4 8v8h16c0-3-2-4-5-4.5L10 7l-2 2z"],
    "calendar": [box(4, 5.5, 16, 14.5, 2.5), "M4 10.5h16M8.5 3v4M15.5 3v4"],
    "journal": ["M7 3.5h11v17H7a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2zM9 8h5M9 11.5h5", "M5 18.5a2 2 0 0 1 2-2h11"],
    "trophy": ["M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0zM7.5 6H4c0 3 1.2 4.6 3.7 5M16.5 6H20c0 3-1.2 4.6-3.7 5M12 14v3.500M8 20.500c0-2 1.5-3 4-3s4 1 4 3z"],
    "bin": ["M4.5 7h15M9.5 7V4.500h5V7M6.5 7l1 13h9l1-13M10.3 11v5M13.7 11v5"],
}

GRID, EM = 24, 1200
SCALE = EM / GRID
WIDTH = 1.8


def outline(shapes):
    whole = Path()
    for d in shapes:
        filled = d.startswith("fill ")
        path = Path()
        parse_path(d.removeprefix("fill "), path.getPen(glyphSet=None))
        edge = Path(path)
        edge.stroke(WIDTH, LineCap.ROUND_CAP, LineJoin.ROUND_JOIN, 4)
        edge.convertConicsToQuads()
        whole = op(whole, edge, PathOp.UNION)
        if filled:
            whole = op(whole, path, PathOp.UNION)
    whole.simplify(fix_winding=True, keep_starting_points=False)
    return whole


def main():
    names = list(ICONS)
    glyphs = {".notdef": TTGlyphPen(None).glyph()}
    for name in names:
        pen = TTGlyphPen(None)
        outline(ICONS[name]).draw(TransformPen(Cu2QuPen(pen, 1.0, reverse_direction=False), (SCALE, 0, 0, -SCALE, 0, EM)))
        glyphs[name] = pen.glyph()

    font = FontBuilder(EM, isTTF=True)
    font.setupGlyphOrder(list(glyphs))
    font.setupCharacterMap({0xE000 + i: name for i, name in enumerate(names)})
    font.setupGlyf(glyphs)
    font.setupHorizontalMetrics({name: (EM, font.font["glyf"][name].xMin if name != ".notdef" else 0) for name in glyphs})
    font.setupHorizontalHeader(ascent=EM, descent=0)
    font.setupNameTable({"familyName": "DuoIcons", "styleName": "Regular", "psName": "DuoIcons"})
    font.setupOS2(sTypoAscender=EM, sTypoDescender=0, sTypoLineGap=0, usWinAscent=EM, usWinDescent=0)
    font.setupPost()
    # The same icons give the same file, whenever it is made.
    font.font["head"].created = font.font["head"].modified = 3_800_000_000
    font.font.recalcTimestamp = False
    root = pathlib.Path(__file__).resolve().parent.parent
    out = root / "assets" / "icons.ttf"
    font.save(out)

    listed = re.findall(r"'(\w+)'", re.search(r"ICONS = \[(.*?)\]", (root / "src/components/icons.tsx").read_text(), re.S)[1])
    if listed != names:
        raise SystemExit(f"Copy this list to src/components/icons.tsx: {names}")
    print(f"{out.relative_to(root)}: {len(names)} icons, {out.stat().st_size} bytes")


if __name__ == "__main__":
    main()

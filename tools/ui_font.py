"""Rebuilds src/ui_font.woff2: the glyphs the game writes, cut from Noto Serif KR (SIL Open Font License 1.1).

    pip install fonttools brotli
    python tools/ui_font.py path/to/NotoSerifKR-VF.ttf

Run it when `npm run check` reports letters the font does not have. Windows 11 ships the source as C:/Windows/Fonts/NotoSerifKR-VF.ttf.
"""
import pathlib
import sys

from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
text = "".join(p.read_text(encoding="utf-8") for d in ("data", "engine", "game") for p in sorted((ROOT / d).glob("*.js")))
letters = {c for c in text if "가" <= c <= "힣"} | {chr(c) for c in range(32, 127)} | set("·×−→←↑↓…%")

font = TTFont(sys.argv[1])
font = instantiateVariableFont(font, {"wght": 600})
options = Options(flavor="woff2", layout_features=["kern", "liga"], hinting=False, name_IDs=[0, 1, 2, 4, 5, 6, 7, 13, 14], notdef_outline=True)
cut = Subsetter(options)
cut.populate(text="".join(letters))
cut.subset(font)
font.flavor = "woff2"
font.save(ROOT / "src/ui_font.woff2")
(ROOT / "src/ui_font.txt").write_text("".join(sorted(letters)) + "\n", encoding="utf-8", newline="\n")
missing = letters - {chr(c) for c in font.getBestCmap()}
print(len(letters), "letters,", (ROOT / "src/ui_font.woff2").stat().st_size, "bytes", "missing: " + "".join(sorted(missing)) if missing else "")

"""Stamp a new version before pushing: every ?v= in index.html and version.json get the same time stamp.
Open copies of the Desk notice version.json changing and offer a Reload.

    python3 tools/bump.py
"""
import re, json, time
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
v = time.strftime("%Y%m%d%H%M")
p = ROOT / "index.html"
p.write_text(re.sub(r"\?v=[0-9]+", "?v=" + v, p.read_text()))
(ROOT / "version.json").write_text(json.dumps({"v": v}) + "\n")
print("version", v)

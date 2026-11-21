"""Run every Writing Desk test in a real Chrome.

Needs: Python 3, `pip install playwright`, and Google Chrome (or set CHROME=/path/to/chrome).
The tests open http://localhost:8800/writing-desk/ and ../lamp-room/, so the writing-desk and
lamp-room repos must sit side by side in one folder. This script serves that folder on port 8800
if nothing is there yet.

    python3 tests/run_all.py          # everything
    python3 tests/run_all.py t9 t14   # just these

A test fails when it crashes, or prints a line starting with ERR (a page error) or FAIL.
Everything runs in the ?test practice library inside Chrome: no real books are touched.
"""
import subprocess, sys, socket, time, re
from pathlib import Path
HERE = Path(__file__).resolve().parent
TESTS = sorted((p for p in HERE.glob("t*.py")), key=lambda p: (len(p.stem), p.stem))

def serving():
    try: socket.create_connection(("localhost", 8800), 0.5).close(); return True
    except OSError: return False

server = None
if not serving():
    server = subprocess.Popen([sys.executable, "-m", "http.server", "8800"], cwd=HERE.parent.parent, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
want = set(sys.argv[1:])
bad = []
try:
    for t in TESTS:
        if want and t.stem not in want: continue
        t0 = time.time()
        r = subprocess.run([sys.executable, str(t)], capture_output=True, text=True, timeout=300)
        out = r.stdout + r.stderr
        hits = [l for l in out.splitlines() if re.match(r"\s*(ERR|FAIL)\b", l) and not re.match(r"\s*ERR \[\]\s*$", l)]
        ok = r.returncode == 0 and not hits
        print(f"{'ok  ' if ok else 'FAIL'} {t.stem:5} {time.time() - t0:5.1f}s")
        if not ok: bad.append(t.stem); print("      " + "\n      ".join((hits or out.strip().splitlines())[-8:]))
finally:
    if server: server.terminate()
print("\nAll passed." if not bad else f"\n{len(bad)} failed: {' '.join(bad)}")
sys.exit(1 if bad else 0)

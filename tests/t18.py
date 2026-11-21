from pathlib import Path
import os, shutil
HERE = Path(__file__).resolve().parent; REPO = HERE.parent; FIX = HERE/"fixtures"; OUT = HERE/"out"; OUT.mkdir(exist_ok=True)
BROWSER = {"executable_path": os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")} if (os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")) else {}
import asyncio
from playwright.async_api import async_playwright
U="http://localhost:8800/writing-desk/"
# Nov 2026 cleanup: slim header, More menu, focus, Continue, find & replace, ignore a finding, scene status, scene beats, Trash restore, lighter guidance
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**BROWSER, args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width":1360,"height":820})
        pg.on("pageerror", lambda e: print("ERR", e))
        ev = pg.evaluate
        def check(name, ok): print(("ok   " if ok else "FAIL ") + name)
        await pg.goto(U+"?test&fresh#/shelf"); await pg.wait_for_timeout(3000)
        await pg.goto(U+"?test#/book/The%20Salt%20Road"); await pg.wait_for_timeout(2500)
        check("stats folded by default", await ev("()=>document.querySelector('#statbar').classList.contains('fold')"))
        check("seven rail tools hidden behind More", await ev("()=>document.querySelectorAll('.rail .moremenu [data-ft]').length===3"))
        check("eight stages in the strip, Polish not Edit", await ev("()=>[...document.querySelectorAll('.rail .strip button')].map(b=>b.textContent.replace(/[✓●] /,'')).join(',')==='Setup,Outline,Draft,Revise,Polish,Format,Publish,Market'"))
        await pg.click("#moreb"); await pg.click(".moremenu [data-ft=build]"); await pg.wait_for_timeout(1200)
        check("More opens Build", await ev("()=>!document.querySelector('#forgeview').classList.contains('hidden') && /Build/.test(document.querySelector('#moreb').textContent)"))
        await pg.click(".rail [data-ft='']"); await pg.wait_for_timeout(400)
        await pg.click("#focus"); await pg.wait_for_timeout(300)
        check("focus hides the binder", await ev("()=>getComputedStyle(document.querySelector('.binder')).display==='none'"))
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(300)
        check("Esc leaves focus", await ev("()=>!document.body.classList.contains('wd-focus')"))
        # find and replace across the book
        await pg.keyboard.press("Control+f"); await pg.wait_for_timeout(500)
        await pg.fill("#fq", "Mara"); await pg.fill("#fr", "Maren"); await pg.click("#ff button[type=submit]"); await pg.wait_for_timeout(1200)
        n = await ev("()=>document.querySelectorAll('.fsnip mark').length"); check(f"find shows matches ({n})", n >= 1)
        await pg.click("#frall"); await pg.wait_for_timeout(300); await pg.click("#frall"); await pg.wait_for_timeout(1500)
        check("replace all changed the open page", await ev("()=>document.querySelector('#ed').innerText.includes('Maren') && !/\\bMara\\b/.test(document.querySelector('#ed').innerText)"))
        old = await ev("async()=>{const b=Desk.E.book, sc=Desk.E.sc; for (const s of await Store.listSnapshots(b, sc)) if (/\\bMara\\b/.test(await Store.readSnapshot(b, sc, s.name))) return true; return false}")
        check("old text kept in History", old)
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(300)
        # scene status and scene beats
        sid = await ev("()=>Desk.E.sc.id")
        await pg.click(f"[data-st='{sid}']"); await pg.wait_for_timeout(500); await pg.click(f"[data-st='{sid}']"); await pg.wait_for_timeout(500)
        check("status dot cycles to revised", await ev("()=>Desk.E.sc.status==='revised'"))
        await pg.click(".panel .tabs [data-t=beats]"); await pg.wait_for_timeout(400)
        await pg.fill("#sbeats", "Maren lies about the map."); await pg.wait_for_timeout(1300)
        check("scene beats saved", await ev("()=>Desk.E.sc.beats==='Maren lies about the map.'"))
        # trash and restore
        await ev("async()=>{const b=Desk.E.book; const ch=b.chapters[1]; await Store.trashScene(b, ch, ch.scenes[0]);}")
        await pg.goto(U+"?test#/book/The%20Salt%20Road"); await pg.wait_for_timeout(2000)
        await pg.click("#trashb"); await pg.wait_for_timeout(600)
        check("trash lists the deleted scene", await ev("()=>/Night Camp/.test(document.querySelector('.trashlist').innerText)"))
        await pg.click("[data-tres='0']"); await pg.wait_for_timeout(1500)
        check("restored into its chapter", await ev("()=>Desk.E.book.chapters[1].scenes.some(s=>s.title==='Night Camp')"))
        # ignore a Check finding
        await ev("async()=>{const b=Desk.E.book; await Store.addScene(b, b.chapters[1], 'Tells', null, 'He paused for a long moment. Something shifted in his chest. She let out a breath she did not know she was holding. For a long moment nobody spoke.\\n')}")
        await pg.click(".rail [data-ft=check]"); await pg.wait_for_timeout(300); await pg.click("[data-scope=book]"); await pg.wait_for_timeout(1500)
        await ev("()=>document.querySelectorAll('details').forEach(d=>d.open=true)")
        ign = await ev("()=>{const b=document.querySelector('[data-ign]'); if(!b) return null; const k=b.dataset.ign; b.click(); return k}")
        await pg.wait_for_timeout(800)
        if ign:
            check("ignored spot saved on the book", await ev(f"()=>Desk.E.book.checkIgnore.spots.includes({ign!r})"))
            await pg.click("#rerun"); await pg.wait_for_timeout(1500)
            check("ignored spot stays hidden", await ev(f"()=>![...document.querySelectorAll('[data-ign]')].some(b=>b.dataset.ign==={ign!r})"))
        else: print("FAIL no Check findings to ignore")
        # lighter guidance
        await ev("async()=>{Store.settings.writers[0].light=true; await Store.saveSettings()}")
        await pg.click(".rail .strip [data-ft=draft]"); await pg.wait_for_timeout(800)
        check("lighter guidance: no gate badges, can mark done", await ev("()=>!document.querySelector('#forgeview .fcheck.gate') && !!document.querySelector('#markdone')"))
        # continue on the shelf
        await pg.goto(U+"?test#/shelf"); await pg.wait_for_timeout(1500)
        check("Continue writing on the shelf", await ev("()=>!!document.querySelector('.card.continue')"))
        await b.close()
asyncio.run(main())

from pathlib import Path
import os, shutil
HERE = Path(__file__).resolve().parent; REPO = HERE.parent; FIX = HERE/"fixtures"; OUT = HERE/"out"; OUT.mkdir(exist_ok=True)
BROWSER = {"executable_path": os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")} if (os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")) else {}
import asyncio, json
from playwright.async_api import async_playwright
U="http://localhost:8800/writing-desk/"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**BROWSER, args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width":1450,"height":950}); errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
        await pg.goto(U+"?test&fresh#/title/t-lamptest1"); await pg.wait_for_timeout(1800)
        await pg.select_option("#bf [name=writer]","Writer One"); await pg.click("#bf .btn.primary"); await pg.wait_for_timeout(1500)
        await pg.evaluate("""async()=>{const b=Store.books.find(x=>x.lampTitle==='t-lamptest1'); const c=b.chapters[0], s=c.scenes[0];
          await Store.writeScene(b,c,s,"Mara's green eyes narrowed. The next morning she left.\\n",true);
          const s2=await Store.addScene(b,c,'Two',null,'',false); await Store.writeScene(b,c,s2,'Three days later, on Tuesday, Mara had grey eyes. Mara, 29, sighed.\\n',true);
          b.targetWords='60000'; b.started='2026-09-01'; await Store.saveBook(b);
          Store.settings.writers[0].monthGoal=50000; await Store.saveSettings();
          const o=Store.books.find(x=>x.title==='The Salt Road'); o.started='2026-01-10'; o.finished='2026-05-20'; await Store.saveBook(o);}""")
        await pg.goto(U+"?test#/title/t-lamptest1"); await pg.reload(); await pg.wait_for_timeout(2000)
        print("stats:", (await pg.inner_text("#statbar")).replace("\n"," | "))
        # sprint: start 10 min then fast-forward
        await pg.click("#sprintb"); await pg.wait_for_timeout(300); await pg.click("[data-close='10']"); await pg.wait_for_timeout(500)
        await pg.click("#ed"); await pg.keyboard.press("Control+End"); await pg.keyboard.type(" She ran and ran and ran until the salt gave way.")
        await pg.wait_for_timeout(1500)
        await pg.evaluate("()=>{}")
        await pg.evaluate("()=>{ /* fast forward */ }")
        await pg.evaluate("()=>window.dispatchEvent(new Event('x'))")
        await pg.evaluate("()=>{const s=document.querySelector('#sprintb'); }")
        await pg.evaluate("()=>{ }")
        await pg.evaluate("()=>{ const all=[...document.querySelectorAll('#sprintb')]; }")
        # end it via menu
        await pg.click("#sprintb"); await pg.wait_for_timeout(300); await pg.click("#modal [data-close=yes]"); await pg.wait_for_timeout(1500)
        print("sprint modal:", (await pg.inner_text("#modal .wd-dlg")).replace("\n"," | "))
        await pg.click("#setpace"); await pg.wait_for_timeout(600); await pg.click("#tolog"); await pg.wait_for_timeout(600)
        print("lamp cfg:", await pg.evaluate("async()=>Lamp.config()"))
        print("logs:", await pg.evaluate("""async()=>{const d=await (await Lamp.root.getDirectoryHandle('Ledger')).getDirectoryHandle('logs'); const o=[]; for await (const [n,h] of d.entries()) o.push(JSON.parse(await (await h.getFile()).text())); return o}"""))
        await pg.click("#modal [data-close]"); await pg.wait_for_timeout(500)
        print("stats2:", (await pg.inner_text("#statbar")).replace("\n"," | "))
        await pg.screenshot(path=str(OUT/"stats.png"))
        # timeline
        await pg.click("#rail [data-ft=time]"); await pg.wait_for_timeout(1200)
        await pg.fill("#tstart","2026-03-02"); await pg.dispatch_event("#tstart","change"); await pg.wait_for_timeout(1000)
        await pg.click("#tsuggest"); await pg.wait_for_timeout(1200)
        print("timeline:", (await pg.inner_text(".tline")).replace("\n"," | ")[:600])
        await pg.screenshot(path=str(OUT/"timeline.png"))
        # continuity
        await pg.click("#rail [data-ft=cast]"); await pg.wait_for_timeout(1500)
        await pg.fill("#nn","Mara Voss"); await pg.click("#addn .btn"); await pg.wait_for_timeout(1500)
        print("cont:", (await pg.inner_text(".cont")).replace("\n"," | ")[:500])
        # settings pace
        await pg.goto(U+"?test#/settings"); await pg.wait_for_timeout(1500)
        print("pace field:", await pg.evaluate("()=>[...document.querySelectorAll('[data-pace]')].map(x=>x.value)"), await pg.evaluate("()=>[...document.querySelectorAll('[data-goal]')].map(x=>x.value)"))
        print("ERR", errs); await b.close()
asyncio.run(main())

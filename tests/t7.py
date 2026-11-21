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
        pg = await b.new_page(viewport={"width":1400,"height":900}); errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
        await pg.goto(U+"?test&fresh#/shelf"); await pg.wait_for_timeout(2000)
        await pg.screenshot(path=str(OUT/"wp-shelf.png"), full_page=True)
        print("unlinked:", await pg.locator("[data-bring]").count())
        # arrive via the Lamp Room icon route
        await pg.goto(U+"?test#/title/t-lamptest1"); await pg.wait_for_timeout(1500)
        print("dialog:", await pg.inner_text("#modal h2"))
        print("prefill:", await pg.evaluate("()=>['title','series','seriesNo','penName','writer'].map(k=>document.querySelector('#bf [name='+k+']').value)"))
        await pg.click("#bf .btn.primary"); await pg.wait_for_timeout(1500)
        bk = await pg.evaluate("()=>{const b=Store.books.find(x=>x.lampTitle==='t-lamptest1'); return {t:b.title,cover:b.cover,series:b.series,no:b.seriesNo,pen:b.penName,w:b.writer}}")
        print("desk book:", bk)
        await pg.goto(U+"?test#/title/t-lamptest1"); await pg.wait_for_timeout(1200)
        print("second visit url:", pg.url)
        # import into it
        await pg.click(".tabs [data-t=book]"); await pg.wait_for_timeout(400)
        await pg.click("text=Import a manuscript into this book"); await pg.wait_for_timeout(800)
        await pg.set_input_files("#msf",str(FIX/"manuscript.docx")); await pg.wait_for_timeout(800)
        await pg.click("#impf .btn.primary"); await pg.wait_for_timeout(2000)
        print("chapters:", await pg.evaluate("()=>Store.books.find(x=>x.lampTitle==='t-lamptest1').chapters.map(c=>c.title+':'+c.scenes.length)"))
        # change details -> lamp title updated
        await pg.click(".tabs [data-t=book]"); await pg.wait_for_timeout(400)
        await pg.fill("#bookf [name=title]","Ember Vow (Revised)"); await pg.click("#bookf .btn.primary"); await pg.wait_for_timeout(800)
        # new fresh book -> lamp title
        await pg.goto(U+"?test#/new"); await pg.wait_for_timeout(1000)
        await pg.fill("#fresh [name=title]","Starfall Contract"); await pg.select_option("#fresh [name=penName]","Pen Name Three")
        await pg.click("#fresh .btn.primary"); await pg.wait_for_timeout(1500)
        titles = await pg.evaluate("async()=>{await Lamp.load(); return Lamp.titles.map(t=>({id:t.id,n:t.name,w:t.writer,pen:t.penName,s:t.series,no:t.seriesNo,cur:(t.stages.find(s=>!s.done)||{}).type}))}")
        print(json.dumps(titles))
        print("ERR", errs)
        # Lamp Room side: copy titles into the Lamp Room's own test library and look for the icon
        data = await pg.evaluate("""async()=>{const r=await (await navigator.storage.getDirectory()).getDirectoryHandle('_lamp-room-test'); const td=await (await r.getDirectoryHandle('Ledger')).getDirectoryHandle('titles'); const out={}; for await (const [n,h] of td.entries()) out[n]=await (await h.getFile()).text(); return out}""")
        c2 = await b.new_context(viewport={"width":1400,"height":1000}); lp = await c2.new_page(); e2=[]
        lp.on("pageerror", lambda e: e2.append(str(e)))
        await lp.goto("http://localhost:8800/lamp-room/?test"); await lp.wait_for_timeout(1500)
        await lp.evaluate("""async(data)=>{const r=await navigator.storage.getDirectory(); const td=await (await r.getDirectoryHandle('Ledger',{create:true})).getDirectoryHandle('titles',{create:true}); for (const [n,t] of Object.entries(data)){const w=await (await td.getFileHandle(n,{create:true})).createWritable(); await w.write(t); await w.close();}}""", data)
        await lp.reload(); await lp.wait_for_timeout(3000)
        icons = await lp.locator('a[title="Open in the Writing Desk"]').evaluate_all("els=>els.map(e=>e.getAttribute('href'))")
        print("lamp icons:", icons)
        el = lp.locator("text=Writing projects").first
        await el.scroll_into_view_if_needed(); await lp.wait_for_timeout(500)
        await lp.screenshot(path=str(OUT/"lamp-writing.png"))
        print("ERR2", e2); await b.close()
asyncio.run(main())

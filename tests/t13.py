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
        pg = await b.new_page(viewport={"width":1300,"height":1000}); errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
        await pg.goto(U+"?test&fresh#/shelf"); await pg.wait_for_timeout(1500)
        await pg.evaluate("""async()=>{const b1=Store.books.find(x=>x.title==='The Salt Road'); b1.cast=[{name:'Mara Voss',aliases:['Mara'],kind:'person'},{name:'Teo Ruiz',aliases:['Teo'],kind:'person'}]; b1.started='2026-01-01'; b1.finished='2026-04-01'; b1.storyStart='2026-03-02'; b1.chapters[0].scenes[0].when={day:1}; b1.chapters[1].scenes[0].when={day:6}; await Store.saveBook(b1);
          await Store.writeScene(b1,b1.chapters[0],b1.chapters[0].scenes[0],"Mara, 29, had grey eyes. Mara's grey eyes watched Teo.\\n",true);
          const b2=await Store.createBook({title:'The Glass Flats',series:'Test Series',seriesNo:'2',penName:'Pen Name One',writer:'Writer One'},[{title:'Chapter 1',scenes:[{title:'S1',text:"Mara, 27, blinked her green eyes. Teo laughed.\\n"}]}]);
          b2.storyStart='2026-03-04'; b2.chapters[0].scenes[0].when={day:2}; b2.started='2026-05-01'; await Store.saveBook(b2);}""")
        await pg.goto(U+"?test#/shelf"); await pg.reload(); await pg.wait_for_timeout(1500)
        await pg.click("a.plaque"); await pg.wait_for_timeout(2500)
        print((await pg.inner_text("main")).replace("\n"," | ")[:2000])
        await pg.screenshot(path=str(OUT/"series.png"), full_page=True)
        await pg.click("#nextbook"); await pg.wait_for_timeout(400); await pg.fill("#pv","Salt and Ash"); await pg.click("#pf .btn.primary"); await pg.wait_for_timeout(2000)
        print("new:", await pg.evaluate("async()=>{const b=Store.books.find(x=>x.title==='Salt and Ash'); return {no:b.seriesNo, pen:b.penName, cast:b.cast.map(c=>c.name), refs:(await Store.listReference(b)).map(r=>r.name), forge:b.forge.done, url:location.hash}}"))
        print("ERR", errs); await b.close()
asyncio.run(main())

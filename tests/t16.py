from pathlib import Path
import os, shutil
HERE = Path(__file__).resolve().parent; REPO = HERE.parent; FIX = HERE/"fixtures"; OUT = HERE/"out"; OUT.mkdir(exist_ok=True)
BROWSER = {"executable_path": os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")} if (os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")) else {}
import asyncio, json, base64
from playwright.async_api import async_playwright
U="http://localhost:8800/writing-desk/"
TEXT = """Mara stepped off the bus. “Is this the salt road?”

“It is,” Teo said. “Unless the map's lying again.”

She laughed. “It always lies.”

“Then we walk,” he growled.

“Fine.”

“Fine.”

[Quest accepted: Cross the Flats]

Ines leaned on the truck. “You two are exhausting.”

“Nobody asked you,” Mara snapped.
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**BROWSER, args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width":1450,"height":1000}, accept_downloads=True)
        pg = await ctx.new_page(); errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
        await pg.goto(U+"?test&fresh#/shelf"); await pg.wait_for_timeout(1500)
        await pg.evaluate("""async(t)=>{const bk=Store.books.find(x=>x.title==='The Salt Road'); await Store.writeScene(bk,bk.chapters[0],bk.chapters[0].scenes[0],t,true);
          bk.cast=[{name:'Mara Voss',aliases:['Mara'],kind:'person',voice:'f'},{name:'Teo Ruiz',aliases:['Teo'],kind:'person',voice:'m'},{name:'Ines',aliases:[],kind:'person'}]; await Store.saveBook(bk);}""", TEXT)
        await pg.goto(U+"?test#/book/The%20Salt%20Road"); await pg.reload(); await pg.wait_for_timeout(1800)
        await pg.click("#moreb"); await pg.click(".moremenu [data-ft=voices]"); await pg.wait_for_timeout(1500)
        await pg.click("[data-vf=all]"); await pg.wait_for_timeout(800)
        rows = await pg.evaluate("()=>[...document.querySelectorAll('.vline')].map(r=>[r.querySelector('select').value, r.querySelector('.vtext').textContent.slice(0,40), r.querySelector('.vhow').textContent, r.querySelector('.vtone').value])")
        for r in rows: print(r)
        await pg.screenshot(path=str(OUT/"voices.png"))
        # set Ines female, readers, fix the second "Fine." to Teo
        await pg.select_option("[data-cv='Ines']","f"); await pg.wait_for_timeout(1200)
        await pg.select_option("[data-reader='n']","Writer One"); await pg.select_option("[data-reader='f']","Writer One"); await pg.select_option("[data-reader='m']","Writer Two"); await pg.wait_for_timeout(300)
        if await pg.locator("[data-reader='s']").count(): await pg.select_option("[data-reader='s']","Cast 1")
        await pg.click("[data-vf=all]"); await pg.wait_for_timeout(800)
        sels = pg.locator(".vline select"); n = await sels.count()
        for i in range(n):
            t = await pg.locator(".vline .vtext").nth(i).text_content()
            if t.startswith("“Fine.”"):
                await sels.nth(i).select_option("Mara Voss" if i % 2 == 0 else "Teo Ruiz")
        await pg.wait_for_timeout(1000)
        async with pg.expect_download() as d: await pg.click("#vdocx")
        dl = await d.value; await dl.save_as(str(OUT/"hl.docx"))
        dls = []
        pg.on("download", lambda d: dls.append(d))
        await pg.click("#vscripts"); await pg.wait_for_timeout(2500)
        for i,dd in enumerate(dls): await dd.save_as(str(OUT/f"script{i}.docx")); print("script:", dd.suggested_filename)
        await pg.click("#vsend"); await pg.wait_for_timeout(1500)
        if await pg.locator("#modal:not(.hidden)").count(): await pg.click("#modal [data-close=yes]"); await pg.wait_for_timeout(1500)
        if await pg.locator("#modal:not(.hidden)").count(): await pg.click("#modal [data-close=yes]"); await pg.wait_for_timeout(1500)
        lampjson = await pg.evaluate("""async()=>{const bk=Store.books.find(x=>x.title==='The Salt Road'); const d=await (await Lamp.root.getDirectoryHandle('Books')).getDirectoryHandle(bk.lampAudio.folder); return await (await (await d.getFileHandle('book.json')).getFile()).text()}""")
        open(str(OUT/"lampbook.json"),"w").write(lampjson)
        lb = json.loads(lampjson); print("parts:", lb["parts"]); print("ch1:", json.dumps(lb["chapters"][0]["paras"][:6], ensure_ascii=False)[:700]); print("cues:", [(s["char"], len(s["lines"])) for s in lb["cues"]["scripts"]])
        print("sent badge:", await pg.locator(".badge.ok").count())
        print("ERR", errs); await b.close()
asyncio.run(main())

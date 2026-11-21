from pathlib import Path
import os, shutil
HERE = Path(__file__).resolve().parent; REPO = HERE.parent; FIX = HERE/"fixtures"; OUT = HERE/"out"; OUT.mkdir(exist_ok=True)
BROWSER = {"executable_path": os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")} if (os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")) else {}
import asyncio, json
from playwright.async_api import async_playwright
U="http://localhost:8800/writing-desk/"
TEXT = """Mara let out a breath she didn't know she was holding. The weight of the salt road pressed on her, and somehow she just kept walking. She looked at Teo. She looked at the flats. She looked at the sky, which was very blue.

“We should go,” Teo hissed softly.

“Fine,” Mara smiled.

It wasn't fear, but something older. The air was thick with ozone and the unspoken promise of rain — the kind of rain that turned salt to glue, the kind of rain that the old guides at Bitter Wells warned about, the kind of rain that nobody in Bitter Wells had seen in nine years, which was a long time to wait for anything at all in a town like that one.

Teo turned to Mara. Teo turned back to the road. The road was quiet. The road was long. The truck was parked at Bitter Wells. Mara walked to the truck at Bitter Wells and the door was opened by Teo.
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**BROWSER, args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width":1400,"height":950}); errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
        await pg.goto(U+"?test&fresh#/shelf"); await pg.wait_for_timeout(1800)
        await pg.evaluate("""async(t)=>{const b=Store.books.find(x=>x.title==='The Salt Road'); b.genre='Dark Fantasy'; await Store.saveBook(b); await Store.writeScene(b,b.chapters[0],b.chapters[0].scenes[0],t,true); const p=await Store.readPack('Dark Fantasy'); p.checks.budgets={'salt':2}; await Store.savePack('Dark Fantasy',null,p.checks);}""", TEXT)
        await pg.goto(U+"?test#/shelf"); await pg.wait_for_timeout(1200)
        await pg.click(".spine >> nth=0"); await pg.wait_for_timeout(1200)
        await pg.click("#rail [data-ft=check]"); await pg.wait_for_timeout(1500)
        print("tiles:", await pg.locator(".tile").all_inner_texts())
        print("sections:", [t.split("\n")[0] for t in await pg.locator("details.csec > summary").all_inner_texts()])
        await pg.screenshot(path=str(OUT/"check.png"), full_page=False)
        # open sections & dump
        for d in await pg.locator("details.csec").all(): await d.evaluate("d=>d.open=true")
        txt = await pg.inner_text("#forgeview"); print(txt[:3500])
        # show button
        await pg.click("details.csec[data-sec=tells] details.crow >> nth=0"); await pg.wait_for_timeout(200)
        await pg.click("details.csec[data-sec=tells] [data-go] >> nth=0"); await pg.wait_for_timeout(1200)
        print("highlights:", await pg.evaluate("()=>CSS.highlights.get('wd-check')?.size||0"))
        await pg.screenshot(path=str(OUT/"check-show.png"))
        # cast
        await pg.click("#rail [data-ft=cast]"); await pg.wait_for_timeout(1500)
        print("suggested:", await pg.locator(".sugg label").all_inner_texts())
        await pg.click("#keep"); await pg.wait_for_timeout(1200)
        await pg.screenshot(path=str(OUT/"cast.png"))
        print("cast:", await pg.evaluate("()=>Store.books.find(x=>x.title==='The Salt Road').cast"))
        print("heat:", await pg.locator(".heat").first.inner_text())
        await pg.click(".tabs [data-t=who]"); await pg.wait_for_timeout(600)
        print("panel:", await pg.inner_text("#ptab"))
        # packs
        await pg.goto(U+"?test#/settings"); await pg.wait_for_timeout(1200)
        print("packs:", await pg.locator("[data-pack]").all_inner_texts())
        await pg.click("[data-pack='Dark Fantasy']"); await pg.wait_for_timeout(500)
        await pg.fill("#ptl","ancient evil\nshadows danced"); await pg.click("#pk .btn.primary"); await pg.wait_for_timeout(600)
        print("pack:", await pg.evaluate("async()=>(await Store.readPack('Dark Fantasy')).checks"))
        print("ERR", errs); await b.close()
asyncio.run(main())

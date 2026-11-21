from pathlib import Path
import os, shutil
HERE = Path(__file__).resolve().parent; REPO = HERE.parent; FIX = HERE/"fixtures"; OUT = HERE/"out"; OUT.mkdir(exist_ok=True)
BROWSER = {"executable_path": os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")} if (os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")) else {}
import asyncio, json
from playwright.async_api import async_playwright
U="http://localhost:8800/writing-desk/"
LT="async()=>{const t=await Lamp.readTitle('t-lamptest1'); return t.stages.map(s=>s.type+':'+(s.done?'Y':'n')).join(' ')}"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**BROWSER, args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width":1400,"height":950}); await ctx.grant_permissions(["clipboard-read","clipboard-write"])
        pg = await ctx.new_page(); errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
        await pg.goto(U+"?test&fresh#/title/t-lamptest1"); await pg.wait_for_timeout(2000)
        await pg.select_option("#bf [name=writer]","Writer One"); await pg.fill("#bf [name=genre]","Dark Fantasy")
        await pg.click("#bf .btn.primary"); await pg.wait_for_timeout(2000)
        print("rail:", await pg.locator("#rail button").all_inner_texts())
        await pg.click("#rail [data-ft=draft]"); await pg.wait_for_timeout(500)
        print("prompt:", await pg.inner_text("#fp"))
        await pg.click("#fpc"); await pg.wait_for_timeout(300)
        print("clipboard:", await pg.evaluate("navigator.clipboard.readText()"))
        for cb in await pg.locator("[data-ck]").all(): await cb.check(); await pg.wait_for_timeout(250)
        await pg.screenshot(path=str(OUT/"forge-draft.png"))
        await pg.click("#markdone"); await pg.wait_for_timeout(1200)
        print("after done rail:", await pg.locator("#rail button").all_inner_texts())
        print("lamp:", await pg.evaluate(LT))
        # Revise gate blocks Edit
        await pg.click("#rail [data-ft=aedit]"); await pg.wait_for_timeout(400)
        print("blocked hint:", (await pg.locator(".card.hint").all_inner_texts())[:1])
        await pg.click("#rail [data-ft=draft]"); await pg.wait_for_timeout(400)
        await pg.click("#reopen"); await pg.wait_for_timeout(1000)
        print("after reopen lamp:", await pg.evaluate(LT))
        # Lamp-side change flows back
        await pg.evaluate("async()=>{await Lamp.setStage('t-lamptest1','revise',true)}")
        await pg.goto(U+"?test#/title/t-lamptest1"); await pg.wait_for_timeout(2000)
        print("rail after lamp change:", await pg.locator("#rail button").all_inner_texts())
        # back to manuscript, dictation placement
        await pg.click("#rail [data-ft='']"); await pg.wait_for_timeout(400)
        await pg.click("#ed")
        await pg.evaluate("()=>{Dictation.place(' the smoke rose comma slow and mean period she watched it go new paragraph open quote leave it comma close quote he said period')}")
        await pg.wait_for_timeout(1800)
        print("ed:", await pg.evaluate("()=>Editor.htmlToMd(document.querySelector('#ed'))"))
        print("dict button:", await pg.inner_text("#dict"))
        await pg.screenshot(path=str(OUT/"forge-ms.png"))
        print("ERR", errs); await b.close()
asyncio.run(main())

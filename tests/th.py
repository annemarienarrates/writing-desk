from pathlib import Path
import os, shutil
HERE = Path(__file__).resolve().parent; REPO = HERE.parent; FIX = HERE/"fixtures"; OUT = HERE/"out"; OUT.mkdir(exist_ok=True)
BROWSER = {"executable_path": os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")} if (os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")) else {}
import asyncio
from playwright.async_api import async_playwright
U="http://localhost:8800/writing-desk/"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**BROWSER, args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width":1300,"height":900})
        pg.on("pageerror", lambda e: print("ERR", e))
        await pg.goto(U+"?test#/help"); await pg.wait_for_timeout(2500)
        print(await pg.evaluate("()=>[document.querySelectorAll('.hp-sec').length, [...document.querySelectorAll('.hp-dl-btns a')].map(a=>a.getAttribute('href'))]"))
        for h in await pg.evaluate("()=>[...document.querySelectorAll('.hp-dl-btns a')].map(a=>a.href)"):
            r = await pg.request.get(h); print(r.status, h.split('/')[-1])
        await pg.click("[data-go=hp-voices]"); await pg.wait_for_timeout(800)
        print("nav on:", await pg.evaluate("()=>document.querySelector('#nav a[data-r=help]').classList.contains('on')"))
        await pg.click("#nav a[data-r=shelf]"); await pg.wait_for_timeout(1500); print("shelf books:", await pg.evaluate("()=>document.querySelectorAll('.spine').length"))
        # before a library: a fresh profile in normal mode shows the gate with the guide link
        pg2 = await (await b.new_context()).new_page(); pg2.on("pageerror", lambda e: print("ERR2", e))
        await pg2.goto(U); await pg2.wait_for_timeout(1500); print("gate link:", await pg2.evaluate("()=>!!document.querySelector('.gate a[href=\"#/help\"]')"))
        await pg2.click(".gate a[href='#/help']"); await pg2.wait_for_timeout(1200); print("help before library:", await pg2.evaluate("()=>document.querySelectorAll('.hp-sec').length"))
        await b.close()
asyncio.run(main())

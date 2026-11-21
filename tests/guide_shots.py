from pathlib import Path
import os, shutil
HERE = Path(__file__).resolve().parent; REPO = HERE.parent; FIX = HERE/"fixtures"; OUT = HERE/"out"; OUT.mkdir(exist_ok=True)
BROWSER = {"executable_path": os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")} if (os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")) else {}
import asyncio
from playwright.async_api import async_playwright
U="http://localhost:8800/writing-desk/"
O=str(REPO/"guide"/"img")+"/"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**BROWSER, args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width":1360,"height":820}, device_scale_factor=2)
        pg.on("pageerror", lambda e: print("ERR", e))
        async def shot(n, clip={"x":0,"y":0,"width":1360,"height":660}):
            await pg.evaluate("()=>document.querySelectorAll('#toasts > *').forEach(t=>t.remove())"); await pg.wait_for_timeout(300)
            await pg.screenshot(path=O+n+".jpg", type="jpeg", quality=82, clip=clip)
        await pg.goto(U+"?test&fresh#/shelf"); await pg.wait_for_timeout(3500)
        await pg.goto(U+"?test#/shelf"); await pg.wait_for_timeout(2500)
        # a second book in the series so the shelf isn't lonely
        await pg.click("a.plaque"); await pg.wait_for_timeout(2000)
        await pg.click("#nextbook"); await pg.wait_for_timeout(400); await pg.fill("#pv","Salt and Ash"); await pg.click("#pf .btn.primary"); await pg.wait_for_timeout(2500)
        await pg.goto(U+"?test#/series/"+ (await pg.evaluate("()=>Store.books[0].series"))); await pg.wait_for_timeout(2000); await shot("series")
        await pg.goto(U+"?test#/shelf"); await pg.wait_for_timeout(2000); await shot("shelf")
        await pg.goto(U+"?test#/book/The%20Salt%20Road"); await pg.wait_for_timeout(2500); await shot("desk")
        await pg.click("#stopen"); await pg.wait_for_timeout(500)
        await shot("stats", {"x":262,"y":52,"width":782,"height":150})
        await pg.click("#stclose"); await pg.wait_for_timeout(300)
        for k,n in [("draft","forge"),("check","check"),("cast","cast"),("time","timeline"),("build","build"),("kit","kit"),("voices","voices"),("publish","publish")]:
            await pg.evaluate(f"()=>document.querySelector('#rail [data-ft={k}]').click()"); await pg.wait_for_timeout(1800); await shot(n)
        await pg.goto(U+"?test#/settings"); await pg.wait_for_timeout(1500); await shot("settings")
        await pg.goto(U+"?test#/new"); await pg.wait_for_timeout(1200); await shot("new")
        await b.close()
asyncio.run(main())

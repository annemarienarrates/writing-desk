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
        pg = await b.new_page(viewport={"width":1300,"height":1000}); errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(U+"?test&fresh#/shelf"); await pg.wait_for_timeout(1500)
        # more books to fill a shelf
        await pg.evaluate("""async()=>{for (const t of ['Brine & Bone','The Long Dark','Ashfall','Copper Saints','Night Market']) await Store.createBook({title:t, series:'Test Series', seriesNo:'2', penName:'Pen Name One', writer:'Writer One'});}""")
        for th in ["ledger","lamp","velvet","phosphor","archive","signal"]:
            await pg.evaluate(f"async()=>{{Store.settings.theme='{th}'; Store.settings.calm=true; await Store.saveSettings();}}")
            await pg.goto(U+"?test#/shelf"); await pg.reload(); await pg.wait_for_timeout(1800)
            await pg.screenshot(path=str(OUT/f"shelf-{th}.png"))
        print("notice shown:", await pg.locator(".hint").count())
        await pg.goto(U+"?test#/book/The%20Salt%20Road"); await pg.wait_for_timeout(1500)
        await pg.click("#rail [data-ft=publish]"); await pg.wait_for_timeout(600)
        await pg.screenshot(path=str(OUT/"publish-guide.png"), full_page=True)
        print("ERR", errs); await b.close()
asyncio.run(main())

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
        pg = await b.new_page(viewport={"width":1300,"height":900}); pg.on("pageerror", lambda e: print("ERR", e))
        await pg.goto(U+"?test&fresh#/shelf"); await pg.wait_for_timeout(3000)
        print("before:", await pg.evaluate("()=>[Store.settings.writers.map(w=>w.name), Store.books.map(b=>b.writer)]"))
        await pg.goto(U+"?test#/settings"); await pg.wait_for_timeout(1500)
        await pg.fill('[data-w="0"]', "Lady"); await pg.press('[data-w="0"]', "Tab"); await pg.wait_for_timeout(1200)
        print("after:", await pg.evaluate("()=>[Store.settings.writers.map(w=>w.name), Store.books.map(b=>b.writer)]"))
        await pg.reload(); await pg.wait_for_timeout(2500)
        print("reloaded:", await pg.evaluate("()=>Store.books.map(b=>b.writer)"))
        await pg.goto(U+"?test#/book/"+await pg.evaluate("()=>encodeURIComponent(Store.books[0].folder)")); await pg.wait_for_timeout(2500)
        print(await pg.evaluate("()=>[...document.querySelectorAll('#statbar .st')].map(x=>x.innerText.replace(/\\n/g,' | ')).join('  //  ')"))
        # one-writer library with an orphaned book heals on load
        await pg.evaluate("async()=>{Store.settings.writers=[{name:'Solo',pens:[]}]; await Store.saveSettings(); }")
        await pg.reload(); await pg.wait_for_timeout(2500)
        print("healed:", await pg.evaluate("()=>Store.books.map(b=>b.writer)"))
        await b.close()
asyncio.run(main())

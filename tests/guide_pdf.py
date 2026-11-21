from pathlib import Path
import os, shutil
HERE = Path(__file__).resolve().parent; REPO = HERE.parent; FIX = HERE/"fixtures"; OUT = HERE/"out"; OUT.mkdir(exist_ok=True)
BROWSER = {"executable_path": os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")} if (os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")) else {}
import asyncio, sys
from playwright.async_api import async_playwright
B="http://localhost:8800/writing-desk/guide/src/"
O=str(REPO/"guide")+"/"
JOBS=[("guide.html","The Writing Desk Guide.pdf"),("guide.html?pc","The Writing Desk Guide (PC).pdf"),("quick.html","The Writing Desk Quick Start.pdf"),("quick.html?pc","The Writing Desk Quick Start (PC).pdf")]
only=sys.argv[1] if len(sys.argv)>1 else ""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**BROWSER, args=["--no-sandbox"])
        pg = await b.new_page()
        pg.on("pageerror", lambda e: print("ERR", e)); pg.on("console", lambda m: print("LOG", m.text) if m.type=="error" else None)
        for src,name in JOBS:
            if only and only not in src: continue
            await pg.goto(B+src); await pg.wait_for_selector("body[data-ready]")
            await pg.evaluate("async()=>{await document.fonts.ready; await Promise.all([...document.images].map(i=>i.complete?0:new Promise(r=>i.onload=i.onerror=r)))}")
            await pg.wait_for_timeout(400)
            await pg.pdf(path=O+name, prefer_css_page_size=True, print_background=True)
            print(name, await pg.evaluate("()=>document.querySelectorAll('.page').length"))
        await b.close()
asyncio.run(main())

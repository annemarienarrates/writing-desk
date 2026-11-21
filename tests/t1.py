from pathlib import Path
import os, shutil
HERE = Path(__file__).resolve().parent; REPO = HERE.parent; FIX = HERE/"fixtures"; OUT = HERE/"out"; OUT.mkdir(exist_ok=True)
BROWSER = {"executable_path": os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")} if (os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")) else {}
import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**BROWSER, args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width":1400,"height":900})
        errs=[]
        pg.on("console", lambda m: errs.append(m.type+": "+m.text) if m.type in ("error","warning") else None)
        pg.on("pageerror", lambda e: errs.append("PAGEERROR "+str(e)))
        await pg.goto("http://localhost:8800/writing-desk/?test&fresh#/shelf")
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path=str(OUT/"shelf.png"))
        await pg.click(".spine >> nth=0")
        await pg.wait_for_timeout(1200)
        await pg.screenshot(path=str(OUT/"desk.png"))
        # type
        await pg.click("#ed")
        await pg.keyboard.press("End")
        await pg.keyboard.type(" Added line.")
        await pg.wait_for_timeout(2000)
        chip = await pg.inner_text("#savechip")
        print("chip:", chip)
        # read file from OPFS
        txt = await pg.evaluate("""async()=>{const r=await navigator.storage.getDirectory(); const b=Store.books.find(x=>x.title==='The Salt Road'); const c=b.chapters[0], s=c.scenes[0]; const f=await (await (await (await (await r.getDirectoryHandle('Books')).getDirectoryHandle(b.folder)).getDirectoryHandle('Manuscript')).getDirectoryHandle(c.folder)).getFileHandle(s.file); return await (await f.getFile()).text();}""")
        print("FILE:", repr(txt))
        print("\n".join(errs))
        await b.close()
asyncio.run(main())

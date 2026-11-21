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
        pg = await b.new_page(viewport={"width":1400,"height":900})
        errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(U+"?test&fresh#/shelf"); await pg.wait_for_timeout(1500)
        await pg.click(".spine >> nth=0"); await pg.wait_for_timeout(800)
        await pg.click(".bsc[data-sc] >> nth=1"); await pg.wait_for_timeout(800)
        await pg.click("#ed"); await pg.keyboard.press("Control+End")
        await pg.keyboard.press("Enter"); await pg.keyboard.type("New para with ")
        await pg.keyboard.press("Control+i"); await pg.keyboard.type("slanted"); await pg.keyboard.press("Control+i")
        await pg.keyboard.type(" and ")
        await pg.keyboard.press("Control+b"); await pg.keyboard.type("heavy"); await pg.keyboard.press("Control+b")
        await pg.keyboard.type(" words * star.")
        print(await pg.evaluate("()=>[document.activeElement.id, document.querySelector('#ed').innerHTML]"))
        await pg.wait_for_timeout(2000)
        t = await pg.evaluate("async()=>{const b=Store.books.find(x=>x.title==='The Salt Road'); const c=b.chapters[0]; return (await Store.readScene(b,c,c.scenes[1])).text}")
        print(repr(t))
        # paste multi-paragraph
        await pg.evaluate("""()=>{const dt=new DataTransfer(); dt.setData('text/plain','Pasted one.\\n\\nPasted two.'); document.querySelector('#ed').dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}))}""")
        await pg.wait_for_timeout(2000)
        t = await pg.evaluate("async()=>{const b=Store.books.find(x=>x.title==='The Salt Road'); const c=b.chapters[0]; return (await Store.readScene(b,c,c.scenes[1])).text}")
        print(repr(t)); print(errs)
        await b.close()
asyncio.run(main())

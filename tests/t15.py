from pathlib import Path
import os, shutil
HERE = Path(__file__).resolve().parent; REPO = HERE.parent; FIX = HERE/"fixtures"; OUT = HERE/"out"; OUT.mkdir(exist_ok=True)
BROWSER = {"executable_path": os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")} if (os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")) else {}
import asyncio, json
from playwright.async_api import async_playwright
U="http://localhost:8800/writing-desk/"
MD = """Here's the kit.

## Title
The Salt Road

## Subtitle
A Dark Fantasy Road Adventure (Test Series Book 1)

## Long blurb (description)
**She mapped every road but one.**

Mara Voss is a cartographer with a lying map and a guide who lies better.

**Tropes: found family · slow burn · cursed roads**

## Keywords (7 lines, one per line)
1. dark fantasy road trip novel
2. cursed desert fantasy adventure
3. cartographer heroine fantasy
4. found family fantasy series with a grumpy sunshine guide and salt magic
- slow burn fantasy romance
- desert witch magic
- gritty fantasy adventure books

## Categories (3 lines)
- Fantasy > Dark Fantasy
- Fantasy > Action & Adventure
- Fantasy > Epic

## BISAC codes
- FIC009000
- FIC009040

## Tagline
The map lied. The guide lied better.

## One-line hooks
- A road that eats travellers.
- A guide with a price.

## Something Else Entirely
ignored
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**BROWSER, args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width":1450,"height":1000}, accept_downloads=True); await ctx.grant_permissions(["clipboard-read","clipboard-write"])
        pg = await ctx.new_page(); errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
        await pg.goto(U+"?test&fresh#/book/The%20Salt%20Road"); await pg.wait_for_timeout(1800)
        await pg.click("#moreb"); await pg.click(".moremenu [data-ft=kit]"); await pg.wait_for_timeout(800)
        await pg.click("#kprompt"); await pg.wait_for_timeout(300)
        print("prompt:", (await pg.evaluate("navigator.clipboard.readText()"))[:300].replace("\n"," / "))
        await pg.click("#kpaste"); await pg.wait_for_timeout(300); await pg.fill("#kmd", MD); await pg.click("#kgo"); await pg.wait_for_timeout(1000)
        print("kit:", json.dumps(await pg.evaluate("()=>Store.books.find(x=>x.title==='The Salt Road').kit"))[:900])
        print("counters:", await pg.evaluate("()=>[...document.querySelectorAll('.cnt.over')].map(e=>e.dataset.cnt+':'+e.textContent)"))
        await pg.click("[data-copy=keywords][data-ci='0']"); await pg.wait_for_timeout(200)
        print("copied:", await pg.evaluate("navigator.clipboard.readText()"))
        await pg.click("#ksave"); await pg.wait_for_timeout(800)
        await pg.fill("#arcname","Reviewer Rae"); await pg.click("#arcadd .btn"); await pg.wait_for_timeout(800)
        async with pg.expect_download() as d: await pg.click("[data-arcmake='0']")
        dl=await d.value; await dl.save_as(str(OUT/"arc.epub")); await pg.wait_for_timeout(800)
        await pg.screenshot(path=str(OUT/"kit.png"))
        print("exports:", await pg.evaluate("async()=>{const b=Store.books.find(x=>x.title==='The Salt Road'); const d=await (await Store.bookDir(b)).getDirectoryHandle('Exports'); const o=[]; for await (const [n] of d.entries()) o.push(n); return [o, b.arcs]}"))
        print("ERR", errs); await b.close()
asyncio.run(main())

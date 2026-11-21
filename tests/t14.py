from pathlib import Path
import os, shutil
HERE = Path(__file__).resolve().parent; REPO = HERE.parent; FIX = HERE/"fixtures"; OUT = HERE/"out"; OUT.mkdir(exist_ok=True)
BROWSER = {"executable_path": os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")} if (os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")) else {}
import asyncio, json
from playwright.async_api import async_playwright
U="http://localhost:8800/writing-desk/"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**BROWSER, args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width":1450,"height":1000}, accept_downloads=True)
        pg = await ctx.new_page(); errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
        await pg.goto(U+"?test&fresh#/shelf"); await pg.wait_for_timeout(1500)
        await pg.evaluate("""async()=>{const bk=Store.books.find(x=>x.title==='The Salt Road');
          Store.settings.penProfiles={'Pen Name One':{bio:'Pen Name One writes dark, dated, sweary fiction from a porch in Montana.\\n\\nShe has opinions about gas-station coffee.',website:'https://example.com',newsletter:'https://example.com/join',offerTitle:'Salt Before Dawn',offer:'Get the prequel novella free when you join the newsletter.',links:'Facebook group | https://facebook.com/groups/example'}}; await Store.saveSettings();
          await Store.writeScene(bk,bk.chapters[0],bk.chapters[0].scenes[0],"The bus left Mara at the edge of the flats at noon, which was the *wrong* time to arrive anywhere.\\n\\nShe had **one** bag & a map that was lying <again>.\\n\\n* * *\\n\\n“Fine,” she said.\\n",true);
          await Store.writeScene(bk,bk.chapters[0],bk.chapters[0].scenes[1],"Teo was waiting by the pump.\\n",true);
          await Store.renameChapter(bk,bk.chapters[0],'Chapter 1: Salt');
          const cv=document.createElement('canvas'); cv.width=600; cv.height=900; const g=cv.getContext('2d'); g.fillStyle='#3a2a1a'; g.fillRect(0,0,600,900); const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg')); await Store.setCover(bk,blob);
          await Store.createBook({title:'Brine and Bone',series:'Test Series',seriesNo:'2',penName:'Pen Name One',writer:'Writer One'});}""")
        await pg.goto(U+"?test#/book/The%20Salt%20Road"); await pg.reload(); await pg.wait_for_timeout(1800)
        await pg.click("#moreb"); await pg.click(".moremenu [data-ft=build]"); await pg.wait_for_timeout(1500)
        await pg.fill("[data-mtext=content]","18+. Language. One open-door scene in Chapter 2.")
        await pg.fill("[data-cr=cover]","Test Designer"); await pg.wait_for_timeout(1200)
        await pg.locator("#prevframe").screenshot(path=str(OUT/"build-steel.png"))
        print("content on:", await pg.is_checked("[data-mon=content]"))
        async with pg.expect_download() as d1: await pg.click("[data-make=epub]")
        dl=await d1.value; await dl.save_as(str(OUT/"steel.epub"))
        await pg.click("[data-look=filigree]"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=str(OUT/"build-filigree.png"))
        async with pg.expect_download() as d2: await pg.click("[data-make=epub]")
        dl=await d2.value; await dl.save_as(str(OUT/"filigree.epub"))
        async with pg.expect_download() as d3: await pg.click("[data-make=docx]")
        dl=await d3.value; await dl.save_as(str(OUT/"d2d.docx"))
        await pg.select_option("#prevsel","alsoby"); await pg.wait_for_timeout(600)
        await pg.locator("#prevframe").screenshot(path=str(OUT/"build-alsoby.png"))
        await pg.select_option("#prevsel","title"); await pg.wait_for_timeout(500); await pg.locator("#prevframe").screenshot(path=str(OUT/"build-title.png"))
        print("exports:", await pg.evaluate("async()=>{const b=Store.books.find(x=>x.title==='The Salt Road'); const d=await (await Store.bookDir(b)).getDirectoryHandle('Exports'); const o=[]; for await (const [n] of d.entries()) o.push(n); return o}"))
        print("ERR", errs); await b.close()
asyncio.run(main())

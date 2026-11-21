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
        pg = await b.new_page(viewport={"width":1300,"height":950}); errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(U+"?test&fresh#/shelf"); await pg.wait_for_timeout(1500)
        # a wide cover (not 2:3) to prove nothing is cropped
        await pg.evaluate("""async()=>{const cv=document.createElement('canvas'); cv.width=400; cv.height=500; const g=cv.getContext('2d'); g.fillStyle='#234'; g.fillRect(0,0,400,500); g.strokeStyle='#fc0'; g.lineWidth=12; g.strokeRect(6,6,388,488); g.fillStyle='#fff'; g.font='40px serif'; g.fillText('EDGE TO EDGE',40,250);
          const blob=await new Promise(r=>cv.toBlob(r,'image/jpeg')); const bk=Store.books.find(x=>x.title==='The Salt Road'); await Store.setCover(bk, blob);
          await Store.createBook({title:'A Rather Long Book Title That Wraps', series:'Test Series', seriesNo:'2', penName:'Pen Name One', writer:'Writer One'});}""")
        await pg.goto(U+"?test#/shelf"); await pg.reload(); await pg.wait_for_timeout(1800)
        await pg.screenshot(path=str(OUT/"shelf-covers.png"))
        print(await pg.evaluate("""()=>{const i=document.querySelector('.spine[data-f="The Salt Road"] .cov img'); const c=i.parentElement; const s=c.closest('.spine'); return {box:c.getBoundingClientRect().bottom, img:i.getBoundingClientRect().bottom, h:getComputedStyle(c).height, ih:i.getBoundingClientRect().height, spineTop:s.getBoundingClientRect().top, boxTop:c.getBoundingClientRect().top}}"""))
        print("ERR", errs); await b.close()
asyncio.run(main())

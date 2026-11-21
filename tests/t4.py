from pathlib import Path
import os, shutil
HERE = Path(__file__).resolve().parent; REPO = HERE.parent; FIX = HERE/"fixtures"; OUT = HERE/"out"; OUT.mkdir(exist_ok=True)
BROWSER = {"executable_path": os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")} if (os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")) else {}
import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**BROWSER, args=["--no-sandbox"])
        pg = await b.new_page(); errs=[]; pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("http://localhost:8800/writing-desk/?test&fresh#/shelf"); await pg.wait_for_timeout(1500)
        r = await pg.evaluate("""async()=>{const b=Store.books.find(x=>x.title==='The Salt Road'); const c=b.chapters[0], s=c.scenes[0];
          const seal=await Store.seal(b,'Beta',[c.id]); await Store.writeScene(b,c,s,'Changed after seal.\\n',true);
          const seals=await Store.listSeals(b); const r=await Store.draftFromSeal(b,seals[0]);
          const now=(await Store.readScene(b,c,s)).text; const snaps=await Store.listSnapshots(b,s); const v=await Store.verifySeal(b,seals[0]);
          return {r, now, snaps:snaps.map(x=>x.why), ok:v.ok, scope:seals[0].scope, n:seals[0].files.length}}""")
        print(r, errs); await b.close()
asyncio.run(main())

from pathlib import Path
import os, shutil
HERE = Path(__file__).resolve().parent; REPO = HERE.parent; FIX = HERE/"fixtures"; OUT = HERE/"out"; OUT.mkdir(exist_ok=True)
BROWSER = {"executable_path": os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")} if (os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")) else {}
import asyncio, json, base64
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**BROWSER, args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width":1400,"height":1000}); errs=[]
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
        await pg.goto("http://localhost:8800/lamp-room/?test"); await pg.wait_for_timeout(2000)
        hl = base64.b64encode(open(str(OUT/"hl.docx"),"rb").read()).decode()
        r = await pg.evaluate("""async(b64)=>{const buf=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)).buffer; const raw=await window.readDocx(buf,{}); return raw.slice(0,14).map(x=>[x.heading?'H':'', (x.runs||[]).map(r=>r[1]+':'+r[0].slice(0,20)).join(' | ')||x.text.slice(0,30)])}""", hl)
        for x in r: print("docx:", x)
        for i in range(3):
            sc = base64.b64encode(open(str(OUT/f"script{i}.docx"),"rb").read()).decode()
            c = await pg.evaluate("""async(b64)=>{const buf=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)).buffer; const s=LRCues.parse(await window.readDocx(buf,{}),'x.docx'); return [s.char, s.lines.map(l=>[l.ch,l.whoName,l.tone,l.text.slice(0,25),l.prev&&l.prev.who])]}""", sc)
            print("script:", json.dumps(c, ensure_ascii=False))
        lj = open(str(OUT/"lampbook.json")).read()
        await pg.evaluate("""async(t)=>{const r=await navigator.storage.getDirectory(); const d=await (await r.getDirectoryHandle('Books',{create:true})).getDirectoryHandle('The Salt Road',{create:true}); for (const s of ['manuscript','audio','exports']) await d.getDirectoryHandle(s,{create:true}); const w=await (await d.getFileHandle('book.json',{create:true})).createWritable(); await w.write(t); await w.close();}""", lj)
        await pg.reload(); await pg.wait_for_timeout(2500)
        bid = json.loads(lj)["id"]
        await pg.goto("http://localhost:8800/lamp-room/?test#/book/"+bid); await pg.wait_for_timeout(2500)
        await pg.screenshot(path=str(OUT/"lamp-audio.png"), full_page=True)
        print("parts table:", await pg.evaluate("()=>{const b=Store.books.find(x=>x.id==='%s'); return [Prep.partsInBook(b), LRCues.has(b)]}" % bid))
        ch = await pg.evaluate("()=>Store.books.find(x=>x.id==='%s').chapters[0].id" % bid)
        await pg.goto(f"http://localhost:8800/lamp-room/?test#/booth/{bid}/{ch}"); await pg.wait_for_timeout(3000)
        await pg.screenshot(path=str(OUT/"lamp-booth.png"))
        print("ERR", errs[:8]); await b.close()
asyncio.run(main())

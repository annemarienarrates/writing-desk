from pathlib import Path
import os, shutil
HERE = Path(__file__).resolve().parent; REPO = HERE.parent; FIX = HERE/"fixtures"; OUT = HERE/"out"; OUT.mkdir(exist_ok=True)
BROWSER = {"executable_path": os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")} if (os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")) else {}
import asyncio
from playwright.async_api import async_playwright
U="http://localhost:8800/writing-desk/"
# pasting keeps italics and bold: from Word/Google Docs (HTML) and from Markdown text (*am*); fixing old literal stars
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**BROWSER, args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width":1300,"height":900}); pg.on("pageerror", lambda e: print("ERR", e))
        def check(name, ok): print(("ok   " if ok else "FAIL ") + name)
        await pg.goto(U+"?test&fresh#/shelf"); await pg.wait_for_timeout(3000)
        await pg.goto(U+"?test#/book/The%20Salt%20Road"); await pg.wait_for_timeout(2500)
        paste = """(d)=>{ const ed=document.querySelector('#ed'); ed.focus(); const r=document.createRange(); r.selectNodeContents(ed); r.collapse(false); const s=getSelection(); s.removeAllRanges(); s.addRange(r);
            const dt=new DataTransfer(); if(d.html) dt.setData('text/html', d.html); dt.setData('text/plain', d.text||'');
            ed.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true})); }"""
        md = "async()=>{ await Desk.saveNow(); return Editor.htmlToMd(document.querySelector('#ed')); }"
        await pg.evaluate(paste, {"text": "I *am* here."}); await pg.wait_for_timeout(300)
        check("one line of Markdown: *am* becomes italic", "*am*" in await pg.evaluate(md) and "\\*" not in await pg.evaluate(md))
        await pg.evaluate(paste, {"text": "First *one*.\n\nThen **bold** and *two*."}); await pg.wait_for_timeout(300)
        m = await pg.evaluate(md); check("paragraphs of Markdown keep italics and bold", "**bold**" in m and "*two*" in m)
        gdocs = '<meta charset="utf-8"><b style="font-weight:normal;" id="docs-internal-guid-1"><p dir="ltr"><span style="font-weight:400;">She was </span><span style="font-weight:400;font-style:italic;">not</span><span style="font-weight:400;"> sorry.</span></p></b>'
        await pg.evaluate(paste, {"html": gdocs, "text": "She was not sorry."}); await pg.wait_for_timeout(300)
        m = await pg.evaluate(md); check("Google Docs: italics kept, nothing bold", "*not*" in m and "**" not in m.split("She was")[1])
        word = '<html><body><p class=MsoNormal>He <i>knew</i>. He <b>ran</b>.<o:p></o:p></p></body></html>'
        await pg.evaluate(paste, {"html": word, "text": "He knew. He ran."}); await pg.wait_for_timeout(300)
        m = await pg.evaluate(md); check("Word: italics and bold kept", "*knew*" in m and "**ran**" in m)
        # old scene with literal stars
        await pg.evaluate("async()=>{ const b=Desk.E.book, ch=b.chapters[1], sc=ch.scenes[0]; await Store.writeScene(b, ch, sc, 'She \\\\*meant\\\\* it.\\n', true, true); }")
        await pg.click(".panel .tabs [data-t=book]"); await pg.wait_for_timeout(500)
        await pg.click("#fixstars"); await pg.wait_for_timeout(600)
        await pg.click(".wd-dlg .btn.primary"); await pg.wait_for_timeout(1200)
        t = await pg.evaluate("async()=>{ const b=Desk.E.book, ch=b.chapters[1], sc=ch.scenes[0]; return (await Store.readScene(b, ch, sc)).text }")
        check("Turn *stars* into italics fixes old scenes", t.strip() == "She *meant* it.")
        await b.close()
asyncio.run(main())

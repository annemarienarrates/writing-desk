from pathlib import Path
import os, shutil
HERE = Path(__file__).resolve().parent; REPO = HERE.parent; FIX = HERE/"fixtures"; OUT = HERE/"out"; OUT.mkdir(exist_ok=True)
BROWSER = {"executable_path": os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")} if (os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")) else {}
import asyncio, json
from playwright.async_api import async_playwright
U="http://localhost:8800/writing-desk/"
JS_FILE = """async([ci,si])=>{const r=await navigator.storage.getDirectory(); const b=Store.books.find(x=>x.title==='The Salt Road'); const c=b.chapters[ci], s=c.scenes[si]; return [b.folder,c.folder,s.file];}"""
async def opfs(pg, parts, text=None):
    return await pg.evaluate("""async([parts,text])=>{let d=await navigator.storage.getDirectory(); for(const p of parts.slice(0,-1)) d=await d.getDirectoryHandle(p); const fh=await d.getFileHandle(parts[parts.length-1],{create:text!=null}); if(text!=null){const w=await fh.createWritable(); await w.write(text); await w.close(); return 'w';} return await (await fh.getFile()).text();}""", [parts,text])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**BROWSER, args=["--no-sandbox"])
        ctx = await b.new_context(viewport={"width":1400,"height":900}, accept_downloads=True)
        pg = await ctx.new_page()
        errs=[]
        pg.on("console", lambda m: errs.append(m.type+": "+m.text) if m.type in ("error",) else None)
        pg.on("pageerror", lambda e: errs.append("PAGEERROR "+str(e)))
        await pg.goto(U+"?test&fresh#/shelf"); await pg.wait_for_timeout(1500)
        await pg.click(".spine >> nth=0"); await pg.wait_for_timeout(1000)
        bf, cf, sf = await pg.evaluate(JS_FILE, [0,0])
        path=["Books",bf,"Manuscript",cf,sf]
        # 1. outside edit, nothing unsaved -> page reloads
        await pg.wait_for_timeout(1200)
        await opfs(pg, path, "Claude rewrote this.\n\nSecond para by Claude.\n")
        await pg.wait_for_timeout(3500)
        print("1 page after outside edit:", (await pg.inner_text("#ed"))[:60].replace("\n","|"))
        # 2. outside edit while dirty -> conflict modal
        await pg.click("#ed"); await pg.keyboard.press("Control+End"); await pg.keyboard.type(" MINE")
        await opfs(pg, path, "Claude again.\n")
        await pg.wait_for_timeout(2500)
        vis = await pg.is_visible("#modal:not(.hidden)")
        print("2 conflict modal:", vis, (await pg.inner_text("#modal h2")) if vis else "")
        if vis:
            await pg.click("#cmpb"); await pg.wait_for_timeout(300)
            await pg.screenshot(path=str(OUT/"conflict.png"))
            await pg.click("[data-close=mine]"); await pg.wait_for_timeout(1500)
        print("   file now:", repr(await opfs(pg,path)))
        # 3. history
        await pg.click("#hist"); await pg.wait_for_timeout(800)
        n = await pg.locator(".hist-list button").count(); print("3 history entries:", n, await pg.locator(".hist-list button").all_inner_texts())
        await pg.screenshot(path=str(OUT/"history.png"))
        await pg.click(".wd-dlg [data-close]"); await pg.wait_for_timeout(300)
        # 4. seal whole book, verify, tamper, verify
        await pg.click("#seals"); await pg.click("#sealnew"); await pg.fill("#sn","Draft 1 beta"); await pg.click("#sf .btn.primary"); await pg.wait_for_timeout(1500)
        await pg.click("#seals"); await pg.wait_for_timeout(600)
        await pg.click("[data-ver='0']"); await pg.wait_for_timeout(600)
        print("4 verify:", await pg.inner_text("#v0"))
        seals = await pg.evaluate("async()=>{const b=Store.books.find(x=>x.title==='The Salt Road'); return await Store.listSeals(b)}")
        s=seals[0]; f=s["files"][0]["path"].split("/")
        await opfs(pg, ["Books",bf,"Sealed",s["folder"],f[0],f[1]], "tampered")
        await pg.click("[data-ver='0']"); await pg.wait_for_timeout(600)
        print("   after tamper:", await pg.inner_text("#v0"))
        await pg.screenshot(path=str(OUT/"seals.png"))
        await pg.click(".wd-dlg [data-close]"); await pg.wait_for_timeout(300)
        # 5. rename scene via title input; move scene to chapter 2 by drag
        await pg.fill("#sctitle","Arrival at Noon"); await pg.press("#sctitle","Enter"); await pg.wait_for_timeout(1200)
        print("5 renamed file:", (await pg.evaluate(JS_FILE,[0,0]))[2])
        await pg.drag_and_drop(".bsc[data-sc] >> nth=1", "[data-end] >> nth=1"); await pg.wait_for_timeout(1200)
        print("   chapters:", await pg.evaluate("()=>Store.books.find(x=>x.title==='The Salt Road').chapters.map(c=>c.title+': '+c.scenes.map(s=>s.title+'('+s.file+')').join(', '))"))
        moved = await pg.evaluate("async()=>{const b=Store.books.find(x=>x.title==='The Salt Road'); const c=b.chapters[1]; const s=c.scenes[c.scenes.length-1]; return (await Store.readScene(b,c,s)).text}")
        print("   moved text:", repr(moved))
        contents = await opfs(pg, ["Books",bf,"CONTENTS.md"]); print("   CONTENTS:\n"+contents)
        # 6. reference tab
        await pg.click(".tabs [data-t=ref]"); await pg.wait_for_timeout(500); await pg.click("[data-ref]"); await pg.wait_for_timeout(500)
        await pg.screenshot(path=str(OUT/"ref.png"))
        # 7. import
        await pg.goto(U+"?test#/new"); await pg.wait_for_timeout(1200)
        await pg.set_input_files("#msf",str(FIX/"manuscript.docx")); await pg.wait_for_timeout(1000)
        print("7 found:", await pg.locator(".found label").all_inner_texts())
        await pg.select_option("#impf [name=penName]", "Pen Name Three")
        await pg.set_input_files("#reff",str(FIX/"codex.docx"))
        await pg.screenshot(path=str(OUT/"import.png"))
        await pg.click("#impf .btn.primary"); await pg.wait_for_timeout(2500)
        info = await pg.evaluate("async()=>{const b=Store.books.find(x=>x.title==='manuscript'); const out=[]; for(const c of b.chapters) for(const s of c.scenes) out.push([c.title,s.title,(await Store.readScene(b,c,s)).text]); return {writer:b.writer, pen:b.penName, out, refs:(await Store.listReference(b)).map(r=>r.name), codex: await Store.readReference(b,'codex.md')}}")
        print(json.dumps(info, indent=1))
        await pg.screenshot(path=str(OUT/"imported.png"))
        # 8. theme phosphor
        await pg.goto(U+"?test#/settings"); await pg.wait_for_timeout(1000)
        await pg.select_option("#th","sanguine"); await pg.wait_for_timeout(300)
        await pg.goto(U+"?test#/shelf"); await pg.wait_for_timeout(2500)
        await pg.screenshot(path=str(OUT/"sanguine.png"))
        await pg.click(".spine >> nth=0"); await pg.wait_for_timeout(1500)
        await pg.screenshot(path=str(OUT/"sanguine-desk.png"))
        # 9. backup zip
        z = await pg.evaluate("async()=>{const b=await Store.backupZip(); const zz=await JSZip.loadAsync(b); return Object.keys(zz.files).length}")
        print("9 zip entries:", z)
        print("ERRORS:\n"+"\n".join(errs))
        await b.close()
asyncio.run(main())

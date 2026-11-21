from pathlib import Path
import os, shutil
HERE = Path(__file__).resolve().parent; REPO = HERE.parent; FIX = HERE/"fixtures"; OUT = HERE/"out"; OUT.mkdir(exist_ok=True)
BROWSER = {"executable_path": os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")} if (os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium")) else {}
import asyncio
from playwright.async_api import async_playwright
# Lamp Room side of the link: a stage ticked or a pace changed by the Desk (an outside write) survives the Lamp Room's next save
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**BROWSER, args=["--no-sandbox"])
        pg = await b.new_page(viewport={"width":1300,"height":900})
        pg.on("pageerror", lambda e: print("ERR", e))
        def check(name, ok): print(("ok   " if ok else "FAIL ") + name)
        await pg.goto("http://localhost:8800/lamp-room/?test"); await pg.wait_for_timeout(3000)
        await pg.evaluate("""async()=>{ const stages=['a-outline','a-draft','a-revise'].map((id,i)=>({id,type:id.slice(2),done:false,after:i?[['a-outline','a-draft'][i-1]]:[]}));
            await Store.llPut('titles','t-xtest',{kind:'author',status:'active',name:'Outside Test',writer:'anne',stages}); LL.syncS(); }""")
        await pg.wait_for_timeout(1200)
        # the Desk writes the file directly: outline done, and a new pace in config
        await pg.evaluate("""async()=>{ const d=await (await Store.root.getDirectoryHandle('Ledger')).getDirectoryHandle('titles');
            const f=await (await d.getFileHandle('t-xtest.json')).getFile(); const t=JSON.parse(await f.text());
            t.stages[0].done=true; t.stages[0].doneDate='2026-11-20';
            const w=await (await d.getFileHandle('t-xtest.json')).createWritable(); await w.write(JSON.stringify(t)); await w.close();
            const L=await Store.root.getDirectoryHandle('Ledger'); let c={}; try{c=JSON.parse(await (await (await L.getFileHandle('config.json')).getFile()).text())}catch(e){}
            c.people=c.people||{}; c.people.anne=Object.assign({},c.people.anne,{writeWph:1234});
            const w2=await (await L.getFileHandle('config.json',{create:true})).createWritable(); await w2.write(JSON.stringify(c)); await w2.close(); }""")
        await pg.wait_for_timeout(1100)
        # before the Lamp Room's 20-second check runs, tick another stage and save a setting there
        await pg.evaluate("async()=>{ LL.syncS(); await LL.setStageDone('t-xtest','a-revise',false); await LL.saveCfg({ testFlag: 1 }); }")
        await pg.wait_for_timeout(800)
        t = await pg.evaluate("async()=>JSON.parse(await (await (await (await (await Store.root.getDirectoryHandle('Ledger')).getDirectoryHandle('titles')).getFileHandle('t-xtest.json')).getFile()).text())")
        check("the Desk's stage tick survived a Lamp Room save", t["stages"][0]["done"] is True)
        c = await pg.evaluate("async()=>JSON.parse(await (await (await (await Store.root.getDirectoryHandle('Ledger')).getFileHandle('config.json')).getFile()).text())")
        check("the Desk's pace survived a Lamp Room settings save", c.get("people",{}).get("anne",{}).get("writeWph") == 1234 and c.get("testFlag") == 1)
        await b.close()
asyncio.run(main())

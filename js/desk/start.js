/* The Writing Desk — First run, the practice library, and bringing books to and from the Lamp Room. */
"use strict";
  // ---------- first run ----------
  async function boot() {
    let st;
    try { st = await Store.init(); } catch (e) { st = "error"; console.error(e); }
    if (st === "ready") return ready();
    if (location.hash.startsWith("#/help")) { viewHelp(); addEventListener("hashchange", () => location.hash.startsWith("#/help") || location.reload(), { once: true }); return; }
    const box = (body) => main.innerHTML = `<div class="gate card"><h1>The Writing Desk</h1>${body}<p class="small muted"><a href="#/help">New here? Read the guide first.</a></p></div>`;
    if (st === "unsupported") return box(`<p>The Writing Desk works in <b>Google Chrome</b> on a Mac or PC: it's the browser that lets a web page work directly in a folder you choose. Open this page in Chrome.</p>`);
    if (st === "needs-permission") {
      box(`<p>Welcome back. Chrome needs your OK to open your library folder, <b>${esc(Store.folderName())}</b>, again.</p><div class="row"><button class="btn primary" id="reopen">Open my library</button><button class="btn quiet" id="pick">Choose a different folder</button></div>`);
      $("#reopen").onclick = guard(async () => { await Store.reopen(); ready(); });
      $("#pick").onclick = guard(async () => { await Store.pickFolder(); ready(); });
      return;
    }
    box(`<p>Your books live as plain files in a folder on this computer, never in the app. Pick or make a folder for your library: <b>Documents › Writing Desk Library</b> is a good home. Keep it outside Google Drive.</p>
      <ol class="small muted"><li>Click the button, go to Documents, and click <b>New Folder</b>.</li><li>Name it <i>Writing Desk Library</i>, select it, and click <b>Open</b>, then <b>Edit files</b>.</li></ol>
      <button class="btn primary" id="pick">Choose library folder</button>${st === "error" ? '<p class="bad small">The last folder couldn\'t be opened. Choose it again.</p>' : ""}`);
    $("#pick").onclick = guard(async () => { await Store.pickFolder(); ready(); });
  }
  async function ready() {
    applyLook(); chip("folderchip", "📁 " + Store.folderName());
    if (Store.testMode && !Store.books.length && !/[?&]empty\b/.test(location.search)) await seedTestBook();
    await Lamp.init();
    go();
  }
  async function seedTestBook() {
    Store.settings.writers = [{ name: "Writer One", pens: ["Pen Name One", "Pen Name Two"] }, { name: "Writer Two", pens: ["Pen Name Three"] }]; await Store.saveSettings();
    await Store.createBook({ title: "The Salt Road", series: "Test Series", seriesNo: "1", penName: "Pen Name One", writer: "Writer One" }, [
      { title: "Chapter 1", beats: "Mara arrives at the salt flats.\nThe guide lies about the road.", scenes: [{ title: "Arrival", text: "The bus left Mara at the edge of the flats at noon, which was the wrong time to arrive anywhere.\n\nShe had *one* bag and a map that was **definitely** lying.\n" }, { title: "The Guide", text: "Teo was waiting by the pump, eating sunflower seeds like it was a job.\n\n[xx — scene]\n" }] },
      { title: "Chapter 2", scenes: [{ title: "Night Camp", text: "Nobody slept.\n" }] }]);
    const b = Store.books[0];
    await Store.addReference(b, "bible.md", "# The Salt Road bible\n\n## Cast\n\n- **Mara Voss**, 29, cartographer. Grey eyes.\n- **Teo Ruiz**, 31, guide.\n\n| Name | Eyes |\n|---|---|\n| Mara | grey |\n| Teo | brown |\n");
    const b2 = await Store.createBook({ title: "Glass Harbor", series: "", penName: "Pen Name Two", writer: "Writer One" });
    void b2;
  }

  // ---------- the Lamp Room link: writing projects ----------
  function lampOffer() {
    if (Lamp.state === "ready") return `<label class="check lampbox"><input type="checkbox" name="toLamp" checked> Also add it to the writer's projects in the Lamp Room</label>`;
    return `<p class="small muted lampbox">${Lamp.state === "needs-permission" ? `To add it to your Lamp Room projects too, <a href="#" data-lampconnect>connect the Lamp Room library</a> first.` : `Connect the Lamp Room library in <a href="#/settings">Settings</a> to add new books to your projects there too.`}</p>`;
  }
  function wireLampConnect(root, after) {
    $$("[data-lampconnect]", root).forEach(a => a.onclick = guard(async e => { e.preventDefault(); await Lamp.connect(); toast("Lamp Room library connected."); after ? after() : go(); }));
  }
  async function sendToLamp(book, stage) {
    if (Object.keys(Forge.state(book).done).length) stage = (Forge.STAGES.find(x => x.lamp && !Forge.isDone(book, x.key)) || { lamp: "market" }).lamp;
    const t = await Lamp.createTitle(book, stage);
    book.lampTitle = t.id; await Store.saveBook(book);
    if (book.cover) { try { const f = await (await (await Store.bookDir(book)).getFileHandle(book.cover)).getFile(); await Lamp.setCover(t.id, f); } catch (e) { console.warn(e); } }
    return t;
  }
  // a Lamp Room writing project → a Desk book with its details and cover (the manuscript gets imported here later)
  async function bringFromLamp(t) {
    const v = Lamp.deskInfo(t);
    if (v.penName && !Store.pens().some(p => p.pen === v.penName)) { const w = (Store.settings.writers || []).find(w => w.name === v.writer) || (Store.settings.writers || [])[0]; if (w) { w.pens = (w.pens || []).filter(Boolean).concat([v.penName]); await Store.saveSettings(); } }
    await modal(`<h2>Open “${esc(t.name)}” in the Writing Desk</h2>
      <p class="small">Its details and cover come over from the Lamp Room, and the two stay linked. It starts as an empty book; import the manuscript into it when you're ready.</p>
      <form id="bf">${bookFields(v)}
      <div class="row end"><button type="button" class="btn quiet" data-close>Cancel</button><button class="btn primary">Put it on the Desk</button></div></form>`,
      { wide: true, mount: (d, close) => { const f = $("#bf", d); wirePen(f);
        f.onsubmit = guard(async e => { e.preventDefault(); const info = formInfo(f); if (!info.title) return;
          const b = await Store.createBook(info); b.lampTitle = t.id; await Store.saveBook(b);
          const cov = await Lamp.coverBlob(t.id); if (cov) await Store.setCover(b, cov);
          if (info.title !== t.name || info.series !== (t.series || "") || info.penName !== (t.penName || "") || String(info.seriesNo) !== String(t.seriesNo == null ? "" : t.seriesNo)) await Lamp.updateTitle(t.id, b);
          close(); toast("“" + b.title + "” is on the Desk, linked to the Lamp Room."); location.hash = "#/book/" + encodeURIComponent(b.folder); }); } });
  }
  // the ✒ icon on a Lamp Room writing project lands here
  async function viewTitle() {
    const id = route.a;
    const linked = Store.books.find(b => b.lampTitle === id);
    if (linked) { location.replace("#/book/" + encodeURIComponent(linked.folder)); return; }
    if (Lamp.state === "needs-permission") { main.innerHTML = `<div class="gate card"><h2>One click first</h2><p>Chrome needs your OK to open the Lamp Room library from the Writing Desk. It only asks once.</p><button class="btn primary" id="lc">Connect the Lamp Room library</button></div>`; $("#lc").onclick = guard(async () => { await Lamp.connect(); viewTitle(); }); return; }
    if (Lamp.state !== "ready") { main.innerHTML = `<div class="gate card"><h2>Connect the Lamp Room</h2><p>Choose the Lamp Room's library folder so the Desk can see your writing projects.</p><button class="btn primary" id="lc">Choose the Lamp Room library…</button></div>`; $("#lc").onclick = guard(async () => { await Lamp.connect(true); viewTitle(); }); return; }
    await Lamp.load();
    const t = Lamp.byId(id);
    if (!t) { main.innerHTML = `<div class="card">That writing project isn't in the Lamp Room library this Desk is connected to. <a href="#/shelf">Back to the shelf</a></div>`; return; }
    location.replace("#/shelf"); await bringFromLamp(t);
  }

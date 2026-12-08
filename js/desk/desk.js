/* The Writing Desk — The book screen: binder, page, side panel, stats bar and sprints. */
"use strict";
  // ---------- the desk ----------
  let panelTab = localStorage.getItem("wd-panel-tab") || "beats";
  async function viewBook() {
    const book = Store.byFolder(route.a);
    if (!book) { main.innerHTML = `<div class="card">That book isn't in this library. <a href="#/shelf">Back to the shelf</a></div>`; return; }
    E.book = book;
    const showPanel = localStorage.getItem("wd-panel") !== "off", mode = localStorage.getItem("wd-mode") || Store.settings.mode || "page";
    main.innerHTML = `<div class="desk ${showPanel ? "" : "nopanel"}">
      <aside class="binder"><div class="bk-title"><a href="#/shelf" title="Back to the shelf">‹</a><span>${esc(book.title)}</span></div><div id="binder"></div>
        <button class="btn small quiet addch" id="addch">+ Chapter</button></aside>
      <section class="paper">
        <div class="deskhead"><div class="statbar ${statsOpen() ? "" : "fold"}" id="statbar"></div>
        <div class="rail" id="rail"></div>
        <div class="deskbar"><span id="where" class="muted small"></span><span class="spacer"></span>
          <button class="btn small quiet" id="dict" title="Dictate into the page (Chrome speech-to-text)">🎙 Dictate</button>
          <button class="btn small quiet" id="find" title="Find and replace across the book (${MOD}F)">🔎 Find</button>
          <button class="btn small quiet" id="hist" title="Earlier versions of this scene">History</button>
          <button class="btn small quiet" id="seals" title="Sealed versions: copies nothing can change">🔒 Seals</button>
          <button class="btn small quiet" id="mode" title="Switch between the book page and a plain writing box">${mode === "page" ? "Plain" : "Book page"}</button>
          <button class="btn small quiet" id="focus" title="Just the page (${MOD}⇧↩ · Esc to leave)">⛶ Focus</button>
          <button class="btn small quiet" id="tgp">${showPanel ? "Hide panel" : "Panel"}</button></div></div>
        <div id="ms-page" class="wd-${mode}"><input id="sctitle" class="sctitle" aria-label="Scene title"><div id="ed" class="ed" contenteditable="true" spellcheck="true"></div></div>
        <div class="counts small muted" id="counts"></div>
        <div id="forgeview" class="forgeview hidden"></div></section>
      <aside class="panel"><div class="tabs">${[["beats", "Beats"], ["who", "In scene"], ["ref", "Reference"], ["book", "Book"]].map(([k, l]) => `<button data-t="${k}" class="${panelTab === k ? "on" : ""}">${l}</button>`).join("")}</div><div id="ptab"></div></aside></div>`;
    renderBinder();
    if (book.lampTitle && Lamp.state === "ready") { const t = await Lamp.readTitle(book.lampTitle).catch(() => null); if (t && Forge.fromLamp(book, t)) await Store.saveBook(book); }
    forgeTab = null; renderRail(); renderStats();
    $("#dict").onclick = () => Dictation.toggle(); if (!Dictation.supported) $("#dict").remove();
    const ed = $("#ed");
    document.execCommand("defaultParagraphSeparator", false, "p");
    ed.addEventListener("input", onType);
    ed.addEventListener("paste", Editor.onPaste);
    ed.addEventListener("keydown", e => { if ((e.metaKey || e.ctrlKey) && e.key === "s") { e.preventDefault(); saveNow(); } });
    $("#sctitle").onchange = guard(async e => { if (!E.sc) return; await saveNow(); await Store.renameScene(E.book, E.ch, E.sc, e.target.value); renderBinder(); refreshCounts(); });
    $("#sctitle").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); ed.focus(); } };
    $("#addch").onclick = guard(async () => { const t = await promptBox("New chapter", "Chapter " + (book.chapters.length + 1), "Add"); if (!t) return; const ch = await Store.addChapter(book, t); const sc = await Store.addScene(book, ch, "Scene 1"); renderBinder(); openScene(sc.id); });
    $("#tgp").onclick = () => { localStorage.setItem("wd-panel", showPanel ? "off" : "on"); viewBook(); };
    $("#mode").onclick = () => { localStorage.setItem("wd-mode", mode === "page" ? "plain" : "page"); saveNow().then(viewBook); };
    $("#hist").onclick = guard(showHistory);
    $("#seals").onclick = guard(showSeals);
    $("#focus").onclick = () => setFocus(true);
    $("#find").onclick = guard(() => showFind());
    $$(".tabs button").forEach(b => b.onclick = () => { panelTab = b.dataset.t; localStorage.setItem("wd-panel-tab", panelTab); $$(".tabs button").forEach(x => x.classList.toggle("on", x === b)); renderPanel(); });
    const want = route.b || (book.lastOpen && Store.find(book, book.lastOpen) && book.lastOpen) || (book.chapters[0] && book.chapters[0].scenes[0] && book.chapters[0].scenes[0].id);
    if (want) await openScene(want, true); else renderPanel();
  }

  async function openScene(id, initial) {
    const book = E.book, hit = Store.find(book, id); if (!hit) return;
    if (E.sc && E.sc.id !== id) await saveNow();
    const r = await Store.readScene(book, hit.ch, hit.sc);
    Object.assign(E, { ch: hit.ch, sc: hit.sc, base: r.text, dirty: false, lastSnap: Date.now() });
    await Store.snapshot(book, hit.sc, r.text, "opened");
    $("#ed").innerHTML = Editor.mdToHtml(r.text);
    $("#sctitle").value = hit.sc.title;
    if (book.lastOpen !== id) { book.lastOpen = id; Store.saveBook(book); }
    try { localStorage.setItem("wd-last" + (Store.testMode ? "-test" : ""), JSON.stringify({ folder: book.folder, id })); } catch (e) { }
    history.replaceState(null, "", "#/book/" + encodeURIComponent(book.folder) + "/" + id);
    setSaved("saved"); renderBinder(); refreshCounts(); renderPanel();
    if (!initial) $("#ed").focus();
  }
  function refreshCounts() {
    const { book, ch, sc } = E; if (!book || !sc) return;
    const live = editorEl() ? Store.words(Editor.htmlToMd(editorEl())) : sc.words;
    const delta = live - (sc.words || 0);
    $("#counts").textContent = `Scene ${num(live)} · Chapter ${num(Store.chapterWords(ch) + delta)} · Book ${num(Store.bookWords(book) + delta)} words`;
    if (!forgeTab) $("#where").textContent = ch.title + " › " + sc.title;
  }
  setInterval(() => { if (E.sc && E.dirty) refreshCounts(); }, 1500);

  // the binder: chapters and scenes, drag to reorder, small tools on hover
  const STATUSES = ["", "draft", "revised", "final"], STATUS_TIP = { "": "No status yet", draft: "Draft", revised: "Revised", final: "Final" };
  async function showTrash() {
    const book = E.book, items = await Store.listTrash(book);
    await modal(`<h2>🗑 Trash</h2><p class="small muted">Scenes you deleted from “${esc(book.title)}”. Restore puts one back at the end of its chapter (the chapter comes back too, if it's gone).</p>
      ${items.length ? `<div class="trashlist">${items.map((t, i) => `<div class="trow"><div><b>${esc(t.scene)}</b><div class="small muted">${esc(t.chapter)}${t.when ? " · deleted " + esc(t.when) : ""}</div></div><span class="spacer"></span><button class="btn small quiet" data-tread="${i}">Read</button><button class="btn small" data-tres="${i}">Restore</button></div>`).join("")}</div>` : `<p class="muted">Nothing in the Trash.</p>`}
      <div id="tview"></div><div class="row end"><button class="btn quiet" data-close>Close</button></div>`, { wide: true, mount: (d, close) => {
        $$("[data-tread]", d).forEach(b => b.onclick = guard(async () => { const t = items[+b.dataset.tread]; $("#tview", d).innerHTML = `<h3>${esc(t.scene)}</h3><div class="refdoc">${renderMd(await Store.readTrash(book, t.name))}</div>`; }));
        $$("[data-tres]", d).forEach(b => b.onclick = guard(async () => { await saveNow(); const r = await Store.restoreTrash(book, items[+b.dataset.tres]); close(); renderBinder(); refreshCounts(); if (r) { toast(`“${r.sc.title}” is back in ${r.ch.title}.`); openScene(r.sc.id); } }));
      } });
  }
  function renderBinder() {
    const book = E.book, el = $("#binder"); if (!book || !el) return;
    const closed = JSON.parse(localStorage.getItem("wd-closed") || "[]");
    el.innerHTML = book.chapters.map((c, ci) => `<div class="bch ${closed.includes(c.id) ? "closed" : ""}" data-ch="${c.id}">
      <div class="bch-h" draggable="true" data-chh="${c.id}"><button class="tw" data-tw="${c.id}">▾</button><span class="t" title="${esc(c.title)}">${esc(c.title)}</span><span class="wc">${num(Store.chapterWords(c))}</span>
        <span class="tools"><button title="Add a scene" data-adds="${c.id}">+</button><button title="Rename chapter" data-rnc="${c.id}">✎</button><button title="Move chapter to Trash" data-trc="${c.id}">🗑</button></span></div>
      <div class="bsc-list">${c.scenes.map(s => `<div class="bsc ${E.sc && E.sc.id === s.id ? "on" : ""}" draggable="true" data-sc="${s.id}">
        <button class="sdot ${s.status || "none"}" data-st="${s.id}" title="${STATUS_TIP[s.status || ""]} (click to change)"></button><span class="t" title="${esc(s.title)}">${esc(s.title)}</span>${s.love ? '<span class="lv" title="A love scene still to write">♥</span>' : ""}<span class="wc">${num(s.words)}</span>
        <span class="tools"><button title="Rename scene" data-rns="${s.id}">✎</button><button title="Move scene to Trash" data-trs="${s.id}">🗑</button></span></div>`).join("")}
        <div class="bsc drop-end" data-end="${c.id}"></div></div></div>`).join("") || `<p class="muted small">No chapters yet.</p>`;
    el.insertAdjacentHTML("beforeend", `<div class="binder-foot"><span class="legend"><i class="sdot draft"></i>Draft <i class="sdot revised"></i>Revised <i class="sdot final"></i>Final</span><button class="linkish small" id="trashb" title="Deleted scenes, kept until you put them back">🗑 Trash</button></div>`);
    $("#trashb", el).onclick = guard(showTrash);
    $$("[data-st]", el).forEach(b => b.onclick = guard(async e => { e.stopPropagation(); const h = Store.find(book, b.dataset.st); if (!h) return; const i = STATUSES.indexOf(h.sc.status || ""); h.sc.status = STATUSES[(i + 1) % STATUSES.length]; await Store.saveBook(book); renderBinder(); if (panelTab === "beats") renderPanel(); }));
    const chOf = id => book.chapters.find(c => c.id === id);
    $$("[data-sc]", el).forEach(n => n.onclick = e => { if (e.target.closest(".tools") || e.target.closest(".sdot")) return; if (forgeTab) { forgeTab = null; renderRail(); showForge(); } guard(openScene)(n.dataset.sc); });
    $$("[data-tw]", el).forEach(b => b.onclick = () => { const id = b.dataset.tw, i = closed.indexOf(id); i < 0 ? closed.push(id) : closed.splice(i, 1); localStorage.setItem("wd-closed", JSON.stringify(closed)); renderBinder(); });
    $$("[data-adds]", el).forEach(b => b.onclick = guard(async () => { const c = chOf(b.dataset.adds); const t = await promptBox("New scene", "Scene " + (c.scenes.length + 1), "Add"); if (!t) return; const s = await Store.addScene(book, c, t); renderBinder(); openScene(s.id); }));
    $$("[data-rnc]", el).forEach(b => b.onclick = guard(async () => { const c = chOf(b.dataset.rnc); const t = await promptBox("Rename chapter", c.title); if (!t) return; await saveNow(); await Store.renameChapter(book, c, t); renderBinder(); refreshCounts(); }));
    $$("[data-rns]", el).forEach(b => b.onclick = guard(async () => { const h = Store.find(book, b.dataset.rns); const t = await promptBox("Rename scene", h.sc.title); if (!t) return; await saveNow(); await Store.renameScene(book, h.ch, h.sc, t); if (E.sc === h.sc) $("#sctitle").value = h.sc.title; renderBinder(); refreshCounts(); }));
    $$("[data-trs]", el).forEach(b => b.onclick = guard(async () => {
      const h = Store.find(book, b.dataset.trs);
      if (!(await confirmBox(`Move “${esc(h.sc.title)}” to the book's Trash folder? Its text is kept there.`, "Move to Trash"))) return;
      if (E.sc === h.sc) { await saveNow(); E.sc = null; }
      await Store.trashScene(book, h.ch, h.sc);
      if (!h.ch.scenes.length) await Store.addScene(book, h.ch, "Scene 1");
      const next = h.ch.scenes[0]; renderBinder(); if (!E.sc) openScene(next.id);
    }));
    $$("[data-trc]", el).forEach(b => b.onclick = guard(async () => {
      const c = chOf(b.dataset.trc);
      if (!(await confirmBox(`Move the chapter “${esc(c.title)}” and its ${c.scenes.length} scene(s) to the book's Trash folder?`, "Move to Trash"))) return;
      if (E.ch === c) { await saveNow(); E.sc = null; }
      await Store.trashChapter(book, c);
      if (!book.chapters.length) { const nc = await Store.addChapter(book, "Chapter 1"); await Store.addScene(book, nc, "Scene 1"); }
      renderBinder(); if (!E.sc) openScene(book.chapters[0].scenes[0].id);
    }));
    // drag and drop
    let drag = null;
    $$("[draggable]", el).forEach(n => {
      n.ondragstart = e => { drag = n.dataset.sc ? { sc: n.dataset.sc } : { ch: n.dataset.chh }; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", "wd"); n.classList.add("dragging"); };
      n.ondragend = () => { n.classList.remove("dragging"); $$(".over", el).forEach(x => x.classList.remove("over")); };
    });
    $$(".bsc, .bch-h", el).forEach(n => {
      n.ondragover = e => { if (!drag) return; if (drag.ch && !n.dataset.chh) return; e.preventDefault(); n.classList.add("over"); };
      n.ondragleave = () => n.classList.remove("over");
      n.ondrop = guard(async e => {
        e.preventDefault(); n.classList.remove("over"); const d = drag; drag = null; if (!d) return;
        await saveNow();
        if (d.ch) { await Store.moveChapter(book, d.ch, book.chapters.findIndex(c => c.id === n.dataset.chh)); }
        else if (n.dataset.sc) { const t = Store.find(book, n.dataset.sc); if (t.sc.id === d.sc) return; await Store.moveScene(book, d.sc, t.ch, t.ch.scenes.indexOf(t.sc)); }
        else { const c = chOf(n.dataset.end || n.dataset.chh); await Store.moveScene(book, d.sc, c, c.scenes.length); }
        if (E.sc) { const h = Store.find(book, E.sc.id); E.ch = h.ch; }
        renderBinder(); refreshCounts();
      });
    });
  }

  // side panel: this chapter's beats, the reference shelf, the book's details
  let refOpen = null;
  async function renderPanel() {
    const box = $("#ptab"), book = E.book; if (!box || !book) return;
    if (panelTab === "beats") {
      const ch = E.ch;
      const sc = E.sc;
      box.innerHTML = ch ? `<h3>${esc(ch.title)}: outline &amp; beats</h3><textarea id="beats" placeholder="Paste or type this chapter's beats here.">${esc(ch.beats || "")}</textarea>
        ${sc ? `<h3>This scene: ${esc(sc.title)}</h3><div class="row sstatus">${STATUSES.map(k => `<button class="chipbtn ${(sc.status || "") === k ? "on" : ""}" data-sst="${k}"><i class="sdot ${k || "none"}"></i>${k ? STATUS_TIP[k] : "No status"}</button>`).join("")}</div>
          <textarea id="sbeats" class="short" placeholder="This scene's beats: what has to happen, and how it ends.">${esc(sc.beats || "")}</textarea>` : ""}
        <h3>Love scenes to write</h3>${Store.openLove(book).map(x => `<button class="lovelink" data-go="${x.sc.id}">♥ ${esc(x.ch.title)} › ${esc(x.sc.title)}</button>`).join("") || '<p class="small muted">None open. A scene with a <code>[xx — scene]</code> marker shows up here until the marker is gone.</p>'}` : "";
      let t = 0; const ta = $("#beats");
      ta && (ta.oninput = () => { clearTimeout(t); t = setTimeout(guard(async () => { ch.beats = ta.value; await Store.saveBook(book); }), 800); });
      let t2 = 0; const sta = $("#sbeats");
      sta && (sta.oninput = () => { clearTimeout(t2); const s2 = sc; t2 = setTimeout(guard(async () => { s2.beats = sta.value; await Store.saveBook(book); }), 800); });
      $$("[data-sst]", box).forEach(b => b.onclick = guard(async () => { sc.status = b.dataset.sst; await Store.saveBook(book); renderBinder(); renderPanel(); }));
      $$("[data-go]", box).forEach(b => b.onclick = () => openScene(b.dataset.go));
    } else if (panelTab === "who") {
      const cast = book.cast || [];
      if (!cast.length) { box.innerHTML = `<p class="small muted">No one's on the list yet. Open <b>👥 Cast</b> above the page: it suggests names from the bible and the manuscript, and one click keeps them.</p>`; return; }
      const here = E.sc ? Cast.count(cast, [{ id: "s", md: Editor.htmlToMd(editorEl()) }]).s || {} : {};
      const chs = E.ch ? await scenesOf(book, [E.ch]) : [], inCh = {}; for (const r of Object.values(Cast.count(cast, chs))) for (const [k, n] of Object.entries(r)) inCh[k] = (inCh[k] || 0) + n;
      const row = (k, n) => `<div class="castrow"><span>${esc(k)}</span><span class="muted small">${n}</span></div>`;
      const list = (o, kind) => cast.filter(c => c.kind === kind && o[c.name]).map(c => row(c.name, o[c.name])).join("");
      box.innerHTML = `<h3>In this scene</h3>${list(here, "person") || '<p class="small muted">No one on the list.</p>'}${list(here, "place") ? "<h3>Places</h3>" + list(here, "place") : ""}
        <h3>In ${esc(E.ch ? E.ch.title : "this chapter")}</h3>${list(inCh, "person") || '<p class="small muted">No one on the list.</p>'}${list(inCh, "place") ? "<h3>Places</h3>" + list(inCh, "place") : ""}`;
    } else if (panelTab === "ref") {
      const files = await Store.listReference(book);
      if (refOpen && files.some(f => f.name === refOpen)) {
        const text = await Store.readReference(book, refOpen);
        box.innerHTML = `<div class="row"><button class="btn small quiet" id="refback">‹ All files</button><span class="spacer"></span><span class="badge">read-only</span></div><h3>${esc(refOpen)}</h3><div class="refdoc">${renderMd(text)}</div>`;
        $("#refback").onclick = () => { refOpen = null; renderPanel(); };
        return;
      }
      box.innerHTML = `<p class="small muted">Read-only copies of the bible, tropes, outlines and codex. The working versions live in your Claude Project; drop in a fresh copy whenever they change. The old copy is kept in <i>Reference › Previous</i>.</p>
        ${files.map(f => `<button class="reffile" data-ref="${esc(f.name)}"><b>${esc(f.name.replace(/\.md$/, ""))}</b><span class="muted small">${new Date(f.modified).toLocaleDateString()}</span></button>`).join("") || '<p class="muted small">Nothing here yet.</p>'}
        <label class="btn small file-btn">Add or replace copies…<input type="file" id="addref" multiple accept=".md,.txt,.docx" hidden></label>`;
      $$("[data-ref]", box).forEach(b => b.onclick = () => { refOpen = b.dataset.ref; renderPanel(); });
      $("#addref").onchange = guard(async e => { for (const f of e.target.files) await Store.addReference(book, f.name.replace(/\.\w+$/, "") + ".md", await readAnyText(f), /\.docx$/i.test(f.name) ? f : null); toast("Reference shelf updated."); renderPanel(); });
    } else {
      box.innerHTML = `<form id="bookf">${bookFields(book, true)}<button class="btn small primary">Save details</button></form>
        <h3>Cover</h3><div class="row"><label class="btn small file-btn">${book.cover ? "Replace cover…" : "Add a cover…"}<input type="file" id="covf" accept="image/*" hidden></label></div>
        <h3>Manuscript</h3><a class="btn small" href="#/import/${encodeURIComponent(book.folder)}">Import a manuscript into this book…</a>
        <p class="small muted" style="margin-top:8px">Text pasted before the Desk understood *asterisk italics* shows the stars instead of italics. <button class="btn small quiet" id="fixstars">Turn *stars* into italics…</button></p>
        <h3>Lamp Room</h3>${book.lampTitle ? `<p class="small">Linked to its writing project in the Lamp Room. Title, series, pen name and cover changes here go there too. <a href="${Lamp.url()}" target="lamp-room">Open the Lamp Room ↗</a></p>` : Lamp.state === "ready" ? `<button class="btn small" id="tolamp">Add to the writer's projects in the Lamp Room</button>` : `<p class="small muted">Connect the Lamp Room library in <a href="#/settings">Settings</a> to link this book.</p>`}
        <h3>Files</h3><p class="small muted">This book's folder in your library: <code>Books/${esc(book.folder)}</code>. Each scene is a plain <code>.md</code> file; <code>CONTENTS.md</code> lists them in order.</p>`;
      const f = $("#bookf"); wirePen(f);
      $("#fixstars").onclick = guard(async () => {
        await saveNow(); const scs = await scenesOf(book); const todo = scs.filter(x => Editor.unescapeStars(x.md) !== x.md);
        if (!todo.length) { toast("No stray asterisks found. Italics are all italics."); return; }
        if (!(await confirmBox(`Turn the starred words in ${todo.length} scene${todo.length === 1 ? "" : "s"} into italics (and **double stars** into bold)? Each scene's current text goes into its History first.`, "Turn them into italics"))) return;
        for (const x of todo) { const h = Store.find(book, x.id); if (!h) continue; const next = Editor.unescapeStars(x.md); await Store.snapshot(book, h.sc, x.md, "before fixing stars"); await Store.writeScene(book, h.ch, h.sc, next, true, true);
          if (E.sc && E.sc.id === x.id) { E.base = next; E.dirty = false; $("#ed") && ($("#ed").innerHTML = Editor.mdToHtml(next)); } }
        toast(`Done: ${todo.length} scene${todo.length === 1 ? "" : "s"} fixed.`);
      });
      f.onsubmit = guard(async e => { e.preventDefault(); const info = formInfo(f); if (!info.title) return; await Store.updateBook(book, info); $(".bk-title span").textContent = book.title;
        if (book.lampTitle && Lamp.state === "ready") await Lamp.updateTitle(book.lampTitle, book).catch(err => toast("Saved here, but the Lamp Room couldn't be updated: " + err.message));
        renderStats(); toast("Saved."); });
      $("#tolamp") && ($("#tolamp").onclick = guard(async () => { await sendToLamp(book, Store.bookWords(book) ? "draft" : "outline"); toast("Added to your Lamp Room projects."); renderPanel(); }));
      $("#covf").onchange = guard(async e => { const file = e.target.files[0]; if (!file) return; await Store.setCover(book, file);
        if (book.lampTitle && Lamp.state === "ready") await Lamp.setCover(book.lampTitle, file).catch(err => console.warn(err));
        toast("Cover on" + (book.lampTitle && Lamp.state === "ready" ? ", here and in the Lamp Room." : ".")); });
    }
  }

  // ---------- stats above the stages, writing pace, monthly goal, sprints ----------
  const ym = () => Store.today().slice(0, 7);
  const daysBetween = (a, b) => Math.max(0, Math.round((new Date(b) - new Date(a)) / 864e5));
  async function paceOf(name) {
    const key = Lamp.state === "ready" ? Lamp.keyOf(name) : null;
    if (key) return { wph: await Lamp.pace(key), from: "lamp", key };
    const w = (Store.settings.writers || []).find(x => x.name === name);
    return { wph: (w && +w.pace) || 1000, from: w && w.pace ? "desk" : "default", key: null };
  }
  function bookSpeed() {
    const done = Store.books.map(b => Forge.span(b)).filter(x => x.all && x.start && x.finish);
    if (!done.length) return null;
    return { days: done.reduce((a, x) => a + daysBetween(x.start, x.finish), 0) / done.length, n: done.length };
  }
  const months = d => d / 30.44;
  async function renderStats() {
    const book = E.book, el = $("#statbar"); if (!book || !el) return;
    const total = Store.bookWords(book), target = +book.targetWords || 0, span = Forge.span(book);
    const days = span.start ? daysBetween(span.start, span.finish || Store.today()) : 0;
    const avgMonth = days >= 1 ? total / Math.max(1, months(days)) : 0;
    const w = writerOf(book), goal = w && +w.monthGoal || 0;
    const mine = Store.books.filter(b => b.writer === book.writer).reduce((a, b) => a + Store.monthWords(b, ym()), 0);
    const speed = bookSpeed(), pace = await paceOf(book.writer);
    const left = target > total ? target - total : 0;
    if (!statsOpen()) {
      el.innerHTML = `<button class="st-fold" id="stopen" title="Show all the stats">▸</button>
        <span class="sf"><b id="stwords">${num(total)}</b> words${target ? ` <i class="bar"><i style="width:${Math.min(100, 100 * total / target)}%"></i></i> ${Math.round(100 * total / target)}% of ${num(target)}` : ""}</span>
        <span class="sf">This month <b>${num(Store.monthWords(book, ym()))}</b></span>
        <span class="sf" title="Everything ${esc(book.writer || "you")} wrote this month, across all books">All books <b>${num(mine)}</b>${goal ? ` of ${num(goal)}` : ""}</span>
        <span class="sf">${num(pace.wph)} words/hr${left ? ` · ${Math.ceil(left / pace.wph)} h left` : ""}</span>
        <span class="st sprint"><button class="btn small ${SP.on ? "primary" : ""}" id="sprintb">${SP.on ? "⏱ " + sprintClock() : "⏱ Sprint"}</button>${SP.on ? `<em>${num(sprintWords())} words</em>` : ""}</span>`;
      el.classList.add("fold");
      $("#stopen").onclick = () => { localStorage.setItem("wd-stats", "open"); el.classList.remove("fold"); renderStats(); };
      $("#sprintb").onclick = guard(sprintMenu);
      return;
    }
    el.classList.remove("fold");
    el.innerHTML = `<button class="st-fold" id="stclose" title="Fold the stats to one line">▾</button>
      <div class="st"><span>Words</span><b id="stwords">${num(total)}</b>${target ? `<i class="bar"><i style="width:${Math.min(100, 100 * total / target)}%"></i></i><em>of ${num(target)}</em>` : `<em><a href="#" data-booktab>set a target</a></em>`}</div>
      <div class="st"><span>This month</span><b>${num(Store.monthWords(book, ym()))}</b><em>this book</em></div>
      <div class="st"><span title="Everything ${esc(book.writer || "you")} wrote this month, across all books, against the monthly goal">All books, month</span><b>${num(mine)}</b>${goal ? `<i class="bar"><i style="width:${Math.min(100, 100 * mine / goal)}%"></i></i><em>of ${num(goal)}, all books</em>` : `<em><a href="#/settings">set a goal</a></em>`}</div>
      <div class="st"><span>Per month</span><b>${days >= 1 ? num(Math.round(avgMonth)) : "—"}</b><em>${span.start ? (span.finish ? "start to finish" : "since " + esc(new Date(span.start + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" }))) : ""}</em></div>
      <div class="st"><span>Book speed</span><b>${speed ? months(speed.days).toFixed(1) + " mo" : "—"}</b><em title="${speed ? `Average start-to-finish time of ${speed.n} finished book${speed.n === 1 ? "" : "s"}` : "Shows once a book is finished"}">${speed ? `avg of ${speed.n}` : "none finished yet"}${span.start && !span.finish ? ` · this: ${months(days).toFixed(1)} mo` : ""}</em></div>
      <div class="st" title="${pace.from === "lamp" ? "Writing pace from the Lamp Room's settings" : "Writing pace from Settings"}"><span>Pace</span><b>${num(pace.wph)}</b><em>words/hr${left ? ` · ${Math.ceil(left / pace.wph)} h left` : ""}</em></div>
      <div class="st sprint"><button class="btn small ${SP.on ? "primary" : ""}" id="sprintb">${SP.on ? "⏱ " + sprintClock() : "⏱ Sprint"}</button>${SP.on ? `<em>${num(sprintWords())} words so far</em>` : ""}</div>`;
    $("[data-booktab]", el) && ($("[data-booktab]", el).onclick = e => { e.preventDefault(); panelTab = "book"; localStorage.setItem("wd-panel-tab", "book"); localStorage.setItem("wd-panel", "on"); viewBook(); });
    $("#sprintb").onclick = guard(sprintMenu);
    $("#stclose").onclick = () => { localStorage.setItem("wd-stats", "fold"); renderStats(); };
  }
  const statsOpen = () => localStorage.getItem("wd-stats") === "open";
  // focus: just the page, full screen; Esc (or leaving full screen) comes back
  function setFocus(on) {
    document.body.classList.toggle("wd-focus", on);
    if (on && document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => { });
    if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => { });
    if (on) { forgeTab && (forgeTab = null, renderRail(), showForge()); const ed = editorEl(); ed && ed.focus(); }
  }
  addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && document.body.classList.contains("wd-focus")) setFocus(false); });
  addEventListener("keydown", e => {
    if (!$("#ed")) return;
    if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === "Enter") { e.preventDefault(); setFocus(!document.body.classList.contains("wd-focus")); }
    else if (e.key === "Escape" && document.body.classList.contains("wd-focus") && !closeModal) setFocus(false);
    else if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "f" && E.book && !closeModal) { e.preventDefault(); guard(() => showFind())(); }
  });
  addEventListener("hashchange", () => document.body.classList.remove("wd-focus"));
  const SP = { on: false, end: 0, min: 0, start: 0, timer: 0, book: null };
  function liveWords() { const b = E.book; if (!b) return 0; const ed = editorEl(); const extra = E.sc && ed ? Store.words(Editor.htmlToMd(ed)) - (E.sc.words || 0) : 0; return Store.bookWords(b) + extra; }
  const sprintWords = () => Math.max(0, liveWords() - SP.start);
  const sprintClock = () => { const ms = Math.max(0, SP.end - Date.now()), m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60; return `${m}:${String(s).padStart(2, "0")}`; };
  async function sprintMenu() {
    if (SP.on) { if (await confirmBox("End the sprint now?", "End it")) endSprint(); return; }
    const m = await modal(`<h2>Writing sprint</h2><p class="small">Write until the timer runs out. The Desk counts the words you add to this book.</p>
      <div class="row">${[10, 15, 25, 45, 60].map(n => `<button class="btn ${n === 25 ? "primary" : ""}" data-close="${n}">${n} min</button>`).join("")}</div>`);
    if (!m) return;
    Object.assign(SP, { on: true, min: +m, end: Date.now() + m * 60000, start: liveWords(), book: E.book });
    clearInterval(SP.timer); SP.timer = setInterval(() => { if (Date.now() >= SP.end) endSprint(); else if (E.book === SP.book) { const b = $("#sprintb"); if (b) { b.textContent = "⏱ " + sprintClock(); const em = b.nextElementSibling; if (em) em.textContent = num(sprintWords()) + " words so far"; } } }, 1000);
    renderStats(); toast(`Go. ${m} minutes.`); editorEl() && editorEl().focus();
  }
  async function endSprint() {
    clearInterval(SP.timer); if (!SP.on) return;
    const book = SP.book, minutes = Math.max(1, Math.round((SP.min * 60000 - Math.max(0, SP.end - Date.now())) / 60000)), words = E.book === book ? sprintWords() : 0;
    SP.on = false; await saveNow();
    const wph = Math.round(words / (minutes / 60));
    book.sprints = (book.sprints || []).concat([{ at: new Date().toISOString(), minutes, words }]).slice(-200); await Store.saveBook(book);
    const pace = await paceOf(book.writer), linked = book.lampTitle && Lamp.state === "ready";
    const stage = (Forge.STAGES.find(x => x.lamp && !Forge.isDone(book, x.key)) || { lamp: "draft" }).lamp;
    renderStats();
    await modal(`<h2>Sprint done</h2><div class="tiles"><div class="tile"><span>Words</span><b>${num(words)}</b></div><div class="tile"><span>Minutes</span><b>${minutes}</b></div><div class="tile"><span>Words / hour</span><b>${num(wph)}</b><em>your pace: ${num(pace.wph)}</em></div></div>
      <div class="row end">${words > 0 ? `<button class="btn" id="setpace">Make ${num(wph)} my writing pace</button>` : ""}${linked ? `<button class="btn" id="tolog">Add it to today's Lamp Room log</button>` : ""}<button class="btn primary" data-close>Done</button></div>`,
      { mount: (d) => {
        $("#setpace", d) && ($("#setpace", d).onclick = guard(async () => { await setPaceFor(book.writer, wph); $("#setpace", d).disabled = true; toast("Writing pace updated" + (pace.key ? " in the Lamp Room too." : ".")); renderStats(); }));
        $("#tolog", d) && ($("#tolog", d).onclick = guard(async () => { const key = Lamp.keyOf(book.writer) || "anne"; await Lamp.addLog(key, book.lampTitle, stage, minutes, words); $("#tolog", d).disabled = true; toast(`Logged: ${minutes} minute${minutes === 1 ? "" : "s"} on ${book.title} in the Lamp Room.`); }));
      } });
  }
  async function setPaceFor(name, wph) {
    const key = Lamp.state === "ready" ? Lamp.keyOf(name) : null;
    if (key) await Lamp.setPace(key, wph);
    const w = (Store.settings.writers || []).find(x => x.name === name); if (w) { w.pace = Math.round(wph); await Store.saveSettings(); }
  }
  setInterval(() => { if (E.book && E.dirty && !SP.on) { const b = $("#stwords"); if (b) b.textContent = num(liveWords()); } }, 2000);

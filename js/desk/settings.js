/* The Writing Desk — Settings. */
"use strict";
  // ---------- settings ----------
  function viewSettings() {
    const S = Store.settings;
    main.innerHTML = `<div class="view-header"><h2>Settings</h2></div>
      <div class="card"><h3>Look</h3><div class="fields">
        <label>Theme<select id="th">${THEMES.map(([k, l]) => `<option value="${k}" ${S.theme === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>
        <label>Text size<input type="range" id="ts" min="15" max="26" value="${S.textSize || 19}"></label>
        <label>Editor<select id="md"><option value="page" ${S.mode !== "plain" ? "selected" : ""}>Book page</option><option value="plain" ${S.mode === "plain" ? "selected" : ""}>Plain</option></select></label></div>
        <label>Bookshelf wall<select id="wall"><option value="wood" ${(S.shelfWall || "wood") === "wood" ? "selected" : ""}>Wood shelves (in the theme's colours)</option><option value="photo" ${S.shelfWall === "photo" ? "selected" : ""}>My own picture, tinted by the theme</option><option value="plain" ${S.shelfWall === "plain" ? "selected" : ""}>Plain</option></select></label>
        <div class="row ${S.shelfWall === "photo" ? "" : "hidden"}" id="wallrow"><label class="btn small file-btn">Choose a picture…<input type="file" id="wallf" accept="image/*" hidden></label><span class="small muted">A photo of a library or a bookcase works well. It stays in your library folder.</span></div>
        <label class="check"><input type="checkbox" id="calm" ${S.calm ? "checked" : ""}> Calm: no moving backgrounds</label>
        <p class="small muted">The themes come straight from the Lamp Room, so a theme added there shows up here too.</p></div>
      <div class="card"><h3>Writers and pen names</h3><div id="wr"></div><button class="btn small" id="addw">+ Writer</button>
        <p class="small muted">Each book is filed under a writer and a pen name. The bookshelf can filter by either.</p></div>
      <div class="card"><h3>Pen names</h3><p class="small muted">What the Book Build puts on the About the Author, Links, Free book and Also By pages for each pen name.</p><div id="pens"></div></div>
      <div class="card"><h3>Genre packs</h3><p class="small muted">The master copies, in your library's <i>Genre Packs</i> folder. A book's genre (Book tab) decides which pack the style checker uses. Each pack also holds its own extra tells, budgets and ignored lines.</p>
        <div id="packs" class="packs"></div><button class="btn small quiet" id="addpack">+ Genre</button></div>
      <div class="card"><h3>Lamp Room</h3>${Lamp.state === "ready" ? `<p>Connected to <b>${esc(Lamp.name())}</b>: ${Lamp.titles.length} writing project${Lamp.titles.length === 1 ? "" : "s"}.</p>` : Lamp.state === "needs-permission" ? `<p>The Lamp Room library this browser uses, <b>${esc(Lamp.name())}</b>, needs your OK.</p>` : `<p>Not connected yet.</p>`}
        <div class="row">${Lamp.state === "ready" ? "" : `<button class="btn primary" id="lampc">${Lamp.state === "needs-permission" ? "Connect the Lamp Room library" : "Choose the Lamp Room library…"}</button>`}${Store.testMode ? "" : `<button class="btn quiet" id="lampn">Use a different folder…</button>`}</div>
        <p class="small muted">New books can go into your Lamp Room writing projects at the same time, and writing projects there can be opened here. The Desk only touches writing projects: their title, series, pen name and cover. It never changes audio projects, stages, hours or dates.</p></div>
      <div class="card"><h3>Library</h3><p>This computer's library: <b>${esc(Store.folderName())}</b></p>
        <div class="row"><button class="btn" id="bk">Back up library…</button>${Store.testMode ? "" : '<button class="btn quiet" id="chg">Use a different folder…</button>'}</div>
        <p class="small muted">The backup is one .zip of everything: books, history and seals. Time Machine backs the folder up too.</p>
        <label>Versions kept per scene in History<input type="number" id="keep" min="10" max="1000" value="${S.snapKeep || 100}"></label></div>`;
    const save = guard(async () => { await Store.saveSettings(); });
    $("#th").onchange = e => { S.theme = e.target.value; applyLook(); save(); };
    $("#ts").oninput = e => { S.textSize = +e.target.value; applyLook(); };
    $("#ts").onchange = save;
    $("#md").onchange = e => { S.mode = e.target.value; localStorage.removeItem("wd-mode"); save(); };
    $("#calm").onchange = e => { S.calm = e.target.checked; save(); };
    $("#wall").onchange = e => { S.shelfWall = e.target.value; $("#wallrow").classList.toggle("hidden", S.shelfWall !== "photo"); save(); };
    $("#wallf").onchange = guard(async e => { const f = e.target.files[0]; if (!f) return; const w = await (await Store.root.getFileHandle("shelf-wall.jpg", { create: true })).createWritable(); await w.write(f); await w.close(); wallUrl = null; toast("Picture saved. It shows on the bookshelf."); });
    $("#keep").onchange = e => { S.snapKeep = Math.max(10, +e.target.value || 100); save(); };
    const drawW = () => {
      $("#wr").innerHTML = (S.writers || []).map((w, i) => `<div class="fields wrow"><label>Writer<input data-w="${i}" data-old="${esc(w.name)}" value="${esc(w.name)}"></label>
        ${[0, 1].concat((w.pens || []).slice(2).map((_, j) => j + 2)).map(j => `<label>Pen name ${j + 1}<input data-p="${i}:${j}" value="${esc((w.pens || [])[j] || "")}"></label>`).join("")}
        <label class="short">Monthly goal<input type="number" min="0" step="1000" data-goal="${i}" value="${esc(w.monthGoal || "")}" placeholder="words"></label>
        <label class="short">Writing pace<input type="number" min="100" step="50" data-pace="${i}" value="${esc(w.pace || "")}" placeholder="words/hr"></label>
        <label class="check short" title="Lighter guidance keeps each Forge stage's checklist and prompt but drops the notes and the gates"><input type="checkbox" data-light="${i}" ${w.light ? "checked" : ""}> Lighter guidance</label>
        <button class="btn small quiet" data-morep="${i}" title="Another pen name">+ pen name</button>${S.writers.length > 1 ? `<button class="btn small quiet" data-delw="${i}" title="Remove writer">✕</button>` : ""}</div>`).join("");
      $$("[data-w]").forEach(x => { x.oninput = () => { S.writers[+x.dataset.w].name = x.value.trim() || "Writer"; save(); };
        x.onchange = guard(async () => { const to = S.writers[+x.dataset.w].name; save(); const n = await Store.renameWriter(x.dataset.old, to); x.dataset.old = to; if (n) toast(`${n} book${n > 1 ? "s" : ""} moved to ${to}`); }); });
      $$("[data-p]").forEach(x => x.oninput = x.onchange = () => { const [i, j] = x.dataset.p.split(":").map(Number); const p = S.writers[i].pens = S.writers[i].pens || []; p[j] = x.value.trim(); S.writers[i].pens = p.map(v => v || ""); save(); });
      $$("[data-light]").forEach(x => x.onchange = () => { S.writers[+x.dataset.light].light = x.checked; save(); });
      $$("[data-goal]").forEach(x => x.oninput = x.onchange = () => { S.writers[+x.dataset.goal].monthGoal = +x.value || 0; save(); });
      $$("[data-pace]").forEach(x => x.onchange = guard(async () => { const w = S.writers[+x.dataset.pace]; if (+x.value > 0) { await setPaceFor(w.name, +x.value); toast("Writing pace saved" + (Lamp.state === "ready" && Lamp.keyOf(w.name) ? ", in the Lamp Room too." : ".")); } }));
      (async () => { for (const [i, w] of S.writers.entries()) { const p = await paceOf(w.name); const inp = $(`[data-pace="${i}"]`); if (inp && p.from !== "default") inp.value = p.wph; if (inp && p.from === "lamp") inp.title = "From the Lamp Room's settings; changing it here changes it there"; } })();
      $$("[data-morep]").forEach(x => x.onclick = () => { const w = S.writers[+x.dataset.morep]; w.pens = (w.pens || []).concat(["", ""]).slice(0, Math.max(2, (w.pens || []).length) + 1); drawW(); });
      $$("[data-delw]").forEach(x => x.onclick = () => { S.writers.splice(+x.dataset.delw, 1); save(); drawW(); });
    };
    drawW();
    $("#addw").onclick = () => { S.writers.push({ name: "Writer " + (S.writers.length + 1), pens: [] }); save(); drawW(); };
    $("#bk").onclick = guard(async () => {
      toast("Packing up the library…");
      const blob = await Store.backupZip(), name = `Writing Desk Library ${Store.stamp().slice(0, 10)}.zip`;
      if (window.showSaveFilePicker) { try { const h = await showSaveFilePicker({ suggestedName: name, types: [{ description: "Zip", accept: { "application/zip": [".zip"] } }] }); const w = await h.createWritable(); await w.write(blob); await w.close(); toast("Backup saved."); } catch (e) { if (e.name !== "AbortError") throw e; } }
      else { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); }
    });
    const drawPens = () => {
      const pens = Store.pens(); S.penProfiles = S.penProfiles || {};
      $("#pens").innerHTML = pens.length ? pens.map(({ pen }) => { const p = S.penProfiles[pen] || {}; return `<details class="penbox"><summary><b>${esc(pen)}</b> <span class="muted small">${p.bio ? "bio ✓ " : ""}${p.website ? "website ✓ " : ""}${p.offer ? "free book ✓" : ""}</span></summary>
        <div class="fields"><label class="grow">Website<input data-pp="${esc(pen)}" data-k="website" value="${esc(p.website || "")}"></label><label class="grow">Newsletter sign-up link<input data-pp="${esc(pen)}" data-k="newsletter" value="${esc(p.newsletter || "")}"></label></div>
        <div class="fields"><label class="grow">Free book: title<input data-pp="${esc(pen)}" data-k="offerTitle" value="${esc(p.offerTitle || "")}"></label><label class="grow">Free book: the offer<input data-pp="${esc(pen)}" data-k="offer" value="${esc(p.offer || "")}" placeholder="Get the prequel novella free when you join the newsletter."></label></div>
        <label class="wide">About the author<textarea data-pp="${esc(pen)}" data-k="bio">${esc(p.bio || "")}</textarea></label>
        <label class="wide">Other links, one per line: <i>Label | URL</i><textarea data-pp="${esc(pen)}" data-k="links" placeholder="Facebook group | https://…">${esc(p.links || "")}</textarea></label></details>`; }).join("") : `<p class="small muted">Add pen names under Writers first.</p>`;
      $$("[data-pp]").forEach(x => x.oninput = () => { const p = S.penProfiles[x.dataset.pp] = S.penProfiles[x.dataset.pp] || {}; p[x.dataset.k] = x.value; save(); });
    };
    drawPens();
    const drawPacks = guard(async () => { const ps = await Store.listPacks(); $("#packs").innerHTML = ps.map(g => `<button class="reffile" data-pack="${esc(g)}"><b>${esc(g)}</b><span class="muted small">${Store.books.filter(b => b.genre === g).length} book(s)</span></button>`).join(""); $$("[data-pack]").forEach(b => b.onclick = guard(() => editPack(b.dataset.pack).then(drawPacks))); });
    drawPacks();
    $("#addpack").onclick = guard(async () => { const g = await promptBox("New genre", "", "Add"); if (!g) return; await Store.savePack(g, `# ${g} genre pack\n`, { tells: [], budgets: {}, ignore: [] }); drawPacks(); });
    $("#lampc") && ($("#lampc").onclick = guard(async () => { await Lamp.connect(); toast("Lamp Room library connected."); viewSettings(); }));
    $("#lampn") && ($("#lampn").onclick = guard(async () => { await Lamp.connect(true); toast("Lamp Room library connected."); viewSettings(); }));
    $("#chg") && ($("#chg").onclick = guard(async () => { await Store.pickFolder(); applyLook(); chip("folderchip", "📁 " + Store.folderName()); location.hash = "#/shelf"; }));
  }

/* The Writing Desk — The ? guide page, History, Seals, and editing genre packs. */
"use strict";
  // ---------- history: earlier versions of the open scene ----------
  // ---------- ? : the guide (same words as the PDF, from js/help.js) ----------
  function viewHelp() {
    const pc = WDHelp.isPC(), H = WDHelp.get(pc), ed = pc ? " (PC)" : "";
    const body = s => {
      let h = s.lead ? `<p class="hp-lead">${esc(s.lead)}</p>` : "";
      if (s.steps) h += `<ol class="hp-steps">${s.steps.map(t => `<li>${esc(t)}</li>`).join("")}</ol>`;
      if (s.items) h += `<dl class="hp-dl">${s.items.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`;
      if (s.keys) h += `<div class="hp-keys"><div><h3>Keys</h3>${s.keys.map(([k, d]) => `<div class="hp-k"><kbd>${esc(k)}</kbd><span>${esc(d)}</span></div>`).join("")}</div>
        <div><h3>Say it while dictating</h3>${s.spoken.map(([k, d]) => `<div class="hp-k wide"><span>“${esc(k)}”</span><span class="muted">${esc(d)}</span></div>`).join("")}</div></div>`;
      return h;
    };
    main.innerHTML = `<div class="hp wd-help"><aside class="hp-nav"><div class="section-label">Guide</div>${H.map(s => `<a href="#" data-go="hp-${s.id}">${s.icon} ${esc(s.title)}</a>`).join("")}
        <div class="hp-dl-btns"><div class="section-label">Take it with you</div>
          <a class="btn small primary" href="guide/The Writing Desk Guide${ed}.pdf" download>📄 The full guide (PDF)</a>
          <a class="btn small" href="guide/The Writing Desk Quick Start${ed}.pdf" download>✦ One-page quick start</a>
          <a class="small muted" href="guide/The Writing Desk Guide${pc ? "" : " (PC)"}.pdf" download>${pc ? "Mac" : "Windows"} edition of the guide</a></div></aside>
      <div class="hp-main"><h1>How the Writing Desk works</h1><p class="hp-lead">Start with the first section if you're new. After that, jump to whatever you're stuck on.</p>
        ${H.map(s => `<section class="hp-sec" id="hp-${s.id}"><h2>${s.icon} ${esc(s.title)}</h2>${body(s)}</section>`).join("")}</div></div>`;
    $$("[data-go]").forEach(a => a.onclick = e => { e.preventDefault(); const t = document.getElementById(a.dataset.go); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); });
  }

  async function showHistory() {
    const { book, ch, sc } = E; if (!sc) return;
    await saveNow();
    const snaps = await Store.listSnapshots(book, sc);
    if (!snaps.length) { toast("No earlier versions of this scene yet."); return; }
    await modal(`<h2>History: ${esc(sc.title)}</h2><div class="hist"><div class="hist-list">${snaps.map((s, i) => `<button data-s="${esc(s.name)}" class="${i ? "" : "on"}"><b>${esc(s.when)}</b><span class="muted small">${esc(s.why)}</span></button>`).join("")}</div>
      <div class="hist-view"><div class="refdoc" id="hv"></div><div class="row end"><button class="btn quiet" data-close>Close</button><button class="btn primary" id="restore">Restore this version</button></div></div></div>`,
      { wide: true, mount: (d, close) => {
        let cur = snaps[0].name;
        const show = async n => { cur = n; $$("[data-s]", d).forEach(b => b.classList.toggle("on", b.dataset.s === n)); $("#hv", d).innerHTML = renderMd(await Store.readSnapshot(book, sc, n)); };
        $$("[data-s]", d).forEach(b => b.onclick = () => show(b.dataset.s));
        $("#restore", d).onclick = guard(async () => {
          const t = await Store.readSnapshot(book, sc, cur);
          await Store.snapshot(book, sc, E.base, "before restore");
          await Store.writeScene(book, ch, sc, t, true, true); E.base = t; if (E.sc === sc) $("#ed").innerHTML = Editor.mdToHtml(t);
          renderBinder(); refreshCounts(); close(); toast("Restored. The version you replaced is in History too.");
        });
        show(cur);
      } });
  }

  // ---------- sealed versions ----------
  async function sealDialog() {
    const book = E.book; await saveNow();
    const name = await modal(`<h2>Seal a version</h2><p class="small">A sealed version is a copy nothing can change: not the Desk, not Claude. You can always start a new draft from it; the seal stays as it is.</p>
      <form id="sf"><label class="wide">Name<input id="sn" placeholder="Draft 2, sent to beta readers" autofocus></label>
      <div class="scope"><label class="check"><input type="radio" name="sc" value="book" checked> The whole book (${num(Store.bookWords(book))} words)</label>
        ${E.ch ? `<label class="check"><input type="radio" name="sc" value="ch"> Just ${esc(E.ch.title)} (${num(Store.chapterWords(E.ch))} words)</label>` : ""}
        <label class="check"><input type="radio" name="sc" value="pick"> Chapters I pick</label><div id="pick" class="found hidden">${book.chapters.map(c => `<label class="check"><input type="checkbox" value="${c.id}"> ${esc(c.title)}</label>`).join("")}</div></div>
      <div class="row end"><button type="button" class="btn quiet" data-close>Cancel</button><button class="btn primary">🔒 Seal</button></div></form>`,
      { mount: (d, close) => {
        $$("[name=sc]", d).forEach(r => r.onchange = () => $("#pick", d).classList.toggle("hidden", r.value !== "pick" || !r.checked));
        $("#sf", d).onsubmit = e => { e.preventDefault(); const n = $("#sn", d).value.trim(); if (!n) { $("#sn", d).focus(); return; }
          const s = $("[name=sc]:checked", d).value; close({ n, ids: s === "book" ? null : s === "ch" ? [E.ch.id] : $$("#pick input:checked", d).map(c => c.value) }); };
      } });
    if (!name) return;
    if (name.ids && !name.ids.length) { toast("Pick at least one chapter."); return; }
    const s = await Store.seal(book, name.n, name.ids);
    toast(`🔒 Sealed “${s.name}”: ${s.files.length} scene${s.files.length === 1 ? "" : "s"}, ${num(s.words)} words.`, 5000);
  }
  async function showSeals() {
    const book = E.book, seals = await Store.listSeals(book);
    await modal(`<h2>Sealed versions</h2><div class="row"><button class="btn primary" id="sealnew">🔒 Seal a new version…</button></div>
      ${seals.length ? "" : `<p class="small muted">None yet. A seal is a copy of a chapter or the whole book that nothing can change, not the Desk, not Claude. Make one before a big rewrite or before sending a draft out.</p>`}<div class="seals">${seals.map((s, i) => `<div class="seal"><div><b>🔒 ${esc(s.name)}</b><div class="small muted">${new Date(s.date).toLocaleString()} · ${s.scope === "book" ? "whole book" : esc((s.chapters || []).join(", "))} · ${num(s.words)} words</div><div class="small" id="v${i}"></div></div>
      <div class="row"><button class="btn small" data-view="${i}">Read</button><button class="btn small" data-ver="${i}">Check fingerprint</button><button class="btn small" data-draft="${i}">New draft from this</button></div></div>`).join("")}</div>
      <div class="row end"><button class="btn quiet" data-close>Close</button></div>`,
      { wide: true, mount: (d, close) => {
        $("#sealnew", d).onclick = guard(async () => { close(); await sealDialog(); });
        $$("[data-ver]", d).forEach(b => b.onclick = guard(async () => { const i = +b.dataset.ver, r = await Store.verifySeal(book, seals[i]); const bad = r.results.filter(x => x.state !== "ok");
          $("#v" + i, d).innerHTML = r.ok ? `<span class="badge ok">Unchanged since it was sealed ✓</span>` : `<span class="badge bad">Changed: ${bad.length ? bad.map(x => esc(x.path) + " (" + x.state + ")").join(", ") : "the file list was edited"}</span>`; }));
        $$("[data-view]", d).forEach(b => b.onclick = guard(async () => { const s = seals[+b.dataset.view]; let html = ""; let last = "";
          for (const f of s.files) { if (f.chapter !== last) { html += `<h3>${esc(f.chapter)}</h3>`; last = f.chapter; } html += `<h4>${esc(f.scene)}</h4>` + renderMd(await Store.readSealed(book, s, f.path) || ""); }
          close(); await modal(`<h2>🔒 ${esc(s.name)}</h2><p class="small muted">Sealed ${new Date(s.date).toLocaleString()}. Read-only.</p><div class="refdoc sealed">${html}</div><div class="row end"><button class="btn primary" data-close>Close</button></div>`, { wide: true }); }));
        $$("[data-draft]", d).forEach(b => b.onclick = guard(async () => { const s = seals[+b.dataset.draft];
          if (!(await confirmBox(`Copy the text of “${esc(s.name)}” back into your working draft? Each scene's current text goes into its History first, and the seal stays exactly as it is.`, "Start the new draft"))) return;
          await saveNow(); const r = await Store.draftFromSeal(book, s); if (E.sc) { const t = (await Store.readScene(book, E.ch, E.sc)).text; E.base = t; $("#ed").innerHTML = Editor.mdToHtml(t); }
          renderBinder(); refreshCounts(); toast(`Working draft now matches “${s.name}” (${r.n} scenes).`); }));
      } });
  }

  async function editPack(g) {
    const p = (await Store.readPack(g)) || { text: "", checks: { tells: [], budgets: {}, ignore: [] } };
    await modal(`<h2>${esc(g)} genre pack</h2>
      <form id="pk"><label class="wide">The pack<textarea id="pt" class="packtext">${esc(p.text)}</textarea></label>
      <div class="row"><label class="btn small file-btn">Replace from a file (.docx, .md)…<input type="file" id="pf2" accept=".docx,.md,.txt" hidden></label><span class="small muted">The old copy is kept in Genre Packs › Previous.</span></div>
      <h3>For the style checker</h3><div class="two">
        <label>Extra AI tells and stock phrases, one per line<textarea id="ptl">${esc((p.checks.tells || []).join("\n"))}</textarea></label>
        <label>Budgets, one per line: <i>phrase: times per chapter</i><textarea id="pbu">${esc(Object.entries(p.checks.budgets || {}).map(([k, v]) => k + ": " + v).join("\n"))}</textarea></label></div>
      <label class="wide">Lines that legitimately repeat (sign-on, sign-off, status-screen headers), one per line<textarea id="pig">${esc((p.checks.ignore || []).join("\n"))}</textarea></label>
      <div class="row end"><button type="button" class="btn quiet" data-close>Cancel</button><button class="btn primary">Save pack</button></div></form>`,
      { wide: true, mount: (d, close) => {
        $("#pf2", d).onchange = guard(async e => { const f = e.target.files[0]; if (f) $("#pt", d).value = await readAnyText(f); });
        $("#pk", d).onsubmit = guard(async e => { e.preventDefault();
          const lines = id => $(id, d).value.split("\n").map(x => x.trim()).filter(Boolean);
          const budgets = {}; for (const l of lines("#pbu")) { const m = l.match(/^(.+?)\s*[:=]\s*(\d+(?:\.\d+)?)$/); if (m) budgets[m[1].trim()] = +m[2]; }
          await Store.savePack(g, $("#pt", d).value, { tells: lines("#ptl"), budgets, ignore: lines("#pig") }); close(true); toast("Pack saved."); });
      } });
  }

/* The Writing Desk — Build (EPUB and Word) and the publishing Kit. */
"use strict";
  // ---------- Book Build: matter, look, files ----------
  let buildLook = localStorage.getItem("wd-look") || "steel", buildPrev = "c1";
  async function renderBuild() {
    const book = E.book, fv = $("#forgeview"), M = Build.matter(book);
    await saveNow();
    const ps = await Build.pieces(book, { dropLove: true }), warn = await Build.warnings(book);
    if (!ps.some(p => p.id === buildPrev)) buildPrev = (ps.find(p => p.kind === "chapter") || ps[0] || {}).id;
    const P = Build.profile(book), c = M.copyrightInfo;
    fv.innerHTML = `<div class="fv-head"><h2>Book Build</h2><span class="muted small">Front matter, back matter, and the files for KDP and Draft2Digital</span></div>
      ${warn.length ? `<div class="card hint small"><b>Before you build:</b>${warn.slice(0, 8).map(w => `<div>• ${esc(w)}</div>`).join("")}${warn.length > 8 ? `<div>…and ${warn.length - 8} more</div>` : ""}</div>` : ""}
      ${!book.penName ? "" : !Object.keys(P).length ? `<p class="small muted">Tip: fill in <b>${esc(book.penName)}</b>'s profile in <a href="#/settings">Settings › Pen names</a> (bio, website, newsletter, free book) and the About, Links and Free book pages write themselves.</p>` : ""}
      <h3>The look</h3>
      <div class="looks">${[["steel", "Steel", "Clean: bold sans-serif chapter titles, a plain rule between scenes. Reads well for men's fiction: LitRPG, space opera."], ["filigree", "Filigree", "Decorative: italic titles, a flourish, drop caps and a ❦ between scenes. Romance and fantasy."]].map(([k, l, d]) => `<button class="look ${buildLook === k ? "on" : ""}" data-look="${k}"><b>${l}</b><span class="small">${d}</span></button>`).join("")}</div>
      <div class="row"><label class="small">Preview<select id="prevsel">${ps.map(p => `<option value="${p.id}" ${p.id === buildPrev ? "selected" : ""}>${esc(p.label || p.title)}</option>`).join("")}</select></label></div>
      <iframe id="prevframe" class="prevframe" title="Preview"></iframe>
      <h3>Make the files</h3>
      <div class="row"><button class="btn primary" data-make="epub">EPUB (${buildLook === "steel" ? "Steel" : "Filigree"})</button><button class="btn" data-make="docx">Word .docx for Draft2Digital</button></div>
      <p class="small muted">Both are saved in this book's <i>Exports</i> folder and downloaded. <b>KDP:</b> upload the EPUB. <b>Draft2Digital:</b> upload the EPUB to keep this look, or the .docx to use one of D2D's own looks (D2D makes its own title page, contents, Also By and About pages from your account, so switch those off on one side or the other). Check every page in each store's previewer before you publish.</p>
      <h3>Front and back matter</h3>
      <div class="matterlist">${Build.MATTER.map(m => { const cur = M[m.key], auto = m.auto ? Build.matterText(book, m.key) : null;
        return `<div class="mrow ${cur.on ? "" : "off"}"><label class="check"><input type="checkbox" data-mon="${m.key}" ${cur.on ? "checked" : ""}> <b>${esc(m.label)}</b> <span class="muted small">${m.side === "front" ? "front" : "back"}</span></label>
          ${m.key === "copyright" ? `<div class="fields small">${[["year", "Year"], ["holder", "Copyright holder"], ["cover", "Cover by"], ["edition", "Edition"], ["isbn", "ISBN (leave empty for KDP)"]].map(([k, l]) => `<label>${l}<input data-cr="${k}" value="${esc(c[k] || "")}" placeholder="${k === "holder" ? esc(book.penName || "") : ""}"></label>`).join("")}</div>` : ""}
          ${m.text ? `<textarea data-mtext="${m.key}" placeholder="${esc(m.hint || "")}">${esc(cur.text || "")}</textarea>` : ""}
          ${m.auto && m.key !== "title" && m.key !== "copyright" ? `<div class="small ${auto.length ? "" : "muted"}">${auto.length ? auto.map(x => esc(x.replace(/\*/g, ""))).join(" · ") : esc(m.hint || "")}</div>` : ""}</div>`; }).join("")}</div>
      <h3>Chapters in the book</h3><div class="found">${book.chapters.map(ch => `<label class="check"><input type="checkbox" data-chon="${ch.id}" ${ch.skip ? "" : "checked"}> ${esc(ch.title)}</label>`).join("")}</div>`;
    const showPrev = async () => { const all = await Build.pieces(book, { dropLove: true }); const p = all.find(x => x.id === buildPrev) || all[0]; if (p) $("#prevframe").srcdoc = Build.previewHtml(p, book, buildLook); };
    showPrev();
    $("#prevsel").onchange = e => { buildPrev = e.target.value; showPrev(); };
    $$("[data-look]", fv).forEach(b => b.onclick = () => { buildLook = b.dataset.look; localStorage.setItem("wd-look", buildLook); renderBuild(); });
    let tt = 0; const later = fn => { clearTimeout(tt); tt = setTimeout(guard(async () => { await fn(); await Store.saveBook(book); showPrev(); }), 600); };
    $$("[data-mon]", fv).forEach(x => x.onchange = guard(async () => { M[x.dataset.mon].on = x.checked; await Store.saveBook(book); renderBuild(); }));
    $$("[data-mtext]", fv).forEach(x => x.oninput = () => { const k = x.dataset.mtext; if (x.value.trim() && !M[k].on) { M[k].on = true; const cb = $(`[data-mon="${k}"]`, fv); cb.checked = true; cb.closest(".mrow").classList.remove("off"); } later(() => { M[k].text = x.value; }); });
    $$("[data-cr]", fv).forEach(x => x.oninput = () => later(() => { M.copyrightInfo[x.dataset.cr] = x.value.trim(); }));
    $$("[data-chon]", fv).forEach(x => x.onchange = guard(async () => { const ch = book.chapters.find(c => c.id === x.dataset.chon); ch.skip = !x.checked || undefined; await Store.saveBook(book); showPrev(); }));
    $$("[data-make]", fv).forEach(b => b.onclick = guard(async () => {
      b.disabled = true; toast("Building…");
      try {
        const kind = b.dataset.make, blob = kind === "epub" ? await Build.epub(book, buildLook) : await Build.docx(book);
        const name = `${Store.safe(book.title)}${kind === "epub" ? " - " + (buildLook === "steel" ? "Steel" : "Filigree") + ".epub" : " - Draft2Digital.docx"}`;
        await Store.saveExport(book, name, blob);
        const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
        toast(`${name}: saved in Exports and downloaded.`, 5000);
      } finally { b.disabled = false; }
    }));
  }

  // ---------- the publishing kit ----------
  async function renderKit() {
    const book = E.book, fv = $("#forgeview"), K = book.kit = book.kit || {};
    if (!K.title) K.title = book.title;
    const field = ([k, label, kind, lim, hint]) => {
      const v = K[k], copy = `<button class="btn small quiet" data-copy="${k}" title="Copy">Copy</button>`;
      if (kind === "list") { const arr = Array.isArray(v) ? v : []; return `<div class="kf"><div class="kl"><b>${esc(label)}</b>${hint ? `<span class="small muted">${esc(hint)}</span>` : ""}</div>${Array.from({ length: lim }, (_, i) => `<div class="kli"><span class="muted small">${i + 1}</span><input data-k="${k}" data-i="${i}" value="${esc(arr[i] || "")}">${k === "keywords" ? `<span class="cnt" data-cnt="${k}.${i}"></span>` : ""}<button class="btn small quiet" data-copy="${k}" data-ci="${i}">Copy</button></div>`).join("")}</div>`; }
      if (kind === "select") return `<div class="kf"><div class="kl"><b>${esc(label)}</b>${hint ? `<span class="small muted">${esc(hint)}</span>` : ""}</div><select data-k="${k}">${lim.map(o => `<option ${v === o ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></div>`;
      if (kind === "date") return `<div class="kf"><div class="kl"><b>${esc(label)}</b></div><input type="date" data-k="${k}" value="${esc(v || "")}"></div>`;
      return `<div class="kf"><div class="kl"><b>${esc(label)}</b>${hint ? `<span class="small muted">${esc(hint)}</span>` : ""}<span class="cnt" data-cnt="${k}"></span>${copy}</div>${kind === "text" ? `<textarea data-k="${k}" rows="${k === "blurb" ? 9 : 4}">${esc(v || "")}</textarea>` : `<input data-k="${k}" value="${esc(v || "")}">`}</div>`;
    };
    const arcs = book.arcs = book.arcs || [];
    fv.innerHTML = `<div class="fv-head"><h2>Publishing kit</h2><span class="muted small">Everything the store forms ask for, kept with the book</span></div>${rulesNote()}
      <div class="card"><b>Let Claude write it.</b> <span class="small">Copy the prompt into the series' Claude Project, then paste the whole reply below: each heading fills its field. Anything already typed here is only replaced by the headings Claude sent.</span>
        <div class="row"><button class="btn small" id="kprompt">Copy the kit prompt</button><button class="btn small" id="kpaste">Paste Claude's kit…</button><span class="spacer"></span><button class="btn small quiet" id="ksave">Save the kit as Markdown</button></div></div>
      ${Kit.GROUPS.map(([g, fs]) => `<details class="csec" open><summary><b>${esc(g)}</b></summary>${fs.map(field).join("")}</details>`).join("")}
      <details class="csec" open><summary><b>Advance reader copies</b> <span class="badge">${arcs.length}</span></summary>
        <p class="small muted">Each reader gets their own EPUB with their name on the title page and after every chapter, so a leaked copy can be traced. It uses the look chosen in 📖 Build (${buildLook === "steel" ? "Steel" : "Filigree"}).</p>
        <table class="ctable">${arcs.map((a, i) => `<tr><td><b>${esc(a.name)}</b></td><td class="small">${a.sent ? "made " + esc(a.sent) : ""}</td><td><label class="check small"><input type="checkbox" data-arcrev="${i}" ${a.reviewed ? "checked" : ""}> reviewed</label></td><td><input class="small" data-arcnote="${i}" value="${esc(a.note || "")}" placeholder="note, review link"></td><td><button class="btn small" data-arcmake="${i}">EPUB</button><button class="btn small quiet" data-arcdel="${i}">✕</button></td></tr>`).join("")}</table>
        <form class="row" id="arcadd"><input id="arcname" placeholder="Reader's name"><button class="btn small">Add reader</button></form></details>`;
    const save = guard(async () => { await Store.saveBook(book); });
    let t = 0; const later = () => { clearTimeout(t); t = setTimeout(save, 600); };
    const counts = () => {
      for (const el of $$("[data-cnt]", fv)) {
        const [k, i] = el.dataset.cnt.split("."), v = i != null ? ((K[k] || [])[+i] || "") : (K[k] || "");
        const lim = k === "keywords" ? 50 : k === "blurb" ? 4000 : (k === "title" || k === "subtitle") ? 200 : 0;
        const n = k === "title" || k === "subtitle" ? (K.title || "").length + (K.subtitle || "").length : String(v).length;
        el.textContent = lim ? `${n}/${lim}${k === "title" || k === "subtitle" ? " with " + (k === "title" ? "subtitle" : "title") : ""}` : "";
        el.classList.toggle("over", !!lim && n > lim);
      }
    };
    counts();
    $$("[data-k]", fv).forEach(x => x.oninput = x.onchange = () => {
      const k = x.dataset.k;
      if (x.dataset.i != null) { const a = Array.isArray(K[k]) ? K[k] : []; a[+x.dataset.i] = x.value; K[k] = a; } else K[k] = x.value;
      counts(); later();
    });
    $$("[data-copy]", fv).forEach(b => b.onclick = () => { const k = b.dataset.copy, v = b.dataset.ci != null ? ((K[k] || [])[+b.dataset.ci] || "") : Array.isArray(K[k]) ? K[k].filter(Boolean).join("\n") : (K[k] || ""); navigator.clipboard.writeText(v).then(() => toast("Copied."), () => toast("Couldn't copy.")); });
    $("#kprompt").onclick = () => copyText(Kit.prompt(book));
    wireRules(fv, renderKit);
    $("#kpaste").onclick = guard(async () => {
      const md = await modal(`<h2>Paste Claude's kit</h2><textarea id="kmd" class="packtext" placeholder="Paste the whole reply here" autofocus></textarea><div class="row end"><button class="btn quiet" data-close>Cancel</button><button class="btn primary" id="kgo">Fill in the kit</button></div>`, { wide: true, mount: (d, close) => { $("#kgo", d).onclick = () => close($("#kmd", d).value); } });
      if (!md) return;
      const got = Kit.parse(md), n = Object.keys(got).length;
      if (!n) { toast("No headings matched. Use the kit prompt so Claude sends the right headings."); return; }
      Object.assign(K, got); await save(); toast(`Filled ${n} field${n === 1 ? "" : "s"}.`); renderKit();
    });
    $("#ksave").onclick = guard(async () => { const name = `${Store.safe(book.title)} - Publishing Kit.md`; await Store.saveExport(book, name, Kit.toMarkdown(book)); await Store.addReference(book, "publishing-kit.md", Kit.toMarkdown(book)); toast(`Saved in Exports, and on the reference shelf as publishing-kit.md.`); });
    $("#arcadd").onsubmit = guard(async e => { e.preventDefault(); const n = $("#arcname").value.trim(); if (!n) return; arcs.push({ name: n }); await save(); renderKit(); });
    $$("[data-arcdel]", fv).forEach(b => b.onclick = guard(async () => { arcs.splice(+b.dataset.arcdel, 1); await save(); renderKit(); }));
    $$("[data-arcrev]", fv).forEach(c => c.onchange = guard(async () => { arcs[+c.dataset.arcrev].reviewed = c.checked; await save(); }));
    $$("[data-arcnote]", fv).forEach(c => c.oninput = () => { arcs[+c.dataset.arcnote].note = c.value; later(); });
    $$("[data-arcmake]", fv).forEach(b => b.onclick = guard(async () => {
      const a = arcs[+b.dataset.arcmake]; b.disabled = true; toast("Building " + a.name + "'s copy…");
      try {
        const blob = await Build.epub(book, buildLook, a.name), name = `${Store.safe(book.title)} - ARC for ${Store.safe(a.name)}.epub`;
        await Store.saveExport(book, name, blob); a.sent = Store.today(); await save();
        const l = document.createElement("a"); l.href = URL.createObjectURL(blob); l.download = name; document.body.appendChild(l); l.click(); l.remove();
        toast(`${name}: saved in Exports and downloaded.`); renderKit();
      } finally { b.disabled = false; }
    }));
  }

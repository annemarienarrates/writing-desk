/* The Writing Desk — The bookshelf and New book (fresh or imported). */
"use strict";
  // ---------- bookshelf ----------
  function hue(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) % 360; }
  async function viewShelf() {
    const S = Store.settings, f = JSON.parse(localStorage.getItem("wd-shelf") || "{}");
    const books = Store.books.filter(b => (!f.pen || b.penName === f.pen) && (!f.writer || b.writer === f.writer));
    const groups = {};
    for (const b of books) (groups[b.series || ""] = groups[b.series || ""] || []).push(b);
    const order = Object.keys(groups).sort((a, b) => !a ? 1 : !b ? -1 : a.localeCompare(b));
    for (const k of order) groups[k].sort((a, b) => (parseFloat(a.seriesNo) || 0) - (parseFloat(b.seriesNo) || 0) || a.title.localeCompare(b.title));
    const pens = [...new Set(Store.books.map(b => b.penName).filter(Boolean))].sort(), writers = [...new Set(Store.books.map(b => b.writer).filter(Boolean))].sort();
    main.innerHTML = `<div class="view-header"><h2>Bookshelf</h2><div class="view-header-actions">
        ${pens.length ? `<select id="fpen"><option value="">All pen names</option>${pens.map(p => `<option ${f.pen === p ? "selected" : ""}>${esc(p)}</option>`).join("")}</select>` : ""}
        ${writers.length > 1 ? `<select id="fwr"><option value="">All writers</option>${writers.map(p => `<option ${f.writer === p ? "selected" : ""}>${esc(p)}</option>`).join("")}</select>` : ""}
        <a class="btn primary" href="#/new">New book</a></div></div>
      ${(() => { let l = null; try { l = JSON.parse(localStorage.getItem("wd-last" + (Store.testMode ? "-test" : "")) || "null"); } catch (e) { }
        const b = l && Store.byFolder(l.folder), hit = b && Store.find(b, l.id); if (!hit) return "";
        return `<a class="card continue" href="#/book/${encodeURIComponent(b.folder)}/${hit.sc.id}"><span class="muted small">Continue writing</span><b>${esc(b.title)}</b><span>${esc(hit.ch.title)} › ${esc(hit.sc.title)} · ${num(hit.sc.words)} words</span><span class="go">→</span></a>`; })()}
      ${!(S.writers || []).some(w => (w.name && w.name !== "Me") || (w.pens || []).some(Boolean)) ? `<div class="card hint">Add your name and pen names in <a href="#/settings">Settings</a> so books can be filed under them.</div>` : ""}
      ${!Store.books.length ? `<div class="card empty"><h2>No books yet</h2><p>Start a book from scratch, or bring in a manuscript you already have.</p><a class="btn primary" href="#/new">New book</a></div>` : ""}
      ${order.map(k => `<section class="shelf"><h3>${k ? `<a class="plaque" href="#/series/${encodeURIComponent(k)}" title="The series: every book, who's in which, continuity">${esc(k)} ›</a>` : "Standalone"}</h3><div class="shelf-row">${groups[k].map(b => {
        const love = Store.openLove(b).length;
        const lampMark = b.lampTitle ? ` · <span title="Linked to a writing project in the Lamp Room">🪔</span>` : "";
        return `<a class="spine" href="#/book/${encodeURIComponent(b.folder)}" data-f="${esc(b.folder)}" style="--h:${hue(b.title)}">
          <div class="cov"><div class="cov-t">${esc(b.title)}</div><div class="cov-a">${esc(b.penName || "")}</div></div>
          <div class="meta"><b>${esc(b.title)}</b><span>${b.series && b.seriesNo ? "Book " + esc(b.seriesNo) + " · " : ""}${num(Store.bookWords(b))} words${lampMark}${love ? ` · <span class="lovec" title="Love scenes still to write">♥ ${love}</span>` : ""}</span>${b.penName ? `<span class="muted">${esc(b.penName)}</span>` : ""}</div></a>`;
      }).join("")}</div></section>`).join("")}
      ${Lamp.state === "ready" && Lamp.unlinked().length ? `<section class="shelf"><h3>Writing projects in the Lamp Room, not on the Desk yet</h3><div class="shelf-row">${Lamp.unlinked().map(t => `<div class="spine lampspine" style="--h:${hue(t.name || "")}">
          <div class="cov" data-lcov="${esc(t.id)}"><div class="cov-t">${esc(t.name)}</div><div class="cov-a">${esc(t.penName || "")}</div></div>
          <div class="meta"><b>${esc(t.name)}</b><span>${t.series ? esc(t.series) + (t.seriesNo != null ? " #" + esc(t.seriesNo) : "") : "Standalone"}</span><button class="btn small" data-bring="${esc(t.id)}">Open in the Writing Desk</button></div></div>`).join("")}</div></section>` : ""}
      ${Lamp.state === "needs-permission" ? `<div class="card hint">Your Lamp Room writing projects can show up here too. <a href="#" data-lampconnect>Connect the Lamp Room library</a> (Chrome asks once).</div>` : ""}`;
    $$("[data-bring]").forEach(b => b.onclick = guard(() => bringFromLamp(Lamp.byId(b.dataset.bring))));
    for (const el of $$("[data-lcov]")) { const blob = await Lamp.coverBlob(el.dataset.lcov); if (blob) { el.classList.add("img"); el.innerHTML = `<img src="${URL.createObjectURL(blob)}" alt="">`; } }
    wireLampConnect(main);
    const setF = (k, v) => { f[k] = v; localStorage.setItem("wd-shelf", JSON.stringify(f)); viewShelf(); };
    $("#fpen") && ($("#fpen").onchange = e => setF("pen", e.target.value));
    $("#fwr") && ($("#fwr").onchange = e => setF("writer", e.target.value));
    // covers are shown whole (never cropped), standing on the shelf
    const showCover = (c, u) => { c.classList.add("img"); c.innerHTML = `<img src="${u}" alt="">`; };
    for (const el of $$(".spine[data-f]")) { const b = Store.byFolder(el.dataset.f); const u = b && await Store.coverUrl(b); if (u) showCover($(".cov", el), u); }
  }

  // ---------- new book: fresh or imported ----------
  function bookFields(v = {}, more) {
    const pens = Store.pens(), writers = (Store.settings.writers || []).map(w => w.name);
    return `<div class="fields">
      <label class="grow">Title<input name="title" required value="${esc(v.title || "")}"></label>
      <label class="grow">Series<input name="series" list="serieslist" value="${esc(v.series || "")}" placeholder="Leave empty for a standalone"></label>
      <datalist id="serieslist">${[...new Set(Store.books.map(b => b.series).filter(Boolean))].map(s => `<option value="${esc(s)}">`).join("")}</datalist>
      <label class="short">Book no.<input name="seriesNo" value="${esc(v.seriesNo || "")}"></label>
      <label>Pen name<select name="penName"><option value="">(none)</option>${pens.map(p => `<option ${v.penName === p.pen ? "selected" : ""} data-w="${esc(p.writer)}">${esc(p.pen)}</option>`).join("")}</select></label>
      <label>Writer<select name="writer">${writers.map(w => `<option ${v.writer === w ? "selected" : ""}>${esc(w)}</option>`).join("")}</select></label>
      <label>Genre<input name="genre" list="genrelist" value="${esc(v.genre || "")}" placeholder="for the Forge"></label>
      <datalist id="genrelist">${["Harem LitRPG", "Reverse Harem Romance", "Space Opera", "Dark Fantasy"].map(g => `<option value="${g}">`).join("")}</datalist>
      ${more ? `<label class="short">Target words<input name="targetWords" type="number" min="0" step="1000" value="${esc(v.targetWords || "")}"></label>
      <label>Started<input name="started" type="date" value="${esc(v.started || (v.created || "").slice(0, 10))}"></label>
      <label>Finished<input name="finished" type="date" value="${esc(v.finished || "")}" title="Leave empty: it's finished when its last Forge stage is done"></label>` : ""}</div>`;
  }
  const formInfo = form => Object.fromEntries(["title", "series", "seriesNo", "penName", "writer", "genre", "targetWords", "started", "finished"].filter(k => form.elements[k]).map(k => [k, (form.elements[k].value || "").trim()]));
  function wirePen(form) { const p = form.elements.penName; p.onchange = () => { const w = p.selectedOptions[0] && p.selectedOptions[0].dataset.w; if (w) form.elements.writer.value = w; }; }
  async function readAnyText(file) { return /\.docx$/i.test(file.name) ? Import.blocksToMarkdown(await Import.readBlocks(await file.arrayBuffer())) : await file.text(); }

  function viewNew() {
    const into = route.name === "import" ? Store.byFolder(route.a) : null;
    if (route.name === "import" && !into) { location.hash = "#/new"; return; }
    main.innerHTML = `<div class="view-header"><h2>${into ? "Import a manuscript into “" + esc(into.title) + "”" : "New book"}</h2></div>
      <div class="${into ? "" : "two"}">
        ${into ? "" : `<form class="card" id="fresh"><h3>Start fresh</h3>${bookFields()}<p class="small muted">Starts with Chapter 1, Scene 1.</p>${lampOffer()}<button class="btn primary">Create book</button></form>`}
        <div class="card" id="imp"><h3>${into ? "The manuscript" : "Import a manuscript"}</h3>
          ${into && Store.bookWords(into) ? `<p class="small"><b>This book already has ${num(Store.bookWords(into))} words.</b> The imported chapters go after the ones it has; nothing is replaced.</p>` : ""}
          <p class="small">A Word <b>.docx</b> (or .md / .txt). Chapters are split at its headings, or at lines like “Chapter 12” when it has none, and scenes at its scene breaks (<code>* * *</code>, <code>#</code>, <code>***</code>).</p>
          <label class="file">Manuscript<input type="file" id="msf" accept=".docx,.md,.txt"></label>
          <div id="prev"></div></div></div>`;
    const fr = $("#fresh");
    wireLampConnect(main, viewNew);
    fr && wirePen(fr);
    fr && (fr.onsubmit = guard(async e => { e.preventDefault(); const b = await Store.createBook(formInfo(fr));
      if (fr.elements.toLamp && fr.elements.toLamp.checked) await sendToLamp(b, "outline");
      toast("“" + b.title + "” is on the shelf" + (b.lampTitle ? " and in your Lamp Room projects." : ".")); location.hash = "#/book/" + encodeURIComponent(b.folder); }));
    $("#msf").onchange = guard(async e => {
      const file = e.target.files[0]; if (!file) return;
      const blocks = /\.docx$/i.test(file.name) ? await Import.readBlocks(await file.arrayBuffer()) : Import.blocksFromText(await file.text());
      const chapters = Import.splitManuscript(blocks);
      if (!chapters.length) { toast("No text found in that file."); return; }
      const total = chapters.reduce((a, c) => a + c.words, 0);
      $("#prev").innerHTML = `<form id="impf">${into ? "" : bookFields({ title: file.name.replace(/\.\w+$/, "") })}
        <h3>What we found: ${chapters.length} chapter${chapters.length === 1 ? "" : "s"}, ${num(total)} words</h3>
        <div class="found">${chapters.map((c, i) => `<label class="check"><input type="checkbox" data-i="${i}" ${c.front && c.words < 300 ? "" : "checked"}> <span class="grow">${esc(c.title)}</span><span class="muted small">${c.scenes.length} scene${c.scenes.length === 1 ? "" : "s"} · ${num(c.words)} words</span></label>`).join("")}</div>
        <p class="small muted">Untick anything you don't want, such as a title page or copyright page.</p>
        <label class="file">Story bible and codex files (optional, .docx, .md or .txt; pick several)<input type="file" id="reff" multiple accept=".docx,.md,.txt"></label>
        <p class="small muted">These go on the book's reference shelf as read-only copies; the original files are kept beside them.</p>
        ${into ? "" : lampOffer()}<button class="btn primary">${into ? "Import into this book" : "Import book"}</button></form>`;
      const f = $("#impf"); into || wirePen(f); wireLampConnect(f, () => $("#msf").dispatchEvent(new Event("change")));
      f.onsubmit = guard(async ev => {
        ev.preventDefault();
        const keep = $$("[data-i]", f).filter(c => c.checked).map(c => chapters[+c.dataset.i]);
        if (!keep.length) { toast("Tick at least one chapter."); return; }
        const info = into ? null : formInfo(f); if (info && !info.title) { toast("Give the book a title."); return; }
        toast("Importing…");
        const b = into ? await Store.importInto(into, keep) : await Store.createBook(info, keep);
        await Store.addReference(b, "Imported manuscript - " + file.name.replace(/\.\w+$/, "") + ".md", "# Imported manuscript\n\nThe text exactly as it came in from " + file.name + ", before any editing.\n\n" + keep.map(c => "## " + c.title + "\n\n" + c.scenes.map(s => s.text).join("\n* * *\n\n")).join("\n"), file);
        for (const rf of $("#reff").files) await Store.addReference(b, rf.name.replace(/\.\w+$/, "") + ".md", await readAnyText(rf), /\.docx$/i.test(rf.name) ? rf : null);
        if (f.elements.toLamp && f.elements.toLamp.checked) await sendToLamp(b, "revise");
        toast(into ? keep.length + " chapters imported into “" + b.title + "”." : "“" + b.title + "” is on the shelf: " + keep.length + " chapters" + (b.lampTitle ? ", and in your Lamp Room projects." : "."));
        location.hash = "#/book/" + encodeURIComponent(b.folder);
      });
    });
  }

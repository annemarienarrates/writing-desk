/* The Writing Desk — Check (the style report) and the Timeline. */
"use strict";
  // ---------- the style checker ----------
  let checkScope = localStorage.getItem("wd-check-scope") || "chapter", openSec = JSON.parse(localStorage.getItem("wd-check-open") || '["tells"]');
  async function renderCheck() {
    const book = E.book, fv = $("#forgeview");
    fv.innerHTML = `<div class="fv-head"><h2>Style check</h2><span class="muted small">On this computer: no AI, no internet</span></div><p class="small muted">Working…</p>`;
    await saveNow();
    const chs = checkScope === "book" ? book.chapters : checkScope === "chapter" && E.ch ? [E.ch] : null;
    const scenes = chs ? await scenesOf(book, chs) : E.sc ? (await scenesOf(book, [E.ch])).filter(x => x.id === E.sc.id) : [];
    const pack = book.genre ? await Store.readPack(book.genre) : null;
    const R = Checks.run(scenes, pack && pack.checks, (book.cast || []).flatMap(c => [c.name, ...(c.aliases || [])]).flatMap(n => n.split(" ")), chs ? chs.length : 1);
    const fl = R.flesch, ease = fl >= 80 ? "very easy" : fl >= 70 ? "easy" : fl >= 60 ? "plain" : fl >= 50 ? "fairly hard" : "hard";
    const ex = list => list.map(e => `<div class="ex"><span class="muted small">${esc(e.where)}</span> ${e.text ? esc(e.text) : `<i>${esc(e.find)}</i>`} <button class="btn small quiet" data-go="${esc(e.scene)}" data-find="${esc(e.find || "")}">Show</button></div>`).join("");
    const sec = (key, title, count, body, note) => `<details class="csec" data-sec="${key}" ${openSec.includes(key) ? "open" : ""}><summary><b>${title}</b>${count != null ? ` <span class="badge ${count ? "" : "ok"}">${count}</span>` : ""}</summary>${note ? `<p class="small muted">${note}</p>` : ""}${body}</details>`;
    const rowEx = (label, n, list, extra) => `<details class="crow"><summary><span>${label}</span><span class="muted small">${extra || ""}</span><b>${n}</b></summary>${ex(list)}</details>`;
    const scopeName = checkScope === "book" ? "the whole book" : checkScope === "chapter" ? (E.ch ? E.ch.title : "this chapter") : (E.sc ? E.sc.title : "this scene");
    fv.innerHTML = `<div class="fv-head"><h2>Style check</h2><span class="muted small">On this computer: no AI, no internet</span></div>
      <div class="row chips">${[["scene", "This scene"], ["chapter", "This chapter"], ["book", "Whole book"]].map(([k, l]) => `<button class="btn small ${checkScope === k ? "primary" : "quiet"}" data-scope="${k}">${l}</button>`).join("")}<span class="spacer"></span><button class="btn small quiet" id="rerun">Check again</button></div>
      ${!R.words ? `<p class="muted">No words in ${esc(scopeName)} yet.</p>` : `
      <div class="tiles">
        <div class="tile"><span>Words</span><b>${num(R.words)}</b><em>${esc(scopeName)}</em></div>
        <div class="tile"><span>Readability</span><b>${Math.round(fl)}</b><em>${ease} · grade ${R.grade.toFixed(1)}</em></div>
        <div class="tile"><span>Sentence</span><b>${R.avgSent.toFixed(1)}</b><em>words on average</em></div>
        <div class="tile"><span>Dialogue</span><b>${R.dialoguePct}%</b><em>of the text</em></div>
        <div class="tile"><span>Adverbs</span><b>${R.rates.adverbs.toFixed(1)}</b><em>per 1,000 words, narration</em></div>
        <div class="tile"><span>AI tells</span><b>${R.tellList.reduce((a, t) => a + t.n, 0)}</b><em>in narration</em></div></div>
      ${book.genre ? `<p class="small muted">Using the <b>${esc(book.genre)}</b> genre pack's extra tells and budgets.${pack ? "" : " (No pack file found for it: Settings › Genre packs.)"}</p>` : `<p class="small muted">Give the book a genre (Book tab) and the checker adds that genre pack's tells and budgets.</p>`}
      ${sec("tells", "AI tells", R.tellList.reduce((a, t) => a + t.n, 0), R.tellList.map(t => rowEx(esc(t.k), t.n, t.ex)).join("") || '<p class="small">None found.</p>', "Stock phrases from Series Forge's list and your genre pack, in narration only. Dialogue is the character's voice.")}
      ${sec("words", "Overused words", R.watchList.filter(w => w.over).length, `<div class="wgrid">${R.watchList.map(w => `<button class="wchip ${w.over ? "over" : ""}" data-word="${esc(w.w)}" title="${w.rate.toFixed(1)} per 1,000 words (watch above ${Checks.WATCH[w.w]})"><b>${esc(w.w)}</b> ${w.n}</button>`).join("")}</div>
        <h4>Most used words</h4><div class="wgrid">${R.top.map(w => `<button class="wchip" data-word="${esc(w.w)}"><b>${esc(w.w)}</b> ${w.n}</button>`).join("")}</div>`, "Highlighted words are over the usual rate for fiction. Click any word to light it up in the open scene.")}
      ${sec("repeat", "Repetition", R.echoList.length + R.repeats.length + R.starts.length, `
        <h4>Echoes: the same word again within 40 words</h4>${R.echoList.map(e => rowEx(esc(e.w), e.n, e.ex.map(x => ({ ...x, find: e.w })))).join("") || '<p class="small">None.</p>'}
        <h4>Repeated phrases (five words or more)</h4>${R.repeats.map(r => rowEx("“" + esc(r.k) + "”", r.n, r.where)).join("") || '<p class="small">None.</p>'}
        <h4>Three sentences in a row starting the same way</h4>${R.starts.length ? ex(R.starts) : '<p class="small">None.</p>'}`, "Callbacks and catchphrases you meant are fine: these are candidates, not mistakes.")}
      ${sec("pace", "Pacing and readability", R.longPara.length + R.longSent.length, `
        <table class="ctable"><tr><th>Chapter</th><th>Words</th><th>Avg sentence</th><th>Variety</th><th>Avg paragraph</th><th>Dialogue</th></tr>${R.chapterRows.map(r => `<tr><td>${esc(r.ch)}</td><td>${num(r.words)}</td><td>${r.avgSent.toFixed(1)}</td><td title="How much sentence length varies. Low means a flat rhythm.">${r.variety < 5 ? '<span class="bad">' + r.variety.toFixed(1) + "</span>" : r.variety.toFixed(1)}</td><td>${r.avgPara.toFixed(0)} words</td><td>${r.dialoguePct}%</td></tr>`).join("")}</table>
        <h4>Long narration paragraphs (over 4 sentences)</h4>${R.longPara.length ? ex(R.longPara) : '<p class="small">None.</p>'}
        ${R.walls.length ? `<h4>Walls of text: three long paragraphs in a row</h4>${ex(R.walls)}` : ""}
        <h4>Long sentences (over 35 words)</h4>${R.longSent.length ? ex(R.longSent) : '<p class="small">None.</p>'}`)}
      ${sec("tags", "Dialogue tags", R.notSpeech.length + R.tagAdverbs.length, `
        <p class="small">${num(R.tagsTotal)} tags on ${num(R.linesTotal)} lines of dialogue${R.linesTotal ? ` (${Math.round(100 * R.tagsTotal / R.linesTotal)}%)` : ""}.</p>
        <div class="wgrid">${R.tagList.map(t => `<button class="wchip ${t.plain ? "" : "over"}" data-word="${esc(t.k)}"><b>${esc(t.k)}</b> ${t.n}</button>`).join("")}</div>
        <h4>Not ways of speaking (smiled, laughed, shrugged… used as a tag)</h4>${R.notSpeech.length ? ex(R.notSpeech) : '<p class="small">None.</p>'}
        <h4>Adverbs on tags</h4>${R.tagAdverbs.length ? ex(R.tagAdverbs) : '<p class="small">None.</p>'}`, "Said and asked disappear; everything else is highlighted so you can see how often you reach for it.")}
      ${sec("style", "Style report", R.emDash.length + R.notXbutY.length, `
        ${rowEx("Em-dashes", R.emDash.length, R.emDash.slice(0, 6), R.rates.emDash.toFixed(1) + " per 1,000")}
        ${rowEx("“Not X, but Y”", R.notXbutY.length, R.notXbutY.slice(0, 6))}
        ${rowEx("Passive voice (narration)", R.passive.length, R.passive.slice(0, 6), R.rates.passive.toFixed(1) + " per 1,000")}
        <div class="crow plain"><span>Filter words (felt, saw, heard, realized…) in narration</span><b>${R.rates.filter.toFixed(1)} per 1,000</b></div>
        <div class="crow plain"><span>Exclamation marks in narration</span><b>${R.exclaim}</b></div>`)}
      ${R.budgetList.length ? sec("budgets", "Budgets from the genre pack", R.budgetList.filter(b => b.over).length, R.budgetList.map(b => `<div class="crow plain ${b.over ? "bad" : ""}"><span>${esc(b.k)}</span><b>${b.n} / ${b.lim}</b></div>`).join("")) : ""}`}`;
    $$("[data-scope]", fv).forEach(b => b.onclick = () => { checkScope = b.dataset.scope; localStorage.setItem("wd-check-scope", checkScope); renderCheck(); });
    $("#rerun", fv).onclick = () => renderCheck();
    $$("details.csec", fv).forEach(d => d.ontoggle = () => { const k = d.dataset.sec; openSec = openSec.filter(x => x !== k); if (d.open) openSec.push(k); localStorage.setItem("wd-check-open", JSON.stringify(openSec)); });
    $$("[data-go]", fv).forEach(b => b.onclick = guard(() => goFind(b.dataset.go, b.dataset.find)));
    $$("[data-word]", fv).forEach(b => b.onclick = guard(async () => { forgeTab = null; renderRail(); showForge(); const n = Checks.highlight(editorEl(), [" " + b.dataset.word + " ", " " + b.dataset.word + ".", " " + b.dataset.word + ",", b.dataset.word + " "]); toast(n ? `“${b.dataset.word}” lit up in this scene (${n}). Typing clears it.` : `No “${b.dataset.word}” in this scene.`); }));
  }

  // ---------- the timeline ----------
  async function renderTimeline() {
    const book = E.book, fv = $("#forgeview");
    fv.innerHTML = `<div class="fv-head"><h2>Timeline</h2></div><p class="small muted">Reading the book…</p>`;
    await saveNow();
    const scenes = await scenesOf(book);
    const rows = scenes.map(x => { const sc = Store.find(book, x.id).sc; return { x, sc, when: sc.when || {}, hints: Cast.timeHints(x.md) }; });
    const start = book.storyStart || "";
    const dateOf = d => { if (!start || !d) return ""; const t = new Date(start + "T12:00:00"); t.setDate(t.getDate() + (+d - 1)); return t.toISOString().slice(0, 10); };
    // problems: days going backwards, a weekday in the text that doesn't match the date, "next morning" with no day change
    let prev = null; for (const r of rows) {
      r.warn = [];
      const d = +r.when.day || null, step = Cast.stepOf(r.hints);
      if (d && prev && d < prev && !r.when.flashback) r.warn.push(`Day ${d} comes after Day ${prev}. A flashback? Tick it.`);
      if (d && prev && step && d - prev !== step && !r.when.flashback) r.warn.push(`The text says ${step === 1 ? "the next day" : step + " days later"}, but the days move ${d - prev}.`);
      const date = r.when.date || dateOf(d);
      if (date) { const wd = Cast.weekdayOf(date); const said = r.hints.map(h => h.toLowerCase()).find(h => Cast.WEEKDAYS.includes(h)); if (said && said !== wd) r.warn.push(`It mentions ${said[0].toUpperCase() + said.slice(1)}, but ${date} is a ${wd[0].toUpperCase() + wd.slice(1)}.`); }
      if (d) prev = d;
    }
    let lastCh = "";
    fv.innerHTML = `<div class="fv-head"><h2>Timeline</h2><span class="muted small">Which day each scene happens on, checked against the time words in the text</span></div>
      <div class="row"><label>Day 1 is<input type="date" id="tstart" value="${esc(start)}"></label><span class="small muted">optional: gives every day a date and checks weekdays</span><span class="spacer"></span><button class="btn small" id="tsuggest">Fill in days from the text</button></div>
      <table class="ctable tline"><tr><th>Scene</th><th>Day</th><th>Time</th><th>Date</th><th>Time words in the text</th></tr>
      ${rows.map(r => { const head = r.x.ch !== lastCh ? `<tr class="tch"><td colspan="5">${esc(r.x.ch)}</td></tr>` : ""; lastCh = r.x.ch; const date = r.when.date || dateOf(r.when.day);
        return head + `<tr data-id="${r.x.id}" class="${r.warn.length ? "warnrow" : ""}"><td><a href="#" data-open="${r.x.id}">${esc(r.x.title)}</a>${r.warn.map(w => `<div class="small bad">${esc(w)}</div>`).join("")}</td>
          <td><input type="number" min="1" class="tday" data-f="day" value="${esc(r.when.day || "")}"></td>
          <td><select data-f="time">${["", "morning", "afternoon", "evening", "night"].map(t => `<option ${r.when.time === t ? "selected" : ""}>${t}</option>`).join("")}</select></td>
          <td class="small">${date ? esc(date) + " · " + Cast.weekdayOf(date).slice(0, 3) : ""}<label class="check small"><input type="checkbox" data-f="flashback" ${r.when.flashback ? "checked" : ""}> flashback</label></td>
          <td class="small">${r.hints.map(h => `<span class="hint-chip">${esc(h)}</span>`).join(" ")}</td></tr>`; }).join("")}</table>`;
    const save = guard(async () => { await Store.saveBook(book); });
    $("#tstart").onchange = async e => { book.storyStart = e.target.value; await save(); renderTimeline(); };
    $$("[data-open]", fv).forEach(a => a.onclick = guard(async e => { e.preventDefault(); forgeTab = null; renderRail(); showForge(); await openScene(a.dataset.open); }));
    $$("tr[data-id] [data-f]", fv).forEach(inp => inp.onchange = async () => {
      const sc = Store.find(book, inp.closest("tr").dataset.id).sc; sc.when = sc.when || {};
      const f = inp.dataset.f; sc.when[f] = f === "flashback" ? inp.checked : f === "day" ? (+inp.value || null) : inp.value;
      await save(); renderTimeline();
    });
    $("#tsuggest").onclick = guard(async () => {
      let day = 0, filled = 0;
      for (const r of rows) {
        if (r.when.flashback) continue;
        if (+r.when.day) { day = +r.when.day; continue; }
        day = day ? day + Cast.stepOf(r.hints) : 1;
        r.sc.when = Object.assign({}, r.sc.when, { day }); filled++;
        const tm = r.hints.map(h => h.toLowerCase()).find(h => /morning|dawn|sunrise|afternoon|noon|evening|dusk|sunset|night|midnight/.test(h));
        if (tm && !r.sc.when.time) r.sc.when.time = /morning|dawn|sunrise/.test(tm) ? "morning" : /afternoon|noon/.test(tm) ? "afternoon" : /evening|dusk|sunset/.test(tm) ? "evening" : "night";
      }
      await save(); toast(filled ? `Filled in ${filled} scene${filled === 1 ? "" : "s"}. Days you'd already set were kept.` : "Every scene already has a day."); renderTimeline();
    });
  }

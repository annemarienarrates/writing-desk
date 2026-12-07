/* The Writing Desk — Cast and continuity. */
"use strict";
  // ---------- people and places ----------
  async function renderCast() {
    const book = E.book, fv = $("#forgeview"); book.cast = book.cast || [];
    fv.innerHTML = `<div class="fv-head"><h2>People &amp; places</h2></div><p class="small muted">Reading the book…</p>`;
    await saveNow();
    const scenes = await scenesOf(book);
    const refs = (await Store.listReference(book)).filter(r => !/^Imported manuscript/i.test(r.name)); let bible = "";
    const texts = {}; for (const r of refs) { texts[r.name] = await Store.readReference(book, r.name); bible += "\n" + texts[r.name]; }
    // names come only from the character sheet (the writer can pick which file that is) and the manuscript
    const guess = (refs.find(r => /character|cast|who.?s who|people|dramatis/i.test(r.name)) || {}).name || "";
    const sheetName = book.castSheet === "" ? "" : (book.castSheet && texts[book.castSheet] != null ? book.castSheet : guess);
    const sug = Cast.suggest(sheetName ? texts[sheetName] : "", scenes.map(s => s.md), book.cast);
    const conflicts = Cast.continuity(book.cast, [{ where: "Reference shelf", sceneId: null, md: bible }].concat(scenes.map(s => ({ where: s.ch + " › " + s.title, sceneId: s.id, md: s.md }))));
    const counts = Cast.count(book.cast, scenes);
    const byCh = book.chapters.map(c => { const o = {}; for (const sc of c.scenes) for (const [k, n] of Object.entries(counts[sc.id] || {})) o[k] = (o[k] || 0) + n; return o; });
    const max = Math.max(1, ...byCh.flatMap(o => Object.values(o)));
    const rowFor = c => {
      const cells = byCh.map(o => o[c.name] || 0), seen = cells.map((n, i) => n ? i : -1).filter(i => i >= 0), total = cells.reduce((a, b) => a + b, 0);
      let gap = 0, best = 0; for (let i = (seen[0] ?? cells.length); i < cells.length; i++) { gap = cells[i] ? 0 : gap + 1; best = Math.max(best, gap); }
      const lastGap = seen.length ? cells.length - 1 - seen[seen.length - 1] : 0;
      return `<tr><th><span class="cname">${esc(c.name)}</span>${(c.aliases || []).length ? `<span class="muted small"> · ${esc(c.aliases.join(", "))}</span>` : ""}</th>${cells.map((n, i) => `<td class="hc" style="--a:${n ? 0.15 + 0.85 * n / max : 0}" ${n ? `data-cell="${i}" data-name="${esc(c.name)}"` : ""} title="${esc(book.chapters[i].title)}: ${n}">${n || ""}</td>`).join("")}
        <td>${total}</td><td class="small">${seen.length ? esc(book.chapters[seen[0]].title) : "—"}</td><td class="small ${lastGap >= 3 ? "bad" : ""}">${!seen.length ? "never appears" : lastGap >= 3 ? `gone for the last ${lastGap} chapters` : best >= 3 ? `a ${best}-chapter gap` : ""}</td>
        <td><button class="btn small quiet" data-edit="${esc(c.name)}" title="Aliases">✎</button><button class="btn small quiet" data-del="${esc(c.name)}" title="Take off the list">✕</button></td></tr>`;
    };
    const table = kind => { const cs = book.cast.filter(c => c.kind === kind); return cs.length ? `<div class="hscroll"><table class="ctable heat"><tr><th>${kind === "person" ? "People" : "Places"}</th>${book.chapters.map((c, i) => `<th title="${esc(c.title)}">${i + 1}</th>`).join("")}<th>Total</th><th>First</th><th></th><th></th></tr>${cs.map(rowFor).join("")}</table></div>` : ""; };
    fv.innerHTML = `<div class="fv-head"><h2>People &amp; places</h2><span class="muted small">When and how often each one turns up, chapter by chapter</span></div>
      ${book.cast.length ? table("person") + table("place") + `<p class="small muted">Click a number to open the first scene in that chapter where the name turns up.</p>` : `<p>No one's on the list yet. Keep the suggestions below with one click.</p>`}
      ${book.cast.length ? `<div class="card cont"><h3>Continuity: details that don't agree</h3>${conflicts.length ? conflicts.map(c => `<div class="crow plain"><span><b>${esc(c.name)}</b>: ${esc(c.attr)}</span></div>${c.values.map(v => `<div class="ex"><b>${esc(v.v)}</b> <span class="muted small">${v.where.map(w => esc(w.where)).join(" · ")}</span>${v.where.filter(w => w.sceneId).slice(0, 1).map(w => ` <button class="btn small quiet" data-go="${esc(w.sceneId)}" data-find="${esc(w.find)}">Show</button>`).join("")}</div>`).join("")}`).join("") : `<p class="small">Nothing disagrees: eye colour, hair colour and ages match everywhere they're mentioned${bible ? ", including the bible" : ""}.</p>`}
        <p class="small muted">Checks eyes, hair and ages for everyone on the list, in the manuscript and the reference shelf. An age can change legitimately (a birthday, a later book).</p></div>` : ""}
      <div class="card sugg"><h3>Suggested</h3>
        <div class="row small"><label>Characters come from <select id="sheet"><option value="">(no character sheet)</option>${refs.map(r => `<option ${r.name === sheetName ? "selected" : ""}>${esc(r.name)}</option>`).join("")}</select></label></div>
        <p class="small muted">Names from that sheet (one per character heading), plus names in the manuscript that act like people: someone who says, nods or smiles. Ticked ones come from the sheet. Nothing is kept until you click Keep.</p>
        ${sug.length ? `<div class="found">${sug.map((c, i) => `<label class="check"><input type="checkbox" data-s="${i}" ${c.from === "sheet" ? "checked" : ""}> <span class="grow"><b>${esc(c.name)}</b>${c.aliases.length ? ` <span class="muted small">also ${esc(c.aliases.join(", "))}</span>` : ""}</span><select data-k="${i}"><option value="person" ${c.kind === "person" ? "selected" : ""}>person</option><option value="place" ${c.kind === "place" ? "selected" : ""}>place</option></select><span class="muted small">${c.from}</span></label>`).join("")}</div>
        <button class="btn primary" id="keep">Keep the ticked ones</button>` : `<p class="small">Nothing new to suggest.${sheetName ? "" : " Pick the character sheet above, or add names by hand below."}</p>`}</div>
      ${book.cast.length ? `<p class="small"><button class="linkish" id="clearcast">Start the list over</button></p>` : ""}
      <form class="row" id="addn"><input id="nn" placeholder="Add a name"><select id="nk"><option value="person">person</option><option value="place">place</option></select><button class="btn small">Add</button></form>`;
    const save = async () => { await Store.saveBook(book); renderCast(); };
    $("#sheet").onchange = guard(async e => { book.castSheet = e.target.value; await save(); });
    $("#clearcast") && ($("#clearcast").onclick = guard(async e => { const b = e.target; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = `Sure? Take all ${book.cast.length} names off the list (click again)`; return; } book.cast = []; await save(); }));
    $("#keep") && ($("#keep").onclick = guard(async () => { for (const c of $$("[data-s]", fv)) if (c.checked) { const x = sug[+c.dataset.s]; book.cast.push({ name: x.name, aliases: x.aliases, kind: $(`[data-k="${c.dataset.s}"]`, fv).value }); } await save(); }));
    $("#addn").onsubmit = guard(async e => { e.preventDefault(); const n = $("#nn").value.trim(); if (!n || book.cast.some(c => c.name === n)) return; book.cast.push({ name: n, aliases: n.includes(" ") ? [n.split(" ")[0]] : [], kind: $("#nk").value }); await save(); });
    $$("[data-del]", fv).forEach(b => b.onclick = guard(async () => { book.cast = book.cast.filter(c => c.name !== b.dataset.del); await save(); }));
    $$("[data-go]", fv).forEach(b => b.onclick = guard(() => goFind(b.dataset.go, b.dataset.find)));
    $$("[data-edit]", fv).forEach(b => b.onclick = guard(async () => { const c = book.cast.find(x => x.name === b.dataset.edit); const v = await promptBox(`Other names for ${c.name} (commas between)`, (c.aliases || []).join(", ")); if (v == null) return; c.aliases = v.split(",").map(x => x.trim()).filter(Boolean); await save(); }));
    $$("[data-cell]", fv).forEach(td => td.onclick = guard(async () => {
      const ch = book.chapters[+td.dataset.cell], c = book.cast.find(x => x.name === td.dataset.name);
      const sc = ch.scenes.find(s => (counts[s.id] || {})[c.name]); if (sc) await goFind(sc.id, [c.name, ...(c.aliases || [])]);
    }));
  }

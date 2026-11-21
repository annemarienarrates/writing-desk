/* The Writing Desk — The Forge stage tabs, and reading a book's text for the tools. */
"use strict";
  // ---------- the Forge: stage tabs above the page ----------
  let forgeTab = null;
  function renderRail() {
    const book = E.book, el = $("#rail"); if (!book || !el) return;
    const cur = Forge.current(book), light = isLight(book);
    const tool = (k, ic, label) => `<button data-ft="${k}" class="tool ${(forgeTab || "") === k ? "on" : ""}" title="${label}">${ic}<span>${label}</span></button>`;
    const MORE = [["build", "📖", "Build"], ["kit", "🏷", "Kit"], ["voices", "🎙", "Voices"]], inMore = MORE.find(m => m[0] === forgeTab);
    el.innerHTML = tool("", "✎", "Manuscript") + tool("check", "✓", "Check") + tool("cast", "👥", "Cast") + tool("time", "🕰", "Timeline")
      + `<span class="more"><button class="tool ${inMore ? "on" : ""}" id="moreb" title="Build, Kit and Voices">${inMore ? inMore[1] + `<span>${inMore[2]}</span>` : "⋯<span>More</span>"} ▾</button>
          <span class="moremenu hidden">${MORE.map(([k, ic, l]) => `<button data-ft="${k}">${ic} ${l}</button>`).join("")}</span></span>`
      + `<span class="spacer"></span><span class="strip" title="The Forge stages">` + Forge.STAGES.map(s => {
      const done = Forge.isDone(book, s.key), blocked = !light && !done && Forge.blockedBy(book, s.key);
      return `<button data-ft="${s.key}" class="${forgeTab === s.key ? "on" : ""} ${done ? "done" : s.key === cur ? "cur" : ""} ${blocked ? "blocked" : ""}" title="${esc(s.label)}: ${done ? "done" : s.key === cur ? "you are here" : blocked ? "not ready: " + esc(blocked.item[1]) + " (" + blocked.stage.label + ")" : "not started"}">${done ? "✓ " : s.key === cur ? "● " : ""}${s.label}</button>`;
    }).join("") + `</span>`;
    const mm = $(".moremenu", el); $("#moreb", el).onclick = e => { e.stopPropagation(); mm.classList.toggle("hidden"); };
    document.addEventListener("click", () => mm.classList.add("hidden"), { once: true });
    $$("[data-ft]", el).forEach(b => b.onclick = guard(async () => { await saveNow(); forgeTab = b.dataset.ft || null; renderRail(); showForge(); }));
  }
  function showForge() {
    const fv = $("#forgeview"), on = !!forgeTab;
    $("#ms-page").classList.toggle("hidden", on); $("#counts").classList.toggle("hidden", on);
    $$(".deskbar .btn").forEach(b => b.classList.toggle("hidden", on && b.id !== "tgp"));
    fv.classList.toggle("hidden", !on);
    $("#where").textContent = forgeTab === "check" ? "Style check" : forgeTab === "cast" ? "People & places" : forgeTab === "time" ? "Timeline" : forgeTab === "build" ? "Book Build" : forgeTab === "kit" ? "Publishing kit" : forgeTab === "voices" ? "Voices" : on ? "Series Forge" : E.ch && E.sc ? E.ch.title + " › " + E.sc.title : "";
    if (forgeTab === "check") guard(renderCheck)(); else if (forgeTab === "cast") guard(renderCast)(); else if (forgeTab === "time") guard(renderTimeline)(); else if (forgeTab === "build") guard(renderBuild)(); else if (forgeTab === "kit") guard(renderKit)(); else if (forgeTab === "voices") guard(renderVoices)(); else if (on) renderForge();
  }
  async function copyText(t) { try { await navigator.clipboard.writeText(t); toast("Copied. Paste it into the series' Claude Project chat."); } catch (e) { toast("Couldn't copy: select the text and copy it by hand."); } }
  function renderForge() {
    const book = E.book, s = Forge.STAGES.find(x => x.key === forgeTab), fv = $("#forgeview"); if (!s) return;
    const light = isLight(book), ctx = Forge.context(book), done = Forge.isDone(book, s.key), blocked = !light && !done && Forge.blockedBy(book, s.key), all = light || Forge.allTicked(book, s.key);
    const idx = Forge.STAGES.indexOf(s), next = Forge.STAGES[idx + 1];
    const linked = book.lampTitle && Lamp.state === "ready" && s.lamp;
    fv.innerHTML = `<div class="fv-head"><h2>${esc(s.label)}</h2><span class="muted small">Series Forge ${esc(s.forge)}</span>
        ${done ? `<span class="badge ok">Done ✓</span>` : Forge.current(book) === s.key ? `<span class="badge">You are here</span>` : ""}</div>
      ${blocked ? `<div class="card hint small">Not ready yet: <b>${esc(blocked.item[1])}</b> in ${esc(blocked.stage.label)} still needs an approve. You can still look ahead.</div>` : ""}
      ${light ? "" : `<p>${esc(s.intro)}</p>`}
      ${s.guide ? `<details class="card fguide" ${done || light ? "" : "open"}><summary><b>A quick guide</b></summary><div class="guide">${s.guide}</div>${rulesNote()}</details>` : ""}
      ${s.guide && Forge.rulesStale() ? rulesNote() : ""}
      ${!book.series ? `<p class="small muted">Tip: give the book a series and book number (Book tab, right) so the prompts name them.</p>` : ""}
      <div class="card fprompt"><div class="small muted">Paste into the series' Claude Project chat</div><pre id="fp">${esc(s.prompt(ctx))}</pre><button class="btn small" id="fpc">Copy</button></div>
      <h3>Checklist</h3><div class="fchecks">${s.items.map(([id, label, gate]) => `<label class="check fcheck ${gate && !light ? "gate" : ""}"><input type="checkbox" data-ck="${id}" ${Forge.checked(book, s.key, id) ? "checked" : ""}> <span>${esc(label)}</span>${gate && !light ? `<span class="badge">gate: approve</span>` : ""}</label>`).join("")}</div>
      ${done ? `<div class="card fdone"><b>${esc(s.label)} is done.</b>${linked ? " It's ticked in the Lamp Room too." : ""}${next ? ` Next: <a href="#" data-goft="${next.key}">${esc(next.label)}</a>.` : " That's the whole book."}<div class="row"><button class="btn small quiet" id="reopen">Reopen this stage</button></div></div>`
        : all ? `<div class="card fready"><b>${light && !Forge.allTicked(book, s.key) ? "Done with this stage?" : "Everything's ticked."}</b> Mark ${esc(s.label)} done${linked ? " here and in the Lamp Room's planner" : ""}${next ? `, then hand off to ${esc(next.label)}` : ""}.
          ${next ? `<div class="small muted" style="margin-top:8px">${esc(next.label)}'s prompt:</div><pre>${esc(next.prompt(ctx))}</pre>` : ""}
          <div class="row"><button class="btn primary" id="markdone">Mark ${esc(s.label)} done${next ? " and go to " + esc(next.label) : ""}</button>${next ? `<button class="btn small" id="nextcopy">Copy ${esc(next.label)}'s prompt</button>` : ""}</div></div>`
        : `<p class="small muted">When everything's ticked, this stage hands off to the next one${linked ? " and ticks it in the Lamp Room" : ""}.</p>`}`;
    $("#fpc").onclick = () => copyText(s.prompt(ctx));
    wireRules(fv, renderForge);
    $$("[data-ck]", fv).forEach(c => c.onchange = guard(async () => { const st = Forge.state(book); if (c.checked) st.checks[s.key + "." + c.dataset.ck] = true; else delete st.checks[s.key + "." + c.dataset.ck]; await Store.saveBook(book); renderRail(); renderForge(); }));
    $$("[data-goft]", fv).forEach(a => a.onclick = e => { e.preventDefault(); forgeTab = a.dataset.goft; renderRail(); showForge(); });
    $("#nextcopy") && ($("#nextcopy").onclick = () => copyText(next.prompt(ctx)));
    $("#markdone") && ($("#markdone").onclick = guard(async () => {
      const st = Forge.state(book), day = Store.today(); for (const x of Forge.STAGES.slice(0, idx + 1)) { if (!st.done[x.key]) st.doneAt[x.key] = day; st.done[x.key] = true; }
      await Store.saveBook(book);
      let lampMsg = "";
      if (book.lampTitle && s.lamp) { if (Lamp.state === "ready") { await Lamp.setStage(book.lampTitle, s.lamp, true); lampMsg = " Ticked in the Lamp Room too."; } else lampMsg = " Connect the Lamp Room in Settings to tick it there."; }
      toast(`${s.label} done.${lampMsg}`);
      if (next) forgeTab = next.key; renderRail(); showForge(); renderStats();
    }));
    $("#reopen") && ($("#reopen").onclick = guard(async () => {
      const st = Forge.state(book); for (const x of Forge.STAGES.slice(idx)) { delete st.done[x.key]; delete st.doneAt[x.key]; }
      await Store.saveBook(book);
      if (book.lampTitle && s.lamp && Lamp.state === "ready") await Lamp.setStage(book.lampTitle, s.lamp, false);
      toast(`${s.label} reopened.`); renderRail(); renderForge();
    }));
  }

  // ---------- reading the book's text for checks and cast ----------
  async function scenesOf(book, chapters) {
    const out = [];
    for (const c of chapters || book.chapters) for (const sc of c.scenes) {
      const md = E.sc && E.sc.id === sc.id && editorEl() ? Editor.htmlToMd(editorEl()) : (await Store.readScene(book, c, sc)).text;
      out.push({ id: sc.id, ch: c.title, chId: c.id, title: sc.title, md });
    }
    return out;
  }
  async function goFind(sceneId, phrases) {
    forgeTab = null; renderRail(); showForge();
    if (!E.sc || E.sc.id !== sceneId) await openScene(sceneId);
    const n = Checks.highlight(editorEl(), [].concat(phrases));
    if (!n) toast("Opened the scene; the exact spot may have changed since the check.");
  }

/* The Writing Desk — Shared helpers, dialogs, the open scene (saving, outside changes, conflicts) and routing. */
"use strict";
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const num = n => (n || 0).toLocaleString();
  const MOD = WDHelp.isPC() ? "Ctrl+" : "⌘";
  // the version this page loaded, from its own ?v= stamp; version.json says what's on the site now
  const VERSION = (document.currentScript && new URL(document.currentScript.src).searchParams.get("v")) || "dev";
  async function checkVersion() {
    if (VERSION === "dev" || $("#newver")) return;
    try {
      const r = await fetch("version.json?t=" + Date.now(), { cache: "no-store" }); if (!r.ok) return;
      const { v } = await r.json(); if (!v || v === VERSION) return;
      const c = document.createElement("button"); c.id = "newver"; c.className = "chip newver"; c.title = "A newer version of the Desk is on the site";
      c.textContent = "✦ New version · Reload"; c.onclick = async () => { try { await saveNow(); } catch (e) { } location.reload(); };
      const at = $("#savechip"); at ? at.before(c) : document.body.prepend(c);
    } catch (e) { }
  }
  setInterval(checkVersion, 15 * 60 * 1000); addEventListener("focus", () => checkVersion());
  // the date the store rules were checked, and a nudge once it's a year old
  function rulesNote() {
    const d = new Date(Forge.rulesChecked() + "T12:00:00").toLocaleDateString(undefined, { month: "long", year: "numeric" });
    return Forge.rulesStale()
      ? `<div class="card hint rules"><b>These store rules were last checked in ${d}, over a year ago.</b> Prices, fees and limits change. <button class="btn small" data-rulescopy>Copy a check-up prompt for Claude</button> <button class="btn small quiet" data-rulesok>I've checked: they're current</button></div>`
      : `<p class="small muted rules">Store rules last checked ${d}. <a href="#" data-rulescopy>Copy a check-up prompt for Claude</a> · <a href="#" data-rulesok>Mark checked today</a></p>`;
  }
  function wireRules(el, redraw) {
    $$("[data-rulescopy]", el).forEach(b => b.onclick = e => { e.preventDefault(); copyText(Forge.rulesPrompt()); });
    $$("[data-rulesok]", el).forEach(b => b.onclick = guard(async e => { e.preventDefault(); Store.settings.rulesChecked = Store.today(); await Store.saveSettings(); toast("Noted. Update anything that changed in the Kit and the guides' advice with Claude."); redraw && redraw(); }));
  }
  // a writer who asked for lighter guidance: the Forge keeps its checklists but drops the notes and gates
  const writerOf = book => (Store.settings.writers || []).find(w => w.name === book.writer) || null;
  const isLight = book => { const w = writerOf(book); return !!(w && w.light); };
  const main = $("#main");
  const THEMES = [["ledger", "Ledger — warm paper & brass (light)"], ["archive", "Archive — cool paper & ink (light)"], ["lamp", "Lamp — lamplit dark"], ["nocturne", "Nocturne — violet dark"], ["foundry", "Foundry — soot, smoke & whisky"], ["afterglow", "Afterglow — violet night & sunset neon"], ["velvet", "Velvet — wine, black velvet & rose gold"], ["signal", "Signal — hot pink & acid yellow on black"], ["phosphor", "Phosphor — green-screen terminal"], ["sanguine", "Sanguine — neon blood red, blackletter titles"]];

  function toast(m, ms) {
    const t = document.createElement("div"); t.className = "toast"; t.textContent = m; $("#toasts").appendChild(t);
    setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 600); }, ms || 3200);
  }
  const guard = fn => async (...a) => { try { return await fn(...a); } catch (e) { console.error(e); toast("Something went wrong: " + (e.message || e), 6000); } };
  function applyLook() {
    const S = Store.settings, html = document.documentElement;
    html.dataset.theme = S.theme || "ledger";
    html.style.setProperty("--wd-size", (S.textSize || 19) + "px");
  }
  // the bookshelf's wall: drawn wood panelling in the theme's colours, your own picture tinted by the theme, or plain
  let wallUrl = null;
  async function applyShelfWall(on) {
    const b = document.body, mode = Store.settings.shelfWall || "wood";
    b.classList.toggle("on-shelf", on); b.classList.toggle("wall-wood", on && mode === "wood"); b.classList.toggle("wall-photo", on && mode === "photo");
    if (on && mode === "photo") {
      if (!wallUrl) { try { const f = await (await Store.root.getFileHandle("shelf-wall.jpg")).getFile(); wallUrl = URL.createObjectURL(f); } catch (e) { } }
      b.style.setProperty("--wall-img", wallUrl ? `url("${wallUrl}")` : "none");
    }
  }
  function chip(id, text, cls) { const c = $("#" + id); c.textContent = text || ""; c.className = "chip" + (text ? "" : " hidden") + (cls ? " " + cls : ""); }

  // ---------- dialogs ----------
  let closeModal = null;
  function modal(inner, opts = {}) {
    const m = $("#modal"), d = $(".wd-dlg", m);
    d.className = "wd-dlg card" + (opts.wide ? " wide" : ""); d.innerHTML = inner; m.classList.remove("hidden");
    return new Promise(res => {
      closeModal = v => { m.classList.add("hidden"); d.innerHTML = ""; closeModal = null; res(v); };
      m.onmousedown = e => { if (e.target === m && !opts.sticky) closeModal(null); };
      $$("[data-close]", d).forEach(b => b.onclick = () => closeModal(b.dataset.close || null));
      opts.mount && opts.mount(d, closeModal);
      const f = $("[autofocus]", d); f && f.focus();
    });
  }
  const confirmBox = (msg, ok = "OK") => modal(`<p>${msg}</p><div class="row end"><button class="btn quiet" data-close>Cancel</button><button class="btn primary" data-close="yes">${esc(ok)}</button></div>`).then(v => v === "yes");
  function promptBox(title, value, ok = "Save") {
    return modal(`<h2>${esc(title)}</h2><form id="pf"><input id="pv" class="wide" value="${esc(value || "")}" autofocus><div class="row end"><button type="button" class="btn quiet" data-close>Cancel</button><button class="btn primary">${esc(ok)}</button></div></form>`,
      { mount: (d, close) => { const i = $("#pv", d); i.select(); $("#pf", d).onsubmit = e => { e.preventDefault(); close(i.value.trim() || null); }; } });
  }
  addEventListener("keydown", e => { if (e.key === "Escape" && closeModal && !$("#modal .wd-dlg[data-sticky]")) closeModal(null); });

  // a light Markdown reader for the reference shelf, seals and history
  function renderMd(md) {
    const lines = String(md || "").replace(/\r\n?/g, "\n").split("\n"); let out = "", para = [], list = null, table = [];
    const flush = () => {
      if (para.length) { out += "<p>" + Editor.inline(para.join("\n")) + "</p>"; para = []; }
      if (list) { out += "<ul>" + list.map(l => "<li>" + Editor.inline(l) + "</li>").join("") + "</ul>"; list = null; }
      if (table.length) { out += "<table>" + table.filter(r => !/^\s*\|?\s*:?-{2,}/.test(r)).map((r, i) => "<tr>" + r.replace(/^\s*\||\|\s*$/g, "").split("|").map(c => `<${i ? "td" : "th"}>${Editor.inline(c.trim())}</${i ? "td" : "th"}>`).join("") + "</tr>").join("") + "</table>"; table = []; }
    };
    for (const l of lines) {
      const h = l.match(/^(#{1,6})\s+(.*)$/), li = l.match(/^\s*[-*+]\s+(.*)$/);
      if (!l.trim()) { flush(); continue; }
      if (h) { flush(); out += `<h${Math.min(6, h[1].length + 2)}>${Editor.inline(h[2])}</h${Math.min(6, h[1].length + 2)}>`; continue; }
      if (/^\s*\|/.test(l)) { if (para.length || list) { const t = table; table = []; flush(); table = t; } table.push(l); continue; }
      if (li && !/^\s*\*\s*\*/.test(l)) { if (para.length || table.length) flush(); (list = list || []).push(li[1]); continue; }
      if (list || table.length) flush();
      para.push(l);
    }
    flush();
    return out || '<p class="muted">Empty.</p>';
  }

  // ---------- the writing session: one open scene ----------
  const E = { book: null, ch: null, sc: null, base: "", dirty: false, timer: 0, lastSnap: 0, busy: false, conflict: false };
  function editorEl() { return $("#ed"); }
  function setSaved(state) { chip("savechip", state === "saved" ? "Saved" : state === "saving" ? "Saving…" : state === "unsaved" ? "Unsaved" : "", state === "error" ? "err" : ""); }
  async function saveNow(force) {
    clearTimeout(E.timer);
    const ed = editorEl(); if (!E.sc || !ed || E.conflict) return;
    const md = Editor.htmlToMd(ed);
    if (md === E.base && !force) { E.dirty = false; setSaved("saved"); return; }
    if (E.busy) { E.timer = setTimeout(saveNow, 400); return; }
    E.busy = true; setSaved("saving");
    try {
      await Store.writeScene(E.book, E.ch, E.sc, md);
      E.base = md; E.dirty = false; setSaved("saved"); if (!SP.on) renderStats();
      if (Date.now() - E.lastSnap > 10 * 60 * 1000) { await Store.snapshot(E.book, E.sc, md, "autosave"); E.lastSnap = Date.now(); }
      refreshCounts();
    } catch (e) {
      if (e.conflict) { E.busy = false; await resolveConflict(md, e.theirs); return; }
      setSaved("error"); toast("Couldn't save: " + e.message, 6000);
    } finally { E.busy = false; }
  }
  function onType() { const ed = editorEl(); ed && Editor.tidy(ed); Checks.clear(); E.dirty = true; setSaved("unsaved"); clearTimeout(E.timer); E.timer = setTimeout(saveNow, 1200); }
  // Claude (or anyone) changed the open scene's file
  async function checkOutside() {
    if (!E.sc || E.conflict || E.busy || closeModal) return;
    const book = E.book, ch = E.ch, sc = E.sc;
    const m = await Store.peekScene(book, ch, sc);
    if (!Store.changedOutside(book, ch, sc, m) || E.sc !== sc) return;
    const ed = editorEl(); const mine = ed ? Editor.htmlToMd(ed) : E.base;
    if (mine === E.base) {
      await Store.snapshot(book, sc, E.base, "before outside change");
      const r = await Store.readScene(book, ch, sc);
      E.base = r.text; if (ed) ed.innerHTML = Editor.mdToHtml(r.text); E.dirty = false;
      await Store.writeScene(book, ch, sc, r.text, true).catch(() => { }); // refresh counts and markers
      refreshCounts(); renderBinder();
      toast(`“${sc.title}” was changed outside the Desk (Claude?). The page now shows that version; the old one is in History.`, 6000);
    } else {
      const theirs = (await Store.readScene(book, ch, sc)).text;
      Store._seen[Store.scenePath(book, ch, sc)] = 0; // keep it flagged until resolved
      await resolveConflict(mine, theirs);
    }
  }
  async function resolveConflict(mine, theirs) {
    const { book, ch, sc } = E; E.conflict = true;
    const pick = await modal(`<h2>This scene changed in two places</h2>
      <p>“${esc(sc.title)}” was changed outside the Desk (probably Claude) while you had unsaved changes here. Nothing is lost: whichever you choose, the other goes into the scene's History.</p>
      <div id="cmp" class="wd-cmp hidden"></div>
      <div class="row end"><button class="btn quiet" id="cmpb">Compare</button><button class="btn" data-close="theirs">Take the outside version</button><button class="btn primary" data-close="mine">Keep mine</button></div>`,
      { sticky: true, wide: true, mount: d => { d.dataset.sticky = 1; $("#cmpb", d).onclick = () => { const c = $("#cmp", d); c.classList.toggle("hidden"); c.innerHTML = Editor.diff(mine.trim(), theirs.trim()).map(([k, p]) => `<div class="df df${k === "=" ? "s" : k === "-" ? "m" : "t"}"><span>${k === "=" ? "" : k === "-" ? "Mine" : "Outside"}</span>${Editor.inline(p)}</div>`).join(""); }; } });
    try {
      if (pick === "theirs") {
        await Store.snapshot(book, sc, mine, "my version (conflict)");
        await Store.readScene(book, ch, sc);
        E.base = theirs; if (E.sc === sc && editorEl()) editorEl().innerHTML = Editor.mdToHtml(theirs);
        await Store.writeScene(book, ch, sc, theirs, true);
        toast("Took the outside version. Yours is in History.");
      } else {
        await Store.snapshot(book, sc, theirs, "outside version (conflict)");
        await Store.writeScene(book, ch, sc, mine, true); E.base = mine;
        toast("Kept yours. The outside version is in History.");
      }
      E.dirty = false; setSaved("saved"); refreshCounts(); renderBinder();
    } finally { E.conflict = false; }
  }
  setInterval(() => checkOutside().catch(e => console.warn(e)), 2500);
  addEventListener("focus", () => checkOutside().catch(() => { }));
  addEventListener("beforeunload", e => { if (E.dirty) { saveNow(); e.preventDefault(); e.returnValue = ""; } });
  async function leaveScene() { if (window.Dictation && Dictation.on) Dictation.stop(); if (E.sc && E.dirty) await saveNow(); }

  // ---------- routing ----------
  let route = {};
  async function go() {
    await leaveScene();
    const h = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
    route = { name: h[0] || "shelf", a: h[1], b: h[2] };
    $$("#nav a[data-r]").forEach(a => a.classList.toggle("on", a.dataset.r === route.name));
    document.body.classList.toggle("on-desk", route.name === "book");
    applyShelfWall(route.name === "shelf");
    if (route.name !== "book") { E.book = E.sc = E.ch = null; setSaved(""); }
    ({ shelf: viewShelf, new: viewNew, import: viewNew, title: viewTitle, settings: viewSettings, book: viewBook, series: viewSeries, help: viewHelp }[route.name] || viewShelf)();
  }
  addEventListener("hashchange", guard(go));

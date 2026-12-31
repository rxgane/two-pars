/* Two pars: try any match. Copyright 2026 Ram Ganeshan. All rights reserved.
   The DLS par and the roster-aware par at any stop in any covered Twenty20 chase.
   Data: data/index.js (match list) and data/cNN.js (match details). */
(function () {
  "use strict";
  const COL = { dls: "#2a78d6", ra: "#eb6834", score: "#52514e", ink: "#0b0b0b", ink2: "#52514e",
    muted: "#8f8f8a", grid: "#e6e5e1", band: "#f4f3ef" };
  const DIG = "0123456789abcdefghijklmnopqrstuvwxyz";
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September",
    "October", "November", "December"];
  const DEFAULT = { id: "1216522", over: 12 };
  const LIST_MAX = 60;
  const NS = "http://www.w3.org/2000/svg";
  const S = { all: [], byId: null, chunks: {}, waiting: {}, meta: null, m: null, stop: null, pending: null,
    g: "all", q: "", dis: false };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pos = (name) => (name.endsWith("s") ? `${name}'` : `${name}'s`);
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const fmtDate = (d) => `${+d.slice(8, 10)} ${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
  const shortDate = (d) => `${+d.slice(8, 10)} ${MONTHS[+d.slice(5, 7) - 1].slice(0, 3)} ${d.slice(0, 4)}`;
  const pct = (p) => (p < 0.005 ? "under 1%" : p > 0.995 ? "over 99%" : `${Math.round(100 * p)}%`);
  const oversText = (legal) => (legal % 6 ? `${Math.floor(legal / 6)}.${legal % 6}` : `${legal / 6}`);
  const framed = window.parent !== window;
  const narrow = () => !!window.matchMedia && window.matchMedia("(max-width: 560px)").matches;   // the phone layout
  if (framed) document.documentElement.classList.add("framed");

  function sv(tag, attrs, parent, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }

  function load(src) {
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onerror = () => { $("match").innerHTML = '<div class="loading">Could not load the match data.</div>'; };
    document.head.appendChild(s);
  }

  /* ---------------------------------------------------------------- data */
  window.parExplorerIndex = function (o) {
    S.all = o.matches.map((r) => {
      const m = { id: r[0], date: r[1], g: r[2], kind: r[3], ev: o.events[r[4]], t1: o.teams[r[5]], t2: o.teams[r[6]],
        s1: r[7], win: r[8], dis: r[9], chunk: r[10] };
      m.text = [m.date, fmtDate(m.date), m.t1, m.t2, m.ev, m.kind === "i" ? "international" : "league"].join(" ").toLowerCase();
      return m;
    });
    S.all.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    S.byId = new Map(S.all.map((m) => [m.id, m]));
    renderList();
    const h = parseHash();
    const meta = S.byId.get(h.id);
    if (meta) fold(false);
    open(meta || S.byId.get(DEFAULT.id), meta ? h.over : DEFAULT.over, false);
  };

  window.parExplorerChunk = function (k, list) {
    S.chunks[k] = new Map(list.map((x) => [x.id, x]));
    (S.waiting[k] || []).forEach((f) => f());
    delete S.waiting[k];
  };

  function withMatch(meta, cb) {
    const k = meta.chunk;
    if (S.chunks[k]) return cb(S.chunks[k].get(meta.id));
    if (!S.waiting[k]) {
      S.waiting[k] = [];
      load(`data/c${String(k).padStart(2, "0")}.js`);
    }
    S.waiting[k].push(() => cb(S.chunks[k].get(meta.id)));
  }

  function parseHash() {
    const p = new URLSearchParams(location.hash.slice(1));
    return { id: p.get("m"), over: p.get("o") };
  }

  function setHash() {
    if (history.replaceState) history.replaceState(null, "", `#m=${S.meta.id}&o=${S.stop}`);
  }

  /* ---------------------------------------------------------------- finder */
  function filtered() {
    const words = S.q.toLowerCase().split(/\s+/).filter(Boolean);
    return S.all.filter((m) => (S.g === "all" || m.g === S.g) && (!S.dis || m.dis) && words.every((w) => m.text.includes(w)));
  }

  function renderList() {
    const list = filtered();
    const ul = $("results");
    ul.innerHTML = "";
    list.slice(0, LIST_MAX).forEach((m) => {
      const li = document.createElement("li");
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.id = m.id;
      if (S.meta && S.meta.id === m.id) b.setAttribute("aria-current", "true");
      b.innerHTML = `<span class="date">${shortDate(m.date)}</span><span>` +
        `<span class="${m.win === 1 ? "won" : ""}">${esc(m.t1)} ${m.s1}</span> v ` +
        `<span class="${m.win === 2 ? "won" : ""}">${esc(m.t2)}</span>` +
        (m.dis ? ' <span class="dis">&#9670; pars disagree</span>' : "") +
        `<span class="ev">${esc(m.ev)}${m.g === "f" ? " · women" : ""}</span></span>`;
      b.addEventListener("click", () => open(m, null, true));
      li.appendChild(b);
      ul.appendChild(li);
    });
    const n = list.length;
    $("count").textContent = !n ? "No matches. Try another search."
      : n > LIST_MAX ? `Showing ${LIST_MAX} of ${n.toLocaleString()} matches, most recent first. Search to narrow the list.`
        : `${plural(n, "match").replace("matchs", "matches")}, most recent first. Winners in bold.`;
  }

  function markCurrent() {
    document.querySelectorAll("#results button").forEach((b) => {
      if (S.meta && b.dataset.id === S.meta.id) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    });
  }

  function setupFinder() {
    let t = null;
    $("q").addEventListener("input", (e) => {
      clearTimeout(t);
      t = setTimeout(() => { S.q = e.target.value; renderList(); }, 120);
    });
    document.querySelectorAll(".chips button").forEach((b) => b.addEventListener("click", () => {
      S.g = b.dataset.g;
      document.querySelectorAll(".chips button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      renderList();
    }));
    $("dis").addEventListener("change", (e) => { S.dis = e.target.checked; renderList(); });
    const surprise = () => {
      let pool = filtered().filter((m) => m.dis);
      if (!pool.length) pool = S.all.filter((m) => m.dis);
      const m = pool[Math.floor(Math.random() * pool.length)];
      const overs = [];
      for (let i = 0; i < 15; i++) if (m.dis & (1 << i)) overs.push(i + 5);
      open(m, overs[Math.floor(Math.random() * overs.length)], true);
    };
    $("surprise").addEventListener("click", surprise);
    $("surprise2").addEventListener("click", surprise);
    $("another").addEventListener("click", () => fold(!$("finder").classList.contains("open")));
  }

  /* Once a match is picked, a phone folds the finder to one row (the style sheet decides by width), so the
     result is on screen without scrolling. "Pick another match" opens the list again. */
  function fold(showList) {
    const b = $("another");
    const inList = $("finderbody").contains(document.activeElement);
    $("finder").classList.add("picked");
    $("finder").classList.toggle("open", showList);
    b.setAttribute("aria-expanded", String(showList));
    b.textContent = showList ? "Hide the list" : "Pick another match";
    if (inList && !showList && narrow()) b.focus({ preventScroll: true });   // the list just left the screen: keep the focus near it
  }

  /* ---------------------------------------------------------------- match */
  function open(meta, over, picked) {
    if (!meta) return;
    S.pending = meta.id;
    withMatch(meta, (m) => {
      if (S.pending !== meta.id || !m) return;
      S.meta = meta;
      S.m = m;
      const avail = m.o.map((r) => r[0]);
      let o = over != null && avail.includes(+over) ? +over : null;
      if (o == null) {
        const d = avail.filter((v) => meta.dis & (1 << (v - 5)));
        o = d.length ? d[0] : avail.includes(12) ? 12 : avail[Math.floor(avail.length / 2)];
      }
      S.stop = o;
      if (picked) fold(false);
      buildView();
      markCurrent();
      if (picked) reveal();
    });
  }

  /* Bring the result to the top of the screen: the match itself, or on a phone the folded finder just above it.
     In a frame, wait until the host page has fitted the frame to the new height. Until then this page can scroll
     inside the frame, and the result would land a little off. If the host is slow, go anyway, and go again once
     the frame is fitted. */
  const toResult = () => (narrow() ? $("findertop") : $("match")).scrollIntoView({ behavior: "smooth", block: "start" });
  const fitted = () => document.documentElement.scrollHeight <= window.innerHeight + 1;
  let again = 0;
  function reveal() {
    let tries = 0;
    const wait = () => {
      if (!framed || fitted()) return toResult();
      if (++tries <= 10) return setTimeout(wait, 25);
      again = Date.now() + 3000;
      toResult();
    };
    again = 0;
    wait();
  }

  function buildView() {
    const m = S.m;
    const first = m.o[0][0], last = m.o[m.o.length - 1][0];
    // The style sheet shows these in the order scores, verdicts, stop control; a phone puts the stop control second.
    $("match").innerHTML =
      '<div class="sb sb-top" id="sbtop"></div>' +
      '<div class="stop"><div class="stop-in"><label for="stop">Rain stops play after <span id="stopv"></span> overs</label>' +
      `<input type="range" id="stop" min="${first}" max="${last}" step="1" value="${S.stop}"${first === last ? " disabled" : ""}></div></div>` +
      '<div class="sb sb-rest" id="sbrest"></div>' +
      '<div class="hint">Drag the slider, or <span class="click">click</span><span class="tap">tap</span> either chart. ' +
      '&#9670; marks the overs at which the two pars name different winners.</div>' +
      '<div class="chart" id="worm"><h2>Two pars, one chase</h2><p class="sub" id="wormsub"></p>' +
      `<div class="legend"><span><i style="background:${COL.ra}"></i>Roster-aware par</span>` +
      `<span><i style="background:${COL.dls}"></i>DLS par</span><span><i style="background:${COL.score}"></i>Score</span>` +
      `<span><i class="dot" style="background:${COL.score}"></i>Wicket</span><span><i class="dia"></i>Pars name different winners</span></div>` +
      '<div class="plot"></div><div class="tip"></div></div>' +
      '<div class="chart" id="win"><h2 id="wintitle"></h2><p class="sub">Roster-aware model, at the end of each over from the fifth</p>' +
      '<div class="plot"></div><div class="tip"></div></div>';
    $("stop").addEventListener("input", (e) => setStop(+e.target.value));
    update();
  }

  function setStop(o) {
    if (!S.m.o.some((r) => r[0] === o)) return;
    S.stop = o;
    $("stop").value = o;
    update();
  }

  function rowAt(o) { return S.m.o.find((r) => r[0] === o); }

  function calls(r) {
    const runs = r[2], dls = r[3], par = r[4], pw = r[5], pt = r[6];
    const dlsInt = Math.floor(dls + 1e-9);
    return { dlsInt, dls: runs > dlsInt ? 2 : runs === dlsInt ? 0 : 1, ra: pw > 1 - pw - pt ? 2 : 1, raPar: Math.round(par) };
  }

  function update() {
    const r = rowAt(S.stop);
    $("stopv").textContent = S.stop;
    scoreboard(r);
    $("wormsub").textContent = `${S.meta.t2} chasing ${pos(S.meta.t1)} ${S.meta.s1}; pars at the end of each over from the fifth`;
    $("wintitle").textContent = `${pos(S.meta.t2)} chance of winning, over by over`;
    drawCharts();
    setHash();
  }

  function scoreboard(r) {
    const meta = S.meta, m = S.m;
    const [over, wk, runs, , par, pw] = r;
    const c = calls(r);
    const need = meta.s1 + 1 - runs, balls = (20 - over) * 6;
    const s1 = m.s1;
    const s1Score = s1[1] >= 10 ? `${s1[0]} all out` : `${s1[0]}/${s1[1]}`;
    const s1Overs = s1[2] >= 120 ? "20 overs" : `${oversText(s1[2])} overs`;
    const bat = [];
    for (let i = 7; i + 2 < r.length; i += 3) bat.push(`${esc(m.pl[r[i]])} ${r[i + 1]}* (${r[i + 2]})`);
    bat.push(`needed ${need} from ${balls} balls`);
    const where = m.city || m.venue;
    const head = [meta.ev + (m.stage ? ` · ${m.stage}` : ""), where, fmtDate(meta.date)].filter(Boolean).map(esc).join(" · ");
    const dlsMargin = c.dls === 2 ? `${plural(runs - c.dlsInt, "run")} ahead` : c.dls === 0 ? "level with par" : `${plural(c.dlsInt - runs, "run")} short`;
    const dlsVerdict = c.dls === 2 ? `${meta.t2} win` : c.dls === 0 ? "Tie" : `${meta.t1} win`;
    const d = runs - c.raPar;
    const raMargin = d > 0 ? `${plural(d, "run")} ahead` : d < 0 ? `${plural(-d, "run")} short`
      : runs > par ? "less than a run ahead" : "less than a run short";
    const raVerdict = c.ra === 2 ? `${meta.t2} win` : `${meta.t1} win`;
    const panel = (cls, lab, num, mar, ver, gl) =>
      `<div class="sb-par ${cls}"><div class="lab">${lab}</div><div class="body"><div class="num">${num}</div>` +
      `<div><div class="mar">${esc(mar)}</div><div class="ver">${esc(ver)}</div></div></div><div class="gl">${esc(gl)}</div></div>`;
    $("sbtop").innerHTML =
      `<div class="sb-head">${head}</div>` +
      `<div class="sb-row"><span class="sb-team">${esc(meta.t1)}</span><span class="sb-score">${s1Score}</span><span class="sb-ov">${s1Overs}</span></div>` +
      `<div class="sb-row"><span class="sb-team">${esc(meta.t2)}</span><span class="sb-score">${runs}/${wk}</span><span class="sb-ov">${over} overs</span></div>` +
      `<div class="sb-bat">${bat.join("&nbsp;&nbsp;·&nbsp;&nbsp;")}</div>`;
    $("sbrest").innerHTML =
      `<div class="sb-banner">Suppose rain ended play after ${over} overs</div>` +
      `<div class="sb-pars">` +
      panel("dls", "DLS PAR", c.dlsInt, dlsMargin, dlsVerdict, `the score that keeps pace with ${meta.t1}`) +
      panel("ra", "ROSTER-AWARE PAR", c.raPar, raMargin, raVerdict, "the score that gives an even chance of winning") +
      `</div>` +
      `<div class="sb-foot">${esc(pos(meta.t2))} chance of winning had play continued: ${pct(pw)}</div>` +
      `<div class="sb-what">What happened: ${esc(m.res)}</div>`;
  }

  /* ---------------------------------------------------------------- charts */
  function niceStep(v) {
    for (const s of [10, 20, 25, 40, 50]) if (v / s <= 8) return s;
    return 100;
  }

  function scorePoints() {
    const pts = [[0, 0]], at = [];
    let cum = 0;
    S.m.b.forEach((s, k) => {
      at[k] = [];
      for (let j = 0; j < s.length; j++) {
        cum += DIG.indexOf(s[j]);
        const p = [k + (j + 1) / s.length, cum];
        pts.push(p);
        at[k][j] = p;
      }
    });
    const wk = S.m.w.map(([k, j]) => at[k] && at[k][j]).filter(Boolean);
    return { pts, wk, final: cum };
  }

  function frame(box, H, ymax, step, fmt) {
    const W = Math.max(300, box.clientWidth || 700);
    const pad = { l: 44, r: 16, t: 26, b: 40 };
    const x = (v) => pad.l + (v / 20) * (W - pad.l - pad.r);
    const y = (v) => H - pad.b - (v / ymax) * (H - pad.t - pad.b);
    const svg = sv("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}` });
    sv("rect", { x: x(0), y: pad.t, width: x(5) - x(0), height: H - pad.t - pad.b, fill: COL.band }, svg);
    for (let v = 0; v <= ymax + 1e-9; v += step) {
      sv("line", { x1: x(0), x2: x(20), y1: y(v), y2: y(v), stroke: COL.grid, "stroke-width": 1 }, svg);
      sv("text", { x: pad.l - 7, y: y(v) + 4, "text-anchor": "end", "font-size": 11.5, fill: COL.ink2 }, svg, fmt(v));
    }
    sv("line", { x1: x(0), x2: x(20), y1: y(0), y2: y(0), stroke: COL.muted, "stroke-width": 1 }, svg);
    const xs = W < 520 ? 5 : 2;
    for (let v = 0; v <= 20; v += xs) sv("text", { x: x(v), y: H - pad.b + 24, "text-anchor": "middle", "font-size": 11.5, fill: COL.ink2 }, svg, v);
    sv("text", { x: (x(0) + x(20)) / 2, y: H - 2, "text-anchor": "middle", "font-size": 12, fill: COL.ink2 }, svg, "Overs");
    S.m.o.forEach((r) => {
      const c = calls(r);
      if (c.dls !== c.ra) {
        const cx = x(r[0]), cy = y(0) + 8;
        sv("path", { d: `M${cx},${cy - 4}L${cx + 4},${cy}L${cx},${cy + 4}L${cx - 4},${cy}Z`, fill: COL.ink2 }, svg);
      }
    });
    return { svg, x, y, W, H, pad };
  }

  function path(svg, pts, x, y, color, width) {
    if (pts.length < 2) return;
    sv("path", { d: pts.map((p, i) => `${i ? "L" : "M"}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join(""),
      fill: "none", stroke: color, "stroke-width": width, "stroke-linejoin": "round", "stroke-linecap": "round" }, svg);
  }

  function stopLine(f, label) {
    const xs = f.x(S.stop);
    sv("line", { x1: xs, x2: xs, y1: f.pad.t, y2: f.H - f.pad.b, stroke: COL.ink2, "stroke-width": 1, "stroke-dasharray": "3 3" }, f.svg);
    const anchor = xs > f.W - 90 ? "end" : xs < 90 ? "start" : "middle";
    sv("text", { x: xs, y: f.pad.t - 9, "text-anchor": anchor, "font-size": 12, fill: COL.ink, "font-weight": 600 }, f.svg, label);
  }

  function dot(svg, cx, cy, color, r, hollow) {
    sv("circle", { cx, cy, r, fill: hollow ? "#fff" : color, stroke: hollow ? color : "#fff", "stroke-width": hollow ? 2.2 : 1.5 }, svg);
  }

  function interact(f, box, tipHtml) {
    const tip = box.querySelector(".tip");
    const hair = sv("line", { y1: f.pad.t, y2: f.H - f.pad.b, stroke: COL.muted, "stroke-width": 1, visibility: "hidden" }, f.svg);
    const hit = sv("rect", { x: f.x(0), y: 0, width: f.x(20) - f.x(0), height: f.H, fill: "transparent", style: "cursor:pointer" }, f.svg);
    const overAt = (evt) => {
      const rect = f.svg.getBoundingClientRect();
      const v = ((evt.clientX - rect.left) * (f.W / rect.width) - f.pad.l) / (f.x(20) - f.pad.l) * 20;
      const avail = S.m.o.map((r) => r[0]);
      return avail.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), avail[0]);
    };
    hit.addEventListener("mousemove", (evt) => {
      const o = overAt(evt), r = rowAt(o);
      hair.setAttribute("x1", f.x(o));
      hair.setAttribute("x2", f.x(o));
      hair.setAttribute("visibility", "visible");
      tip.innerHTML = tipHtml(r);
      tip.style.display = "block";
      const rect = f.svg.getBoundingClientRect(), bx = box.getBoundingClientRect();
      const px = rect.left - bx.left + f.x(o) * (rect.width / f.W);
      const left = px + 14 + tip.offsetWidth > box.clientWidth ? px - 14 - tip.offsetWidth : px + 14;
      tip.style.left = `${left}px`;
      tip.style.top = `${rect.top - bx.top + 30}px`;
    });
    hit.addEventListener("mouseleave", () => { tip.style.display = "none"; hair.setAttribute("visibility", "hidden"); });
    hit.addEventListener("click", (evt) => setStop(overAt(evt)));
  }

  function tipHtml(r) {
    const c = calls(r);
    return `<b>After ${r[0]} overs: ${r[2]}/${r[1]}</b><br>` +
      `<span class="k" style="background:${COL.ra}"></span>Roster-aware par ${r[4].toFixed(1)}<br>` +
      `<span class="k" style="background:${COL.dls}"></span>DLS par ${r[3].toFixed(1)}<br>` +
      `${esc(pos(S.meta.t2))} chance: ${pct(r[5])}` + (c.dls !== c.ra ? "<br>&#9670; the pars name different winners" : "");
  }

  function drawWorm() {
    const box = $("worm"), plot = box.querySelector(".plot");
    const sc = scorePoints();
    const top = Math.max(S.meta.s1 + 1, sc.final, ...S.m.o.map((r) => Math.max(r[3], r[4])));
    const step = niceStep(top), ymax = Math.ceil(top / step) * step;
    const W = Math.max(300, plot.clientWidth || 700);
    const f = frame(plot, Math.round(Math.max(240, Math.min(340, W * 0.5))), ymax, step, (v) => v);
    const narrow = f.W < 520;
    sv("text", { x: (f.x(0) + f.x(5)) / 2, y: f.pad.t + 15, "text-anchor": "middle", "font-size": 11, fill: COL.muted }, f.svg, narrow ? "No result" : "No result before");
    sv("text", { x: (f.x(0) + f.x(5)) / 2, y: f.pad.t + 29, "text-anchor": "middle", "font-size": 11, fill: COL.muted }, f.svg, narrow ? "before 5" : "5 overs");
    sv("text", { x: f.pad.l - 7, y: f.pad.t - 9, "text-anchor": "end", "font-size": 12, fill: COL.ink2 }, f.svg, "Runs");
    path(f.svg, S.m.o.map((r) => [r[0], r[3]]), f.x, f.y, COL.dls, 2);
    path(f.svg, S.m.o.map((r) => [r[0], r[4]]), f.x, f.y, COL.ra, 2);
    path(f.svg, sc.pts, f.x, f.y, COL.score, 2);
    sc.wk.forEach((p) => dot(f.svg, f.x(p[0]), f.y(p[1]), COL.score, 4, false));
    stopLine(f, `Rain after ${S.stop} overs`);
    const r = rowAt(S.stop);
    dot(f.svg, f.x(S.stop), f.y(r[3]), COL.dls, 4.5, true);
    dot(f.svg, f.x(S.stop), f.y(r[4]), COL.ra, 4.5, true);
    dot(f.svg, f.x(S.stop), f.y(r[2]), COL.score, 4.5, true);
    interact(f, box, tipHtml);
    f.svg.setAttribute("role", "img");
    f.svg.setAttribute("aria-label", `Score and both pars for ${pos(S.meta.t2)} chase; after ${S.stop} overs the score is ${r[2]}, the DLS par ${r[3].toFixed(1)} and the roster-aware par ${r[4].toFixed(1)}.`);
    plot.innerHTML = "";
    plot.appendChild(f.svg);
  }

  function drawWin() {
    const box = $("win"), plot = box.querySelector(".plot");
    const W = Math.max(300, plot.clientWidth || 700);
    const f = frame(plot, Math.round(Math.max(200, Math.min(270, W * 0.38))), 100, 25, (v) => `${v}%`);
    sv("line", { x1: f.x(0), x2: f.x(20), y1: f.y(50), y2: f.y(50), stroke: COL.muted, "stroke-width": 1.2, "stroke-dasharray": "5 4" }, f.svg);
    sv("text", { x: f.x(0) + 6, y: f.y(50) - 6, "font-size": 11, fill: COL.ink2 }, f.svg, "Even contest");
    sv("text", { x: f.x(0) + 6, y: f.y(100) + 14, "font-size": 11, fill: COL.ink2 }, f.svg, `${S.meta.t2} more likely to win`);
    sv("text", { x: f.x(0) + 6, y: f.y(0) - 7, "font-size": 11, fill: COL.ink2 }, f.svg, `${S.meta.t1} more likely to win`);
    const pts = S.m.o.map((r) => [r[0], 100 * r[5]]);
    path(f.svg, pts, f.x, f.y, COL.ra, 2);
    pts.forEach((p) => sv("circle", { cx: f.x(p[0]), cy: f.y(p[1]), r: 2.6, fill: COL.ra }, f.svg));
    stopLine(f, `Rain after ${S.stop} overs`);
    const r = rowAt(S.stop);
    dot(f.svg, f.x(S.stop), f.y(100 * r[5]), COL.ra, 5, true);
    const lx = f.x(S.stop) + (f.x(S.stop) > f.W - 70 ? -9 : 9);
    sv("text", { x: lx, y: f.y(100 * r[5]) + (r[5] > 0.85 ? 16 : -9), "text-anchor": f.x(S.stop) > f.W - 70 ? "end" : "start",
      "font-size": 12.5, "font-weight": 600, fill: COL.ink }, f.svg, pct(r[5]));
    interact(f, box, tipHtml);
    f.svg.setAttribute("role", "img");
    f.svg.setAttribute("aria-label", `${pos(S.meta.t2)} chance of winning at the end of each over; ${pct(r[5])} after ${S.stop} overs.`);
    plot.innerHTML = "";
    plot.appendChild(f.svg);
  }

  function drawCharts() {
    if (!S.m || !$("worm")) return;
    drawWorm();
    drawWin();
  }

  let rt = null;
  window.addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(drawCharts, 150);
    if (again && fitted()) {   // the frame now fits: finish the scroll to the result
      const due = Date.now() < again;
      again = 0;
      if (due) toResult();
    }
  });
  if (framed && "ResizeObserver" in window) {   // framed in another page: report the height
    new ResizeObserver(() => window.parent.postMessage(
      { twoParsHeight: Math.ceil(document.body.getBoundingClientRect().height) }, "*")).observe(document.body);
  }
  setupFinder();
  load("data/index.js");
})();

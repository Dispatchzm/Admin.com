import { SITE_URL } from "./admin-config.js";
import { DEMO, MON, esc, fmtK, todayStr, fmtDate, DEFAULT_SETTINGS, commissionPct, maxK, nextId, seedFromStatic, createStore, pad } from "./admin-core.js";

const $ = (s, r = document) => r.querySelector(s);
const PER = 8;
let store, me = null, seeded = false, settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
const S = { loads: [], trucks: [], news: [], revenue: [], contacts: {}, users: [] };
let agentText = "", agentResult = null, agentBusy = false;
const F = {};            // filters per view
let route = "home", homeRange = "30", revRange = "30", keepLayer = false;

/* ---------------- icons ---------------- */
const IC = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
  box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  news: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>',
  truck: '<path d="M2 6h11v9H2zM13 9h4l3 3v3h-7z"/><circle cx="6.5" cy="17.5" r="2"/><circle cx="16.5" cy="17.5" r="2"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
  arrow: '<path d="M9 5l7 7-7 7"/>',
  bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  pin: '<path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
  img: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 9"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 3-6 6.5-6s6 2 6.5 6M16 5a3.5 3.5 0 0 1 0 7M18 14c2.5.5 3.5 2.5 3.5 6"/>',
  bot: '<rect x="4" y="8" width="16" height="11" rx="3"/><path d="M12 8V5"/><circle cx="12" cy="4" r="1"/><path d="M9 13h.01M15 13h.01M9.5 16.2h5"/>'
};
const svg = (n, sw) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + (sw || 2) + '" stroke-linecap="round" stroke-linejoin="round">' + IC[n] + '</svg>';
const NAV = [["home", "Home", "home"], ["local", "Local Loads", "box"], ["outside", "Outside Loads", "globe"], ["agent", "Loads Agent", "bot"], ["news", "News", "news"], ["trucks", "Trucks Source", "truck"], ["users", "Users", "users"], ["revenue", "Revenue", "chart"], ["settings", "Settings", "gear"]];

/* ---------------- tiny helpers ---------------- */
function toast(msg, bad) { const t = document.createElement("div"); t.className = "toast" + (bad ? " bad" : ""); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 3200); }
const uniq = a => [...new Set(a.filter(Boolean))].sort();
const opt = (list, cur, first) => '<option value="">' + esc(first) + '</option>' + list.map(v => { const [val, lab] = Array.isArray(v) ? v : [v, v]; return '<option value="' + esc(val) + '"' + (val === cur ? " selected" : "") + '>' + esc(lab) + '</option>'; }).join("");
const norm = s => String(s || "").toLowerCase();
const truckLabel = l => l.tonnes ? l.tonnes + " Ton" : (l.truck || "-");
const LS = { Active: "ok", Pending: "pend", Completed: "done", Draft: "draft" };
const LABEL = { Active: "Available", Pending: "Pending", Completed: "Taken", Draft: "Draft" };
const lbl = s => LABEL[s] || s;
const LOAD_STATUS = [["Active", "Available"], ["Pending", "Pending"], ["Completed", "Taken"], ["Draft", "Draft (hidden)"]];
/* ---- bulk selection ---- */
const SEL = {};
const selSet = k => SEL[k] || (SEL[k] = new Set());
const BULK_LOAD = [["Active", "Available (live on website)"], ["Pending", "Pending"], ["Completed", "Taken"], ["Draft", "Draft (hide from website)"]];
const BULK = {
  local: { col: "loads", noun: "load", options: BULK_LOAD }, outside: { col: "loads", noun: "load", options: BULK_LOAD },
  trucks: { col: "trucks", noun: "truck", options: [["Available", "Available"], ["Trucks wanted", "Trucks wanted"], ["On Route", "On route"], ["Unavailable", "Unavailable"], ["Hidden", "Hidden (hide from website)"]] },
  news: { col: "news", noun: "article", options: [["Published", "Published (live)"], ["Draft", "Draft (hide)"]] },
  revenue: { col: "revenue", noun: "entry", options: null },
  agent: { col: "loads", noun: "load", queue: true }
};
const TS = { Available: "ok", "Trucks wanted": "ok", "On Route": "pend", Unavailable: "done", Hidden: "draft" };
const NS = { Published: "ok", Draft: "done" };
const pill = (cls, t) => '<span class="pillx ' + cls + '">' + esc(t) + '</span>';
const CATS = [["#ece8ff", "#6a4be0"], ["#e3ecff", "#1d5cf5"], ["#ffeede", "#d9650f"], ["#e0f6e8", "#1c9a55"], ["#ffe8f1", "#d6336c"]];
const catPill = c => { let h = 0; for (const ch of String(c || "")) h = (h * 31 + ch.charCodeAt(0)) % CATS.length; const [bg, fg] = CATS[h]; return '<span class="catx" style="background:' + bg + ';color:' + fg + '">' + esc(c || "-") + '</span>'; };
const SRC = { commission_local: "Commission: local load", commission_outside: "Commission: outside load", listing_fee: "Truck listing fee", other: "Other income" };
const inLastDays = (d, n) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ""); if (!m) return false; const t = Date.UTC(+m[1], +m[2] - 1, +m[3]), now = new Date(), t0 = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()); return t0 - t >= 0 && t0 - t <= n * 864e5; };
const newWeek = (list, f) => list.filter(x => inLastDays(x[f], 7)).length;
const delta = n => n > 0 ? '<em>+' + n + '</em>' : "";

/* ---------------- revenue maths ---------------- */
const U = (y, m, d) => Date.UTC(y, m, d);
const ymdU = t => { const d = new Date(t); return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1, 2) + "-" + pad(d.getUTCDate(), 2); };
const parseU = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ""); return m ? U(+m[1], +m[2] - 1, +m[3]) : NaN; };
function revCompute(range) {
  const now = new Date(), end = U(now.getFullYear(), now.getMonth(), now.getDate());
  let pts = [], cur = 0, prev = 0;
  const sumBetween = (a, b) => S.revenue.reduce((s, r) => { const t = parseU(r.date); return t >= a && t <= b ? s + (+r.amount || 0) : s; }, 0);
  if (range === "365") {
    const base = now.getFullYear() * 12 + now.getMonth();
    for (let i = 11; i >= 0; i--) {
      const idx = base - i, y = Math.floor(idx / 12), m = idx % 12;
      const v = sumBetween(U(y, m, 1), U(y, m + 1, 0));
      pts.push({ label: MON[m] + (m === 0 ? " " + String(y).slice(2) : ""), full: MON[m] + " " + y, value: v }); cur += v;
    }
    const s0 = base - 23; prev = sumBetween(U(Math.floor(s0 / 12), s0 % 12, 1), U(Math.floor((base - 12) / 12), (base - 12) % 12 + 1, 0));
  } else {
    const step = range === "90" ? 7 : 1, n = range === "90" ? 13 : +range, start = end - (n * step - 1) * 864e5;
    for (let i = 0; i < n; i++) {
      const a = start + i * step * 864e5, b = a + (step - 1) * 864e5, v = sumBetween(a, b), d = new Date(b);
      pts.push({ label: d.getUTCDate() + " " + MON[d.getUTCMonth()], full: (step > 1 ? "Week ending " : "") + d.getUTCDate() + " " + MON[d.getUTCMonth()] + " " + d.getUTCFullYear(), value: v }); cur += v;
    }
    prev = sumBetween(start - n * step * 864e5, start - 864e5);
  }
  return { pts, cur, prev, change: prev > 0 ? (cur - prev) / prev * 100 : null };
}
const chg = c => c == null ? "" : '<em class="' + (c < 0 ? "dn" : "") + '">' + (c >= 0 ? "&#8593; +" : "&#8595; ") + c.toFixed(0) + "% vs previous period</em>";
const RANGES = [["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 3 months"], ["365", "Last 12 months"]];

/* ---------------- chart (SVG) ---------------- */
const CW = 720, CH = 250, PL = 54, PR = 16, PT = 16, PB = 34;
function niceMax(v) { const p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; }
const kfmt = v => v >= 1000 ? "K" + +(v / 1000).toFixed(1) + "k" : "K" + Math.round(v);
function smoothPath(P) {
  let d = "M" + P[0][0] + " " + P[0][1];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
    d += " C" + (p1[0] + (p2[0] - p0[0]) / 6) + " " + (p1[1] + (p2[1] - p0[1]) / 6) + " " + (p2[0] - (p3[0] - p1[0]) / 6) + " " + (p2[1] - (p3[1] - p1[1]) / 6) + " " + p2[0] + " " + p2[1];
  }
  return d;
}
function chartHTML(pts, dark) {
  const n = pts.length, max = niceMax(Math.max(1, ...pts.map(p => p.value)));
  const x = i => PL + (n > 1 ? i * (CW - PL - PR) / (n - 1) : (CW - PL - PR) / 2), y = v => PT + (CH - PT - PB) * (1 - v / max);
  const grid = dark ? "rgba(255,255,255,.12)" : "#e6eaf3", txt = dark ? "#9fb0e0" : "#6b7794", line = dark ? "#4d86ff" : "#1d5cf5";
  let g = "";
  for (let t = 0; t <= 4; t++) { const v = max * t / 4, yy = y(v); g += '<line x1="' + PL + '" x2="' + (CW - PR) + '" y1="' + yy + '" y2="' + yy + '" stroke="' + grid + '"/><text x="' + (PL - 8) + '" y="' + (yy + 4) + '" text-anchor="end" font-size="12" fill="' + txt + '">' + kfmt(v) + '</text>'; }
  const every = Math.max(1, Math.ceil(n / 6)); let xl = "";
  pts.forEach((p, i) => { if (i % every === 0 || i === n - 1) xl += '<text x="' + x(i) + '" y="' + (CH - 10) + '" text-anchor="middle" font-size="12" fill="' + txt + '">' + esc(p.label) + '</text>'; });
  const P = pts.map((p, i) => [x(i), y(p.value)]);
  const path = n > 1 ? smoothPath(P) : "M" + P[0][0] + " " + P[0][1];
  const area = n > 1 ? path + " L" + P[n - 1][0] + " " + (CH - PB) + " L" + P[0][0] + " " + (CH - PB) + " Z" : "";
  const dots = n <= 14 ? P.map(p => '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4" fill="' + line + '" stroke="' + (dark ? "#0c1a44" : "#fff") + '" stroke-width="2"/>').join("") : "";
  return '<div class="chart"><svg viewBox="0 0 ' + CW + " " + CH + '" role="img" aria-label="Revenue chart">' + g + xl +
    '<defs><linearGradient id="ar' + (dark ? "d" : "l") + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + line + '" stop-opacity=".35"/><stop offset="1" stop-color="' + line + '" stop-opacity="0"/></linearGradient></defs>' +
    (area ? '<path d="' + area + '" fill="url(#ar' + (dark ? "d" : "l") + ')"/>' : "") +
    '<path d="' + path + '" fill="none" stroke="' + line + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' + dots +
    '<circle class="hot" r="6" fill="' + line + '" stroke="#fff" stroke-width="2.5" style="display:none"/></svg><div class="tip" style="display:none"></div></div>';
}
function wireChart(box, pts) {
  const svgEl = box.querySelector("svg"), tip = box.querySelector(".tip"), hot = box.querySelector(".hot"), n = pts.length;
  if (!svgEl) return;
  const max = niceMax(Math.max(1, ...pts.map(p => p.value)));
  const show = e => {
    const r = svgEl.getBoundingClientRect(), sx = (e.clientX - r.left) / r.width * CW;
    let i = n > 1 ? Math.round((sx - PL) / ((CW - PL - PR) / (n - 1))) : 0; i = Math.max(0, Math.min(n - 1, i));
    const px = PL + (n > 1 ? i * (CW - PL - PR) / (n - 1) : (CW - PL - PR) / 2), py = PT + (CH - PT - PB) * (1 - pts[i].value / max);
    hot.setAttribute("cx", px); hot.setAttribute("cy", py); hot.style.display = "";
    tip.innerHTML = fmtK(pts[i].value) + "<small>" + esc(pts[i].full) + "</small>"; tip.style.display = "";
    tip.style.left = (px / CW * r.width) + "px"; tip.style.top = (py / CH * r.height) + "px";
  };
  svgEl.addEventListener("pointermove", show); svgEl.addEventListener("pointerdown", show);
  svgEl.addEventListener("pointerleave", () => { hot.style.display = "none"; tip.style.display = "none"; });
}

/* ---------------- shared UI pieces ---------------- */
function hero(o) {
  return '<section class="hero' + (o.dark ? " dark" : "") + '">' + (o.tag ? '<span class="tag">' + esc(o.tag) + '</span>' : "") + '<h1>' + o.title + '</h1><p>' + esc(o.sub) + '</p>' +
    (o.cta ? '<button class="btn cta" data-act="' + o.act + '">' + svg(o.icon || "plus", 2.6) + esc(o.cta) + '</button>' : "") + '</section>';
}
function pager(total, page) {
  const pages = Math.max(1, Math.ceil(total / PER)); let b = '<button data-page="' + (page - 1) + '"' + (page <= 1 ? " disabled" : "") + ' aria-label="Previous">&lsaquo;</button>';
  for (let i = 1; i <= pages; i++) b += '<button data-page="' + i + '" class="' + (i === page ? "on" : "") + '">' + i + '</button>';
  b += '<button data-page="' + (page + 1) + '"' + (page >= pages ? " disabled" : "") + ' aria-label="Next">&rsaquo;</button>';
  const a = total ? (page - 1) * PER + 1 : 0, z = Math.min(total, page * PER);
  return '<div class="foot"><span>Showing <b>' + a + ' - ' + z + '</b> of <b>' + total + '</b></span><div class="pg">' + b + '</div></div>';
}
const actBtns = (col, id, pub) => '<td class="act">' + (pub ? '<button class="ib pub" data-act="publish" data-id="' + esc(id) + '">' + svg("bolt") + 'Publish</button>' : "") + '<button class="ib" data-act="edit" data-col="' + col + '" data-id="' + esc(id) + '">' + svg("edit") + 'Edit</button><button class="ib del" data-act="del" data-col="' + col + '" data-id="' + esc(id) + '">' + svg("trash") + 'Delete</button></td>';
const cbox = (id, extra) => '<input type="checkbox" class="cb" data-sel="' + esc(id) + '"' + (selSet(route).has(id) ? " checked" : "") + ' aria-label="Select ' + esc(id) + '"' + (extra || "") + '>';
function bulkBar(ids, page) {
  const cfg = BULK[route]; if (!cfg) return "";
  const set = selSet(route); [...set].forEach(id => { if (!ids.includes(id)) set.delete(id); });      // only rows that still match the filters
  const n = set.size, pageIds = ids.slice((page - 1) * PER, page * PER), allPage = pageIds.length && pageIds.every(id => set.has(id));
  let h = "";
  if (n) {
    h += '<div class="bulk"><b>' + n + ' selected</b>';
    if (cfg.queue) h += '<button class="btn sm" data-act="bulk-publish">' + svg("bolt") + 'Publish selected</button>';
    else if (cfg.options) h += '<select id="bulkStatus" aria-label="Change status"><option value="">Change status to...</option>' + cfg.options.map(([v, l]) => '<option value="' + esc(v) + '">' + esc(l) + '</option>').join("") + '</select><button class="btn sm" data-act="bulk-apply">Apply</button>';
    h += '<button class="btn sm danger" data-act="bulk-del">' + svg("trash") + 'Delete</button><button class="ib" data-act="bulk-clear">Clear</button></div>';
  }
  if (allPage && ids.length > pageIds.length && n < ids.length) h += '<div class="bulkhint">All ' + pageIds.length + ' on this page are selected. <button class="lnkb" data-act="bulk-all">Select all ' + ids.length + '</button></div>';
  else if (n && n === ids.length && ids.length > pageIds.length) h += '<div class="bulkhint">All ' + ids.length + ' are selected.</div>';
  return h;
}
function tableBlock(heads, rows, total, page, emptyMsg, ids) {
  if (!total) return '<div class="bulkwrap"></div><div class="card"><div class="empty">' + esc(emptyMsg) + '</div></div>';
  ids = ids || []; const start = (page - 1) * PER, slice = rows.slice(start, page * PER);
  const hasSel = !!BULK[route], body = slice.map((r, i) => { const id = ids[start + i]; return !hasSel || id == null ? r : r.replace("<tr>", '<tr' + (selSet(route).has(id) ? ' class="sel"' : "") + '><td class="ck">' + cbox(id) + '</td>'); });
  return '<div class="bulkwrap">' + bulkBar(ids, page) + '</div><div class="card"><div class="tbl"><table><thead><tr>' + (hasSel ? '<th class="ck"><input type="checkbox" id="selAll" aria-label="Select all on this page"></th>' : "") +
    heads.map(h => '<th' + (h === "Actions" ? ' style="text-align:right"' : "") + '>' + h + '</th>').join("") + '</tr></thead><tbody>' + body.join("") + '</tbody></table></div>' + pager(total, page) + '</div>';
}
const currentIds = () => route === "local" || route === "outside" ? loadRows(route).map(x => x.id) : route === "trucks" ? truckRows().map(x => x.id) : route === "news" ? newsRows().map(x => x.id) : route === "revenue" ? revRows().map(x => x.id) : route === "agent" ? queue().map(x => x.id) : [];
function syncSel() {
  const ids = currentIds(), f = currentF() || {}, page = route === "agent" ? 1 : (f.page || 1), pageIds = route === "agent" ? ids : ids.slice((page - 1) * PER, page * PER), set = selSet(route);
  const wrap = $(".bulkwrap"); if (wrap) wrap.innerHTML = bulkBar(ids, page);
  const all = $("#selAll"); if (all) { const c = pageIds.filter(id => set.has(id)).length; all.checked = !!pageIds.length && c === pageIds.length; all.indeterminate = c > 0 && c < pageIds.length; }
  document.querySelectorAll("tbody tr").forEach(tr => { const cb = tr.querySelector(".cb"); if (cb) tr.classList.toggle("sel", cb.checked); });
  if (route === "agent") { const q = $("#queueArea"); if (q) q.innerHTML = queueBody(); }
}
/* ---------------- views ---------------- */
function viewHome() {
  const loc = S.loads.filter(l => l.region === "local"), out = S.loads.filter(l => l.region === "outside");
  const avail = S.trucks.filter(t => t.status === "Available");
  const nm = (me && (me.displayName || (me.email || "").split("@")[0])) || "Admin";
  const stat = (cls, ic, n, lab, d) => '<div class="card stat"><div class="bd ' + cls + '">' + svg(ic) + '</div><div><b>' + n + delta(d) + '</b><span>' + lab + '</span></div></div>';
  const qn = (to, ic, t, s) => '<a href="#/' + to + '"><span class="ic">' + svg(ic) + '</span><span><b>' + t + '</b><small>' + s + '</small></span><span class="go">' + svg("arrow", 3) + '</span></a>';
  return hero({ dark: true, title: "Welcome back, " + esc(nm) + " &#128075;", sub: "Manage your logistics platform with ease." }) +
    '<div class="stats five">' + stat("b", "box", loc.length, "Local Loads", newWeek(loc, "posted")) + stat("p", "globe", out.length, "Outside Loads", newWeek(out, "posted")) +
    stat("g", "truck", avail.length, "Available Trucks", newWeek(avail, "added")) + stat("o", "news", S.news.length, "News Articles", newWeek(S.news, "date")) + stat("t", "users", S.users.length, "Registered Users", userRows().filter(u => inLastDays(u._d, 7)).length) + '</div>' +
    '<div class="grid2"><div class="card panel"><h3>Quick Navigation</h3><p class="sub">Manage your content below.</p><div class="qn">' +
    qn("home", "home", "Home", "Overview &amp; statistics") + qn("local", "box", "Local Loads", "Manage local cargo") + qn("outside", "globe", "Outside Loads", "Manage cross-border loads") +
    qn("news", "news", "News", "Add and edit news articles") + qn("trucks", "truck", "Trucks Source", "Update available trucks") + qn("users", "users", "Users", "Everyone who has registered") + qn("revenue", "chart", "Revenue", "See how Dispatch earns") + '</div></div>' +
    '<div style="display:grid;gap:20px;align-content:start">' + revPanelHTML() +
    '<div class="card panel"><h3>' + svg("bolt").replace("<svg", '<svg style="width:20px;height:20px;color:#f59e0b;vertical-align:-3px;margin-right:6px"') + 'Quick Actions</h3><p class="sub">Get things done faster.</p><div class="qa">' +
    '<button class="pr" data-act="new-load">' + svg("plus", 2.6) + 'Add Load<i>&rarr;</i></button><button data-act="new-truck">' + svg("truck") + 'Add Truck<i>&rarr;</i></button>' +
    '<button data-act="new-news">' + svg("news") + 'Publish News<i>&rarr;</i></button><button data-act="new-rev">' + svg("chart") + 'Record Revenue<i>&rarr;</i></button></div></div></div></div>';
}
function revPanelHTML() {
  const r = revCompute(homeRange);
  return '<div class="rev"><div class="rh"><div><h3>' + svg("chart") + 'Revenue</h3><p class="sub">What Dispatch has earned.</p></div><select id="hRange" aria-label="Revenue period">' +
    RANGES.map(([v, l]) => '<option value="' + v + '"' + (v === homeRange ? " selected" : "") + '>' + l + '</option>').join("") + '</select></div>' +
    '<div class="big">' + fmtK(r.cur) + chg(r.change) + '</div>' + chartHTML(r.pts, true) + '</div>';
}

function loadFilters(key) { const f = F[key] || (F[key] = { q: "", loc: "", type: "", status: "", page: 1 }); return f; }
function loadRows(region) {
  const f = loadFilters(region), q = norm(f.q);
  return S.loads.filter(l => l.region === region).filter(l => (!f.loc || l.from === f.loc) && (!f.type || truckLabel(l) === f.type) && (!f.status || l.status === f.status) &&
    (!q || norm([l.id, l.cargo, l.from, l.to, l.rate, l.note].join(" ")).includes(q))).sort((a, b) => (b.posted || "").localeCompare(a.posted || "") || (a.id < b.id ? 1 : -1));
}
function loadsTable(region) {
  const f = loadFilters(region), rows = loadRows(region);
  const html = rows.map(l => '<tr><td class="id">#' + esc(l.id) + srcTag(l) + '</td><td>' + esc(l.cargo) + '</td><td>' + esc(l.from) + '</td><td>' + esc(l.to) + '</td><td>' + esc(truckLabel(l)) + '</td><td class="b">' + esc(l.rate) + '</td><td>' + pill(LS[l.status] || "done", lbl(l.status)) + '</td><td>' + fmtDate(l.posted) + '</td>' + actBtns("loads", l.id, l.status === "Draft") + '</tr>');
  return tableBlock(["ID", "Cargo", "Loading from", "Offloading to", "Truck type", "Rate", "Status", "Date posted", "Actions"], html, rows.length, f.page, "No loads here yet. Tap Create Load to post one.", rows.map(x => x.id));
}
function viewLoads(region) {
  const f = loadFilters(region), all = S.loads.filter(l => l.region === region), local = region === "local";
  return hero({ tag: "Load management", title: local ? "Local Loads" : "Outside Loads", sub: local ? "Manage all local loads posted on Dispatch." : "Manage all cross-border loads posted on Dispatch.", cta: "Create Load", act: "new-load" }) +
    '<div class="filters"><input class="f" data-f="q" placeholder="Search by cargo, location..." value="' + esc(f.q) + '"><select class="f" data-f="loc">' + opt(uniq(all.map(l => l.from)), f.loc, "All Locations") + '</select>' +
    '<select class="f" data-f="type">' + opt(uniq(all.map(truckLabel)), f.type, "All Truck Types") + '</select><select class="f" data-f="status">' + opt(LOAD_STATUS.map(([v, l]) => [v, l.replace(" (hidden)", "")]), f.status, "All Status") + '</select>' +
    '<button class="btn ghost" data-act="reset">Reset</button></div><div id="tableArea">' + loadsTable(region) + '</div>';
}

function truckFilters() { return F.trucks || (F.trucks = { q: "", loc: "", type: "", status: "", page: 1 }); }
const TYPES = [["30t", "30 Tonne Trucks"], ["superlink", "Super Link Trucks"], ["reefer", "Refrigerator Trucks"], ["notrailer", "No Trailer Trucks"], ["below30", "Below 30 Tonnes"], ["work", "Work / Construction Trucks"], ["sale", "Trucks for Sale"]];
const typeName = k => (TYPES.find(t => t[0] === k) || [k, k])[1];
function truckRows() {
  const f = truckFilters(), q = norm(f.q);
  return S.trucks.filter(t => (!f.loc || t.location === f.loc) && (!f.type || t.type === f.type) && (!f.status || t.status === f.status) &&
    (!q || norm([t.id, t.title, t.going, t.company, t.plate, t.location].join(" ")).includes(q))).sort((a, b) => (b.added || "").localeCompare(a.added || "") || (a.id < b.id ? 1 : -1));
}
function trucksTable() {
  const f = truckFilters(), rows = truckRows();
  const html = rows.map(t => '<tr><td class="id">#' + esc(t.id) + '</td><td class="b">' + esc(t.title) + '</td><td>' + esc(typeName(t.type)) + '</td><td>' + esc(t.company || "-") + '</td><td>' + esc(t.plate || "-") + '</td><td>' + esc(t.location || "-") + '</td><td>' + esc(t.going) + '</td><td>' + pill(TS[t.status] || "done", t.status) + '</td><td>' + fmtDate(t.added) + '</td>' + actBtns("trucks", t.id) + '</tr>');
  return tableBlock(["ID", "Truck", "Category", "Company", "Plate no.", "Location", "Going to / route", "Status", "Added on", "Actions"], html, rows.length, f.page, "No trucks yet. Tap Create Truck to list one.", rows.map(x => x.id));
}
function viewTrucks() {
  const f = truckFilters(), c = s => S.trucks.filter(t => t.status === s).length;
  const stat = (cls, ic, n, l) => '<div class="card stat"><div class="bd ' + cls + '">' + svg(ic) + '</div><div><b>' + n + '</b><span>' + l + '</span></div></div>';
  return hero({ tag: "Trucks management", title: "Trucks Source", sub: "Manage all available trucks on Dispatch.", cta: "Create Truck", act: "new-truck" }) +
    '<div class="stats">' + stat("b", "truck", c("Available"), "Available Trucks") + stat("g", "bolt", c("On Route"), "On Route") + stat("o", "box", c("Unavailable"), "Unavailable") + stat("p", "pin", uniq(S.trucks.map(t => t.going)).length, "Key Routes") + '</div>' +
    '<div class="filters"><input class="f" data-f="q" placeholder="Search trucks by plate, location..." value="' + esc(f.q) + '"><select class="f" data-f="loc">' + opt(uniq(S.trucks.map(t => t.location)), f.loc, "All Locations") + '</select>' +
    '<select class="f" data-f="type">' + opt(TYPES, f.type, "All Types") + '</select><select class="f" data-f="status">' + opt(["Available", "Trucks wanted", "On Route", "Unavailable", "Hidden"], f.status, "All Status") + '</select>' +
    '<button class="btn ghost" data-act="reset">Reset</button></div><div id="tableArea">' + trucksTable() + '</div>';
}

function newsFilters() { return F.news || (F.news = { q: "", month: "", cat: "", status: "", page: 1 }); }
function newsRows() {
  const f = newsFilters(), q = norm(f.q);
  return S.news.filter(n => (!f.month || (n.date || "").slice(0, 7) === f.month) && (!f.cat || n.category === f.cat) && (!f.status || n.status === f.status) &&
    (!q || norm([n.id, n.title, n.summary, n.category].join(" ")).includes(q))).sort((a, b) => (b.date || "").localeCompare(a.date || "") || (a.id < b.id ? 1 : -1));
}
function newsTable() {
  const f = newsFilters(), rows = newsRows();
  const html = rows.map(n => '<tr><td class="id">#' + esc(n.id) + '</td><td>' + (n.imageUrl ? '<img class="thumb" src="' + esc(n.imageUrl) + '" alt="" loading="lazy">' : '<div class="thumb" style="width:84px;height:54px;display:grid;place-items:center"><span style="width:26px;height:26px;display:block">' + svg("img") + '</span></div>') + '</td>' +
    '<td class="tt"><b>' + esc(n.title) + '</b><small>' + esc((n.summary || "").slice(0, 70)) + (n.summary && n.summary.length > 70 ? "..." : "") + '</small></td><td>' + catPill(n.category) + '</td><td>' + pill(NS[n.status] || "done", n.status) + '</td><td>' + fmtDate(n.date) + '</td>' + actBtns("news", n.id) + '</tr>');
  return tableBlock(["ID", "Image", "Title", "Category", "Status", "Published on", "Actions"], html, rows.length, f.page, "No articles yet. Tap Create Article to write one.", rows.map(x => x.id));
}
function viewNews() {
  const f = newsFilters(), months = uniq(S.news.map(n => (n.date || "").slice(0, 7))).reverse().map(m => [m, MON[+m.slice(5, 7) - 1] + " " + m.slice(0, 4)]);
  return hero({ tag: "News management", title: "News", sub: "Manage and publish the latest updates on Dispatch.", cta: "Create Article", act: "new-news" }) +
    '<div class="filters"><input class="f" data-f="q" placeholder="Search articles..." value="' + esc(f.q) + '"><select class="f" data-f="month">' + opt(months, f.month, "All Dates") + '</select>' +
    '<select class="f" data-f="cat">' + opt(uniq(S.news.map(n => n.category)), f.cat, "All Categories") + '</select><select class="f" data-f="status">' + opt(["Published", "Draft"], f.status, "All Status") + '</select>' +
    '<button class="btn ghost" data-act="reset">Reset</button></div><div id="tableArea">' + newsTable() + '</div>';
}

function revFilters() { return F.revenue || (F.revenue = { q: "", src: "", page: 1 }); }
function revRows() {
  const f = revFilters(), q = norm(f.q);
  return S.revenue.filter(r => (!f.src || r.source === f.src) && (!q || norm([r.id, r.loadLabel, r.note, SRC[r.source]].join(" ")).includes(q))).sort((a, b) => (b.date || "").localeCompare(a.date || "") || (a.id < b.id ? 1 : -1));
}
function revTable() {
  const f = revFilters(), rows = revRows();
  const html = rows.map(r => '<tr><td>' + fmtDate(r.date) + '</td><td>' + esc(SRC[r.source] || r.source) + '</td><td>' + esc(r.loadLabel || "-") + '</td><td>' + (r.loadAmount ? fmtK(r.loadAmount) : "-") + '</td><td>' + (r.pct ? r.pct + "%" : "-") + '</td><td class="b">' + fmtK(r.amount) + '</td><td>' + esc(r.note || "") + '</td>' + actBtns("revenue", r.id) + '</tr>');
  return tableBlock(["Date", "Source", "Load / reference", "Load amount", "Commission", "Revenue", "Note", "Actions"], html, rows.length, f.page, "No revenue recorded yet. Tap Record Revenue after you get paid.", rows.map(x => x.id));
}
function sourceBars(range) {
  const days = range === "365" ? 365 : +range * (range === "90" ? 1 : 1), now = new Date(), end = U(now.getFullYear(), now.getMonth(), now.getDate()), start = end - (days - 1) * 864e5;
  const tot = {}; let all = 0;
  S.revenue.forEach(r => { const t = parseU(r.date); if (t >= start && t <= end) { tot[r.source] = (tot[r.source] || 0) + (+r.amount || 0); all += (+r.amount || 0); } });
  const keys = Object.keys(SRC).filter(k => tot[k]);
  if (!keys.length) return '<div class="empty">No revenue in this period.</div>';
  return '<div class="bars">' + keys.sort((a, b) => tot[b] - tot[a]).map(k => '<div class="bar"><div class="l"><span>' + esc(SRC[k]) + '</span><b>' + fmtK(tot[k]) + ' &middot; ' + Math.round(tot[k] / all * 100) + '%</b></div><div class="t"><i style="width:' + Math.max(3, tot[k] / all * 100) + '%"></i></div></div>').join("") + '</div>';
}
function viewRevenue() {
  const now = new Date(), cm = now.getFullYear() * 12 + now.getMonth(), sumM = k => S.revenue.reduce((s, r) => { const t = parseU(r.date); if (isNaN(t)) return s; const d = new Date(t); return d.getUTCFullYear() * 12 + d.getUTCMonth() === k ? s + (+r.amount || 0) : s; }, 0);
  const thisM = sumM(cm), lastM = sumM(cm - 1), allT = S.revenue.reduce((s, r) => s + (+r.amount || 0), 0), mc = lastM > 0 ? (thisM - lastM) / lastM * 100 : null;
  const stat = (cls, n, l, x) => '<div class="card stat"><div class="bd ' + cls + '">' + svg("chart") + '</div><div><b>' + n + (x || "") + '</b><span>' + l + '</span></div></div>';
  const r = revCompute(revRange), f = revFilters();
  return hero({ tag: "Revenue", title: "Revenue", sub: "See how Dispatch earns, and record every payment.", cta: "Record Revenue", act: "new-rev" }) +
    '<div class="stats">' + stat("b", fmtK(thisM), "This month", mc == null ? "" : '<em class="' + (mc < 0 ? "dn" : "") + '">' + (mc >= 0 ? "+" : "") + mc.toFixed(0) + '%</em>') + stat("p", fmtK(lastM), "Last month") + stat("g", fmtK(allT), "All time") + stat("o", S.revenue.length, "Entries recorded") + '</div>' +
    '<div class="grid2" style="grid-template-columns:1.6fr 1fr"><div class="card panel"><div class="rh"><div><h3>Revenue analytics</h3><p class="sub">Your earnings over the selected period.</p></div><select class="rng" id="rRange" aria-label="Period">' +
    RANGES.map(([v, l]) => '<option value="' + v + '"' + (v === revRange ? " selected" : "") + '>' + l + '</option>').join("") + '</select></div><div style="font-size:30px;font-weight:800">' + fmtK(r.cur) + chg(r.change).replace("<em", '<em style="font-size:13px;margin-left:8px"') + '</div>' + chartHTML(r.pts, false) + '</div>' +
    '<div class="card panel"><h3>How revenue is made</h3><p class="sub">Where the money came from in this period.</p><div id="bars">' + sourceBars(revRange) + '</div></div></div>' +
    '<div class="filters"><input class="f" data-f="q" placeholder="Search entries..." value="' + esc(f.q) + '"><select class="f" data-f="src">' + opt(Object.entries(SRC), f.src, "All Sources") + '</select><button class="btn ghost" data-act="reset">Reset</button></div><div id="tableArea">' + revTable() + '</div>';
}

function viewSettings() {
  const b = settings.bands;
  return hero({ tag: "Settings", title: "Settings", sub: "Account, commission rates and your data." }) +
    '<div class="set"><div class="card panel"><h3>Account</h3><div class="kv" style="margin-top:12px"><span>Signed in as</span><b>' + esc(me.email || "") + '</b><span>User ID</span><b>' + esc(me.uid || "") + '</b><span>Role</span><b>Administrator</b><span>Mode</span><b>' + (DEMO ? "Demo (fake data)" : "Live") + '</b></div>' +
    (SITE_URL ? '<p style="margin:16px 0 0"><a class="btn ghost sm" href="' + esc(SITE_URL) + '" target="_blank" rel="noopener">View website</a></p>' : '') + '</div>' +
    '<div class="card panel"><h3>Commission rates</h3><p class="sub">Used to suggest the commission when you record revenue. Rates apply to the whole load rate.</p><div class="row">' +
    b.map((x, i) => '<div><label>From (K)</label><input type="number" id="bf' + i + '" value="' + x.from + '"' + (i === 0 ? " disabled" : "") + '></div><div><label>Rate (%)</label><input type="number" id="bp' + i + '" value="' + x.pct + '" step="0.5"></div>').join("") +
    '</div><p style="margin:16px 0 0"><button class="btn" data-act="save-bands">Save rates</button></p></div>' +
    '<div class="card panel"><h3>Your data</h3><p class="sub">' + (seeded ? "Your website reads loads, trucks and news from the database, so changes here go live straight away." : "Your website is still showing its built-in data. Import it once to start controlling it from here.") + '</p><div class="row">' +
    (seeded ? '<span class="pillx ok">Database is live</span>' : '<button class="btn" data-act="import">Import current website data</button>') + '<button class="btn ghost" data-act="export">Download backup</button></div></div></div>';
}

/* ---------------- forms ---------------- */
function closeLayer() { $("#layer").innerHTML = ""; }
function openForm({ title, fields, values = {}, submit = "Save", onSubmit, onOpen, datalists = "", prefix = "" }) {
  const fh = fields.map(f => {
    const id = "f_" + f.k, v = values[f.k] != null ? values[f.k] : (f.def != null ? f.def : "");
    let inp;
    if (f.type === "select") inp = '<select id="' + id + '" name="' + f.k + '">' + f.options.map(o => { const [val, lab] = Array.isArray(o) ? o : [o, o]; return '<option value="' + esc(val) + '"' + (String(v) === String(val) ? " selected" : "") + '>' + esc(lab) + '</option>'; }).join("") + '</select>';
    else if (f.type === "textarea") inp = '<textarea id="' + id + '" name="' + f.k + '" rows="' + (f.rows || 4) + '" placeholder="' + esc(f.ph || "") + '">' + esc(v) + '</textarea>';
    else inp = '<input id="' + id + '" name="' + f.k + '" type="' + (f.type || "text") + '" value="' + esc(v) + '" placeholder="' + esc(f.ph || "") + '"' + (f.list ? ' list="' + f.list + '"' : "") + (f.type === "number" ? ' step="any" inputmode="decimal"' : "") + ' autocomplete="off">';
    return '<div class="' + (f.full ? "full" : "") + '"><label for="' + id + '">' + esc(f.label) + (f.required ? " <i>*</i>" : "") + '</label>' + inp + (f.hint ? '<small>' + esc(f.hint) + '</small>' : "") + '<div class="fe" id="e_' + f.k + '"></div></div>';
  }).join("");
  $("#layer").innerHTML = '<div class="ov"><div class="mod" role="dialog" aria-modal="true" aria-label="' + esc(title) + '"><header><h2>' + esc(title) + '</h2><button class="x" type="button" data-close aria-label="Close">&times;</button></header>' +
    '<form id="mf" novalidate>' + prefix + '<div class="fg">' + fh + '</div>' + datalists + '<div class="bt"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn" type="submit">' + esc(submit) + '</button></div></form></div></div>';
  const form = $("#mf");
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const data = {}; let bad = null;
    fields.forEach(f => {
      const el = form.elements[f.k]; let v = el.value.trim(); $("#e_" + f.k).textContent = ""; el.classList.remove("bad");
      if (f.required && !v) { $("#e_" + f.k).textContent = "Please fill this in."; el.classList.add("bad"); bad = bad || el; }
      data[f.k] = v;
    });
    if (bad) { bad.focus(); return; }
    const btn = form.querySelector('button[type="submit"]'); btn.disabled = true;
    try { await onSubmit(data); closeLayer(); } catch (err) { console.error(err); toast(permMsg(err), true); btn.disabled = false; }
  });
  if (onOpen) onOpen(form);
  const first = form.querySelector("input,select,textarea"); if (first && !values.__noFocus) setTimeout(() => first.focus({ preventScroll: true }), 50);
}
function permMsg(e) { const m = (e && (e.code || e.message)) || ""; return /permission|PERMISSION/.test(m) ? "Not allowed. Check that your account is listed in the admins collection and the rules are published." : "Could not save. Check your internet and try again."; }
function confirmBox(title, text, ok, fn) {
  $("#layer").innerHTML = '<div class="ov"><div class="mod" style="max-width:440px" role="alertdialog" aria-modal="true"><header><h2>' + esc(title) + '</h2><button class="x" type="button" data-close aria-label="Close">&times;</button></header><div class="bd2"><p style="margin:0;line-height:1.6;color:#33405e">' + esc(text) + '</p><div class="bt"><button class="btn ghost" data-close>Cancel</button><button class="btn danger" id="cfOk">' + esc(ok) + '</button></div></div></div></div>';
  $("#cfOk").onclick = async () => { $("#cfOk").disabled = true; try { await fn(); closeLayer(); } catch (e) { console.error(e); toast(permMsg(e), true); $("#cfOk").disabled = false; } };
}

const ST_LOAD = LOAD_STATUS;
function loadForm(region, ex) {
  openForm({ title: ex ? "Edit load #" + ex.id : "Create load", submit: ex ? "Save changes" : "Publish load", values: ex || { region, status: "Active", posted: todayStr() }, prefix: ex ? contactBlock(ex) : "",
    fields: [
      { k: "cargo", label: "Cargo", required: true, ph: "e.g. Cement", full: true },
      { k: "region", label: "Type", type: "select", options: [["local", "Local (within toll gates)"], ["outside", "Outside (borders)"]] },
      { k: "status", label: "Status", type: "select", options: ST_LOAD, hint: "Draft hides it from the website." },
      { k: "from", label: "Loading from", required: true, ph: "e.g. Ndola" }, { k: "to", label: "Offloading to", required: true, ph: "e.g. Mpulungu" },
      { k: "tonnes", label: "Tonnes", ph: "e.g. 34", hint: "Leave empty if not stated." }, { k: "truck", label: "Truck type", ph: "e.g. Link / Triaxle", hint: "Shown if tonnes is empty." },
      { k: "rate", label: "Rate", required: true, ph: "e.g. K25,000 or $2,300 - $2,500" }, { k: "payment", label: "Payment terms", ph: "e.g. 70/30" },
      { k: "totalLoads", label: "Total loads", ph: "e.g. 4,000 Tonnes (optional)" }, { k: "posted", label: "Date posted", type: "date", required: true },
      { k: "note", label: "Note", full: true, ph: "Optional small line under the load" }],
    onSubmit: d => saveItem("loads", ex && ex.id, d) });
}
function truckForm(ex) {
  openForm({ title: ex ? "Edit truck #" + ex.id : "Create truck", submit: ex ? "Save changes" : "Publish truck", values: ex || { type: "30t", status: "Available", added: todayStr() },
    fields: [
      { k: "title", label: "Truck (shown on website)", required: true, ph: "e.g. 30T in Ndola", full: true },
      { k: "type", label: "Category", type: "select", options: TYPES }, { k: "status", label: "Status", type: "select", options: ["Available", "Trucks wanted", "On Route", "Unavailable", "Hidden"], hint: "Hidden removes it from the website." },
      { k: "going", label: "Going to / route", required: true, ph: "e.g. Lusaka or along the way" }, { k: "location", label: "Current location", ph: "e.g. Ndola" },
      { k: "company", label: "Truck company", ph: "Leave empty if independent" }, { k: "plate", label: "Plate no.", ph: "e.g. BAZ 5678" },
      { k: "rate", label: "Rate requested", def: "To be agreed" }, { k: "added", label: "Added on", type: "date", required: true }],
    onSubmit: d => saveItem("trucks", ex && ex.id, d) });
}
function newsForm(ex) {
  const cats = uniq(["Fuel", "Tolls", "Roads & Borders", "Regulations", "Dispatch", "Industry", "Guide", "Promotion"].concat(S.news.map(n => n.category)));
  openForm({ title: ex ? "Edit article #" + ex.id : "Create article", submit: ex ? "Save changes" : "Save article", values: ex || { status: "Published", date: todayStr() },
    datalists: '<datalist id="catl">' + cats.map(c => '<option value="' + esc(c) + '">').join("") + '</datalist>',
    fields: [
      { k: "title", label: "Title", required: true, full: true }, { k: "category", label: "Category", required: true, list: "catl", ph: "Pick or type" },
      { k: "status", label: "Status", type: "select", options: ["Published", "Draft"], hint: "Draft stays hidden from the public." },
      { k: "summary", label: "Summary", type: "textarea", rows: 3, required: true, full: true, ph: "One or two sentences shown on the card" },
      { k: "body", label: "Full article (optional)", type: "textarea", rows: 6, full: true, ph: "Shown when readers tap Read more" },
      { k: "imageUrl", label: "Image link (optional)", type: "url", full: true, ph: "https://...", hint: "Paste a link to a picture. Uploading pictures is not set up yet." },
      { k: "sourceName", label: "Source name", ph: "e.g. NRFA" }, { k: "sourceUrl", label: "Source link", type: "url", ph: "https://..." },
      { k: "date", label: "Published on", type: "date", required: true }],
    onSubmit: d => saveItem("news", ex && ex.id, d) });
}
function revForm(ex) {
  const loadOpts = [["", "Not linked to a load"]].concat(S.loads.slice().sort((a, b) => a.id < b.id ? 1 : -1).map(l => [l.id, "#" + l.id + " - " + l.cargo + ", " + l.from + " to " + l.to]));
  openForm({ title: ex ? "Edit revenue entry" : "Record revenue", submit: ex ? "Save changes" : "Save entry", values: ex || { source: "commission_local", date: todayStr() },
    fields: [
      { k: "date", label: "Date received", type: "date", required: true }, { k: "source", label: "Source", type: "select", options: Object.entries(SRC) },
      { k: "loadId", label: "Load (optional)", type: "select", options: loadOpts, full: true, hint: "Picking a load fills in its rate and the commission." },
      { k: "loadAmount", label: "Load amount (K)", type: "number", ph: "e.g. 25000" }, { k: "pct", label: "Commission %", type: "number", ph: "auto" },
      { k: "amount", label: "Revenue earned (K)", type: "number", required: true, full: true, ph: "What Dispatch earned", hint: "Fills itself from load amount x commission. You can type your own." },
      { k: "note", label: "Note", full: true, ph: "Optional" }],
    onSubmit: d => saveItem("revenue", ex && ex.id, {
      date: d.date, source: d.source, loadId: d.loadId, loadLabel: d.loadId ? (loadOpts.find(o => o[0] === d.loadId) || ["", ""])[1].replace(/^#\S+ - /, "#" + d.loadId + " ") : "",
      loadAmount: +d.loadAmount || 0, pct: +d.pct || 0, amount: +d.amount || 0, note: d.note }),
    onOpen: form => {
      const g = k => form.elements[k]; let manualAmt = !!(ex && ex.amount), manualPct = !!(ex && ex.pct);
      const calc = () => { const la = +g("loadAmount").value || 0; if (!manualPct && la) g("pct").value = commissionPct(la, settings.bands); const p = +g("pct").value || 0; if (!manualAmt && la && p) g("amount").value = Math.round(la * p / 100); };
      g("loadId").addEventListener("change", () => { const l = S.loads.find(x => x.id === g("loadId").value); if (l) { const m = maxK(l.rate); if (m) g("loadAmount").value = m; g("source").value = l.region === "outside" ? "commission_outside" : "commission_local"; manualPct = false; manualAmt = false; calc(); } });
      g("loadAmount").addEventListener("input", calc); g("pct").addEventListener("input", () => { manualPct = true; calc(); }); g("amount").addEventListener("input", () => { manualAmt = true; });
    } });
}

/* ---------------- data actions ---------------- */
async function saveItem(col, id, data) {
  const isNew = !id; id = id || nextId(col, S[col]);
  await store.save(col, id, data);
  const i = S[col].findIndex(x => x.id === id), rec = { ...(i >= 0 ? S[col][i] : {}), ...data, id }; if (i >= 0) S[col][i] = rec; else S[col].unshift(rec);
  toast(isNew ? "Saved" : "Changes saved"); render();
}
const NAMES = { loads: "load", trucks: "truck", news: "article", revenue: "revenue entry" };
function editItem(col, id) {
  const ex = S[col].find(x => x.id === id); if (!ex) return;
  keepLayer = true; setTimeout(() => { keepLayer = false; }, 400);
  if (col === "loads") { if (route !== ex.region && route !== "agent") location.hash = "#/" + ex.region; loadForm(ex.region, ex); }
  else if (col === "trucks") { if (route !== "trucks") location.hash = "#/trucks"; truckForm(ex); }
  else if (col === "news") { if (route !== "news") location.hash = "#/news"; newsForm(ex); }
  else revForm(ex);
}
function delItem(col, id) {
  const ex = S[col].find(x => x.id === id); if (!ex) return;
  confirmBox("Delete this " + NAMES[col] + "?", (col === "revenue" ? "This removes the entry from your revenue totals." : "It will be removed from the website straight away.") + " This cannot be undone.", "Delete", async () => {
    await store.remove(col, id); S[col] = S[col].filter(x => x.id !== id);
    if (col === "loads" && S.contacts[id]) { try { await store.remove("loadContacts", id); } catch (e) {} delete S.contacts[id]; }
    toast("Deleted"); render();
  });
}
async function loadAll() {
  const [l, t, n, r, st, cs, us] = await Promise.all([store.list("loads"), store.list("trucks"), store.list("news"), store.list("revenue").catch(() => []), store.getMeta("state"), store.list("loadContacts").catch(() => []), store.list("users").catch(() => [])]);
  S.loads = l; S.trucks = t; S.news = n; S.revenue = r; seeded = !!(st && st.seeded); S.contacts = {}; cs.forEach(c => { S.contacts[c.id] = c; }); S.users = us;
  const s = await store.getMeta("settings"); if (s && Array.isArray(s.bands) && s.bands.length === 3) settings = { ...settings, bands: s.bands.map(b => ({ from: +b.from || 0, pct: +b.pct || 0 })) };
  settings.autoUpload = !!(s && s.autoUpload);
}
async function doImport() {
  confirmBox("Import website data?", "This copies the loads, trucks and news that are on your website now into the database. After this, the website reads from the database.", "Import", async () => {
    const seed = seedFromStatic(window);
    for (const [c, list] of [["loads", seed.loads], ["trucks", seed.trucks], ["news", seed.news]]) for (const r of list) { const { id, ...d } = r; await store.save(c, id, d); }
    await store.setMeta("state", { seeded: true }); await loadAll(); toast("Imported. Your website now reads from the database."); render();
  });
}
function doExport() {
  const blob = new Blob([JSON.stringify({ exported: new Date().toISOString(), settings, ...S }, (k, v) => v && typeof v.toDate === "function" ? v.toDate().toISOString() : v, 2)], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "dispatch-backup-" + todayStr() + ".json"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function saveBands() {
  const b = settings.bands.map((x, i) => ({ from: i === 0 ? 0 : +$("#bf" + i).value || 0, pct: +$("#bp" + i).value || 0 }));
  if (!(b[1].from > 0 && b[2].from > b[1].from)) return toast("Each band must start higher than the one before.", true);
  try { await store.setMeta("settings", { bands: b }); settings = { ...settings, bands: b }; toast("Rates saved"); } catch (e) { toast(permMsg(e), true); }
}



/* ---------------- users ---------------- */
const ROLES = ["Customer with a load", "Transporter with a truck", "Both"];
const joinedISO = u => { if (typeof u.joined === "string" && u.joined) return u.joined; const c = u.createdAt; if (c && typeof c.toDate === "function") return c.toDate().toISOString(); if (c && c.seconds) return new Date(c.seconds * 1000).toISOString(); return ""; };
const localDay = iso => { const d = new Date(iso); return iso && !isNaN(d) ? d.getFullYear() + "-" + pad(d.getMonth() + 1, 2) + "-" + pad(d.getDate(), 2) : ""; };
function userRows() {
  const f = F.users || (F.users = { q: "", month: "", role: "", page: 1 }), q = norm(f.q);
  return S.users.map(u => { const iso = joinedISO(u); return { ...u, _iso: iso, _d: localDay(iso) }; })
    .filter(u => (!f.month || u._d.slice(0, 7) === f.month) && (!f.role || u.role === f.role) && (!q || norm([u.name, u.phone, u.email].join(" ")).includes(q)))
    .sort((a, b) => (b._iso || "").localeCompare(a._iso || "") || (a.id < b.id ? -1 : 1));
}
function usersTable() {
  const f = F.users, rows = userRows();
  const html = rows.map(u => '<tr><td class="b">' + (u.name ? esc(u.name) : '<span class="mut">(no name)</span>') + '</td><td>' + (u.phone ? esc(u.phone) : "-") + '</td><td>' + (u.email ? esc(u.email) : "-") + '</td><td>' + esc(u.role || "-") + '</td><td>' + (u._d ? fmtDate(u._d) : "-") + '</td>' +
    '<td class="act">' + (u.phone ? '<a class="ib pub" href="' + waLink(u.phone) + '" target="_blank" rel="noopener">WhatsApp</a>' : "") + (u.email ? '<a class="ib" href="mailto:' + esc(u.email) + '">Email</a>' : "") + '</td></tr>');
  return tableBlock(["Name", "Phone", "Email", "Role", "Date joined", "Contact"], html, rows.length, f.page, "No users match. Registered users appear here after they sign up.", rows.map(u => u.id));
}
function viewUsers() {
  const all = userRows(), f = F.users, week = all.filter(u => inLastDays(u._d, 7)).length, mo = todayStr().slice(0, 7), month = S.users.map(u => localDay(joinedISO(u))).filter(d => d.slice(0, 7) === mo).length;
  const transporters = S.users.filter(u => /transporter|both/i.test(u.role || "")).length;
  const stat = (cls, ic, n, l) => '<div class="card stat"><div class="bd ' + cls + '">' + svg(ic) + '</div><div><b>' + n + '</b><span>' + l + '</span></div></div>';
  const months = uniq(S.users.map(u => localDay(joinedISO(u)).slice(0, 7))).reverse().map(m => [m, MON[+m.slice(5, 7) - 1] + " " + m.slice(0, 4)]);
  return hero({ tag: "User management", title: "Users", sub: "Everyone who has registered on Dispatch.", cta: "Download list", act: "export-users", icon: "download" }) +
    '<div class="stats">' + stat("t", "users", S.users.length, "Registered users") + stat("b", "bolt", week, "Joined this week") + stat("g", "chart", month, "Joined this month") + stat("p", "truck", transporters, "Transporters") + '</div>' +
    '<div class="filters"><input class="f" data-f="q" placeholder="Search name, phone or email..." value="' + esc(f.q) + '"><select class="f" data-f="month">' + opt(months, f.month, "All Dates") + '</select><select class="f" data-f="role">' + opt(ROLES, f.role, "All Roles") + '</select><button class="btn ghost" data-act="reset">Reset</button></div>' +
    '<div id="tableArea">' + usersTable() + '</div>';
}
function exportUsers() {
  const rows = userRows(); if (!rows.length) return toast("There are no users to download.", true);
  const safe = s => { s = String(s == null ? "" : s); return /^[=+\-@\t\r]/.test(s) && !/^\+\d[\d ]*$/.test(s) ? "'" + s : s; }, q = s => '"' + safe(s).replace(/"/g, '""') + '"';
  const csv = "\ufeff" + [["Name", "Phone", "Email", "Role", "Date joined"].map(q).join(",")].concat(rows.map(u => [u.name, u.phone, u.email, u.role, u._d].map(q).join(","))).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" }), el = document.createElement("a");
  el.href = URL.createObjectURL(blob); el.download = "dispatch-users-" + todayStr() + ".csv"; document.body.appendChild(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(el.href), 2000);
  toast(rows.length + " user" + (rows.length === 1 ? "" : "s") + " downloaded");
}

/* ---------------- bulk actions ---------------- */
async function bulkRun(ids, fn) {
  const res = await Promise.allSettled(ids.map(fn)); const ok = [], bad = [];
  res.forEach((r, i) => (r.status === "fulfilled" ? ok : bad).push(ids[i]));
  return { ok, bad, err: (res.find(r => r.status === "rejected") || {}).reason };
}
async function bulkSetStatus(status, label) {
  const cfg = BULK[route], ids = [...selSet(route)]; if (!ids.length) return;
  const go = async () => {
    const r = await bulkRun(ids, id => store.save(cfg.col, id, { status }));
    r.ok.forEach(id => { const rec = S[cfg.col].find(x => x.id === id); if (rec) rec.status = status; });
    selSet(route).clear(); r.bad.forEach(id => selSet(route).add(id));
    toast(r.ok.length + " " + cfg.noun + (r.ok.length === 1 ? "" : "s") + " set to " + label + (r.bad.length ? ". " + r.bad.length + " failed: " + permMsg(r.err) : ""), !!r.bad.length); render();
  };
  if (ids.length > 10) confirmBox("Change " + ids.length + " " + cfg.noun + "s?", "They will all be set to " + label + ".", "Change " + ids.length, go); else await go();
}
function bulkDelete() {
  const cfg = BULK[route], ids = [...selSet(route)]; if (!ids.length) return;
  confirmBox("Delete " + ids.length + " " + cfg.noun + (ids.length === 1 ? "" : "s") + "?", (cfg.col === "revenue" ? "They will be removed from your revenue totals." : "They will be removed from the website straight away.") + " This cannot be undone.", "Delete " + ids.length, async () => {
    const r = await bulkRun(ids, async id => { await store.remove(cfg.col, id); if (cfg.col === "loads" && S.contacts[id]) { try { await store.remove("loadContacts", id); } catch (e) {} delete S.contacts[id]; } });
    S[cfg.col] = S[cfg.col].filter(x => !r.ok.includes(x.id)); selSet(route).clear(); r.bad.forEach(id => selSet(route).add(id));
    toast(r.ok.length + " deleted" + (r.bad.length ? ". " + r.bad.length + " failed: " + permMsg(r.err) : ""), !!r.bad.length); render();
  });
}

/* ---------------- loads agent ---------------- */
const srcTag = l => l.source === "agent" ? ' <span class="tag">Agent</span>' : l.source === "public-form" ? ' <span class="tag">Form</span>' : "";
const queue = () => S.loads.filter(l => l.status === "Draft" && (l.source === "agent" || l.source === "public-form")).sort((a, b) => (b.posted || "").localeCompare(a.posted || "") || (a.id < b.id ? 1 : -1));
const waLink = p => "https://wa.me/" + String(p || "").replace(/\D/g, "");
function contactBlock(ex) {
  const c = S.contacts[ex.id], fl = ex.agentFlags || [];
  if (!c && !fl.length && !ex.source) return "";
  const who = c ? [c.name, c.kind].filter(Boolean).map(esc).join(" &middot; ") : "";
  return '<div class="ctx">' + (ex.source ? '<span class="tag">' + (ex.source === "public-form" ? "From the Add Load form" : "From the Loads Agent") + '</span>' : "") +
    (c && (who || c.phone || c.email) ? '<div class="ckv">' + (who ? '<b>' + who + '</b>' : "") + (c.phone ? ' <a href="' + waLink(c.phone) + '" target="_blank" rel="noopener">' + esc(c.phone) + ' (WhatsApp)</a>' : "") + (c.email ? ' <a href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a>' : "") + '</div>' : "") +
    (fl.length ? '<div class="flags">' + fl.map(f => '<span class="chip">' + esc(f) + '</span>').join("") + '</div>' : "") +
    (c && c.raw ? '<details><summary>Original text</summary><pre>' + esc(c.raw) + '</pre></details>' : "") + '</div>';
}
function queueCard(l) {
  const c = S.contacts[l.id], size = l.tonnes ? l.tonnes + " tonnes" : (l.truck || "size not stated"), fl = l.agentFlags || [];
  return '<div class="qi' + (selSet("agent").has(l.id) ? " sel" : "") + '"><div class="qh"><input type="checkbox" class="cb" data-sel="' + esc(l.id) + '"' + (selSet("agent").has(l.id) ? " checked" : "") + ' aria-label="Select ' + esc(l.id) + '"><b>' + esc(l.cargo) + '</b>' + srcTag(l) + '<span class="pillx draft">Draft</span></div>' +
    '<div class="qm">' + esc(l.from || "?") + ' &rarr; ' + esc(l.to || "?") + ' &middot; ' + esc(size) + ' &middot; <b>' + esc(l.rate || "no rate") + '</b>' + (l.payment ? ' &middot; ' + esc(l.payment) : "") + ' &middot; ' + (l.region === "outside" ? "Outside" : "Local") + '</div>' +
    (c && (c.name || c.phone) ? '<div class="qc">' + esc(c.name || "") + (c.phone ? ' <a href="' + waLink(c.phone) + '" target="_blank" rel="noopener">' + esc(c.phone) + '</a>' : "") + '</div>' : "") +
    (fl.length ? '<div class="flags">' + fl.map(f => '<span class="chip">' + esc(f) + '</span>').join("") + '</div>' : "") +
    '<div class="qb"><button class="btn sm" data-act="publish" data-id="' + esc(l.id) + '">' + svg("bolt") + 'Publish</button><button class="ib" data-act="edit" data-col="loads" data-id="' + esc(l.id) + '">' + svg("edit") + 'Edit</button><button class="ib del" data-act="del" data-col="loads" data-id="' + esc(l.id) + '">' + svg("trash") + 'Delete</button></div></div>';
}
function viewAgent() {
  const on = !!settings.autoUpload, q = queue();
  const res = agentResult ? (agentResult.items.length ? '<div class="card panel"><h3>Agent result</h3><p class="sub">' + agentResult.items.length + ' load' + (agentResult.items.length === 1 ? "" : "s") + ' found' + (agentResult.skipped ? ", " + agentResult.skipped + " part" + (agentResult.skipped === 1 ? "" : "s") + " ignored (not loads)" : "") + '.</p><div class="res">' +
    agentResult.items.map(r => '<div class="ri"><span class="pillx ' + (r.published ? "ok" : "draft") + '">' + (r.published ? "Published" : "Draft") + '</span><span><b>' + esc(r.load.cargo) + '</b> ' + esc(r.load.from || "?") + ' &rarr; ' + esc(r.load.to || "?") + ' &middot; ' + esc(r.load.rate || "no rate") +
      (r.flags.length ? '<br><small>' + r.flags.map(f => esc(f.msg)).join(" &middot; ") + '</small>' : "") + '</span></div>').join("") + '</div></div>'
    : '<div class="card panel"><h3>Nothing found</h3><p class="sub">The agent could not find a load in that text' + (agentResult.skipped ? " (" + agentResult.skipped + " part" + (agentResult.skipped === 1 ? "" : "s") + " ignored)" : "") + '. A load needs at least a route (from and to), a cargo or a rate.</p></div>') : "";
  return hero({ tag: "Loads agent", title: "Loads Agent", sub: "Drop raw load information. The agent sorts it into loads and sends them to you to review." }) +
    '<div class="card panel auto"><div class="rh"><div><h3>Auto upload: <span class="' + (on ? "onx" : "offx") + '">' + (on ? "ON" : "OFF") + '</span></h3><p class="sub" style="margin-bottom:0">' + (on ? "Clean loads go live straight away, including ones sent from the Add Load form. Anything unclear still waits for your review." : "Every load waits for your review as a draft. Switch on when you are busy.") + '</p></div>' +
    '<button type="button" class="sw' + (on ? " on" : "") + '" data-act="toggle-auto" role="switch" aria-checked="' + on + '" aria-label="Auto upload"><i></i></button></div></div>' +
    '<div class="card panel"><h3>Drop raw information</h3><p class="sub">Paste WhatsApp messages or notes. You can paste many loads at once.</p>' +
    '<textarea id="agentText" class="drop" rows="7" placeholder="Example:&#10;Cement 34T Ndola to Mansa K18,000 70/30 call John 0977 123 456&#10;&#10;Maize 30T Lusaka to Ndola K19,000 50/50">' + esc(agentText) + '</textarea>' +
    '<div class="row2"><button class="btn" data-act="agent-run"' + (agentBusy ? " disabled" : "") + '>' + svg("bot") + (agentBusy ? "Working..." : "Run agent") + '</button><button class="btn ghost" data-act="agent-clear">Clear</button></div></div>' + res +
    '<div class="card panel"><h3>Awaiting your review <span class="cnt">' + q.length + '</span></h3><p class="sub">Drafts from the agent and the Add Load form. Publish when the details look right.</p>' +
    '<div id="queueArea">' + queueBody() + '</div></div>';
}
function queueBody() {
  const q = queue(), set = selSet("agent"); [...set].forEach(id => { if (!q.some(l => l.id === id)) set.delete(id); });
  if (!q.length) return '<div class="empty">Nothing waiting. New loads from the agent or the Add Load form will appear here.</div>';
  const n = set.size, allSel = n === q.length;
  return '<div class="bulkwrap">' + bulkBar(q.map(l => l.id), 1) + '</div><label class="selall"><input type="checkbox" id="selAllQ"' + (allSel ? " checked" : "") + '> Select all ' + q.length + '</label><div class="qlist">' + q.map(queueCard).join("") + '</div>';
}
async function toggleAuto() {
  const next = !settings.autoUpload;
  try { await store.setMeta("settings", { autoUpload: next }); settings.autoUpload = next; toast(next ? "Auto upload is ON" : "Auto upload is OFF"); render(); }
  catch (e) { console.error(e); toast(permMsg(e), true); }
}
async function runAgent() {
  const text = agentText.trim();
  if (!text) return toast("Paste some load information first.", true);
  if (!window.LoadsAgent) return toast("The agent did not load. Refresh the page.", true);
  agentBusy = true; render();
  const res = window.LoadsAgent.parseRaw(text), out = [];
  try {
    for (const it of res.items) {
      const auto = !!settings.autoUpload && !it.critical, data = { ...it.load, status: auto ? "Active" : "Draft" }, id = nextId("loads", S.loads);
      await store.save("loads", id, data); S.loads.unshift({ ...data, id });
      const c = { ...it.contact, loadId: id };
      if (c.name || c.phone || c.email || c.raw) { await store.save("loadContacts", id, c); S.contacts[id] = { ...c, id }; }
      out.push({ id, load: data, flags: it.flags, published: auto });
    }
    agentText = ""; toast(out.length ? out.length + " load" + (out.length === 1 ? "" : "s") + " added" : "No loads found");
  } catch (e) { console.error(e); toast(permMsg(e), true); }
  agentResult = { items: out, skipped: res.skipped }; agentBusy = false; render();
}
async function publishLoad(id) {
  const l = S.loads.find(x => x.id === id); if (!l) return;
  try { await store.save("loads", id, { status: "Active" }); l.status = "Active"; toast("Published. It is on the website now."); render(); }
  catch (e) { console.error(e); toast(permMsg(e), true); }
}

/* ---------------- router + render ---------------- */
function render() {
  if (!me) return;                       // nothing to draw until someone is signed in
  const v = $("#view"), r = route;
  $("#nav").innerHTML = NAV.map(([k, l, ic]) => '<a href="#/' + k + '" class="' + (k === r ? "on" : "") + '">' + svg(ic) + l + (k === "agent" && queue().length ? '<b class="nb">' + queue().length + '</b>' : "") + '</a>').join("") + '<hr><button id="lo">' + svg("logout") + 'Logout</button>';
  $("#lo").onclick = () => store.logout();
  v.innerHTML = r === "home" ? viewHome() : r === "agent" ? viewAgent() : r === "users" ? viewUsers() : r === "local" || r === "outside" ? viewLoads(r) : r === "news" ? viewNews() : r === "trucks" ? viewTrucks() : r === "revenue" ? viewRevenue() : viewSettings();
  v.querySelectorAll(".chart").forEach((c, i) => { const rr = revCompute(r === "home" ? homeRange : revRange); wireChart(c, rr.pts); });
  updateBell();
}
function refreshTable() {
  const area = $("#tableArea"); if (!area) return;
  area.innerHTML = route === "local" || route === "outside" ? loadsTable(route) : route === "trucks" ? trucksTable() : route === "users" ? usersTable() : route === "news" ? newsTable() : revTable();
}
function currentF() { return route === "local" || route === "outside" ? F[route] : F[route]; }
function onRoute() {
  if (!me) return; const h = (location.hash || "#/home").replace(/^#\//, ""); route = NAV.some(n => n[0] === h) ? h : "home"; document.body.classList.remove("nav-open"); if (!keepLayer) closeLayer(); render(); window.scrollTo(0, 0); }

function updateBell() {
  const items = [["local", "Draft local loads", S.loads.filter(l => l.region === "local" && l.status === "Draft").length], ["outside", "Draft outside loads", S.loads.filter(l => l.region === "outside" && l.status === "Draft").length],
    ["local", "Pending local loads", S.loads.filter(l => l.region === "local" && l.status === "Pending").length], ["outside", "Pending outside loads", S.loads.filter(l => l.region === "outside" && l.status === "Pending").length], ["news", "Draft articles", S.news.filter(n => n.status === "Draft").length]].filter(x => x[2]);
  const total = items.reduce((s, x) => s + x[2], 0), n = $("#bellN"); n.hidden = !total; n.textContent = total;
  $("#bellPop").innerHTML = '<h4>Needs attention</h4>' + (items.length ? items.map(x => '<a href="#/' + x[0] + '"><span>' + x[1] + '</span><b>' + x[2] + '</b></a>').join("") : '<div class="em">All clear. Nothing needs attention.</div>');
}
function globalSearch(q) {
  const box = $("#gsr"); q = norm(q).trim(); if (q.length < 2) { box.hidden = true; return; }
  const res = [];
  S.loads.forEach(l => { if (norm([l.id, l.cargo, l.from, l.to].join(" ")).includes(q)) res.push(["loads", l.id, l.cargo + ": " + l.from + " to " + l.to, l.region === "local" ? "Local load" : "Outside load"]); });
  S.trucks.forEach(t => { if (norm([t.id, t.title, t.going, t.company, t.plate].join(" ")).includes(q)) res.push(["trucks", t.id, t.title, "Truck"]); });
  S.news.forEach(n => { if (norm([n.id, n.title, n.category].join(" ")).includes(q)) res.push(["news", n.id, n.title, "Article"]); });
  box.innerHTML = res.length ? res.slice(0, 8).map(r => '<button data-sr="' + r[0] + '|' + esc(r[1]) + '"><span>' + esc(r[2]) + '</span><small>' + r[3] + '</small></button>').join("") : '<div class="none">No matches.</div>';
  box.hidden = false;
}

/* ---------------- events ---------------- */
document.addEventListener("click", e => {
  const t = e.target;
  if (t.closest("[data-close]")) { closeLayer(); return; }
  if (t.classList && t.classList.contains("ov")) { closeLayer(); return; }
  const sr = t.closest("[data-sr]"); if (sr) { const [c, id] = sr.dataset.sr.split("|"); $("#gsr").hidden = true; $("#gs").value = ""; editItem(c, id); return; }
  if (!t.closest(".search")) $("#gsr").hidden = true;
  if (!t.closest("#bell") && !t.closest("#bellPop")) $("#bellPop").hidden = true;
  if (!t.closest("#whoBtn") && !t.closest("#whoPop")) $("#whoPop").hidden = true;
  const pg = t.closest("[data-page]"); if (pg && !pg.disabled) { currentF().page = +pg.dataset.page; refreshTable(); return; }
  const a = t.closest("[data-act]"); if (!a) return;
  const act = a.dataset.act;
  if (act === "edit") editItem(a.dataset.col, a.dataset.id);
  else if (act === "del") delItem(a.dataset.col, a.dataset.id);
  else if (act === "new-load") loadForm(route === "outside" ? "outside" : "local");
  else if (act === "new-truck") truckForm();
  else if (act === "new-news") newsForm();
  else if (act === "new-rev") revForm();
  else if (act === "reset") { const k = route; delete F[k]; render(); }
  else if (act === "bulk-clear") { selSet(route).clear(); syncSel(); }
  else if (act === "bulk-all") { currentIds().forEach(id => selSet(route).add(id)); syncSel(); }
  else if (act === "bulk-apply") { const sel = $("#bulkStatus"); if (!sel || !sel.value) return toast("Choose a status first.", true); bulkSetStatus(sel.value, sel.options[sel.selectedIndex].text.replace(/ \(.*\)$/, "")); }
  else if (act === "bulk-publish") bulkSetStatus("Active", "Available");
  else if (act === "bulk-del") bulkDelete();
  else if (act === "publish") publishLoad(a.dataset.id);
  else if (act === "agent-run") runAgent();
  else if (act === "agent-clear") { agentText = ""; agentResult = null; render(); }
  else if (act === "toggle-auto") toggleAuto();
  else if (act === "export-users") exportUsers();
  else if (act === "import") doImport();
  else if (act === "export") doExport();
  else if (act === "save-bands") saveBands();
});
document.addEventListener("input", e => {
  const el = e.target; if (el.id === "gs") return globalSearch(el.value);
  if (el.id === "agentText") { agentText = el.value; return; }
  if (el.dataset && el.dataset.f) { const f = currentF() || (route === "revenue" ? revFilters() : {}); f[el.dataset.f] = el.value; f.page = 1; refreshTable(); }
});
document.addEventListener("change", e => {
  const el = e.target;
  if (el.tagName === "SELECT" && el.dataset && el.dataset.f) { const f = currentF(); f[el.dataset.f] = el.value; f.page = 1; refreshTable(); }
  if (el.classList && el.classList.contains("cb")) { const set = selSet(route); if (el.checked) set.add(el.dataset.sel); else set.delete(el.dataset.sel); syncSel(); return; }
  if (el.id === "selAll" || el.id === "selAllQ") {
    const ids = currentIds(), f = currentF() || {}, page = route === "agent" ? 1 : (f.page || 1), pageIds = route === "agent" ? ids : ids.slice((page - 1) * PER, page * PER), set = selSet(route);
    pageIds.forEach(id => el.checked ? set.add(id) : set.delete(id)); document.querySelectorAll(".cb").forEach(cb => { cb.checked = set.has(cb.dataset.sel); }); syncSel(); return;
  }
  if (el.id === "hRange") { homeRange = el.value; render(); }
  if (el.id === "rRange") { revRange = el.value; render(); }
});
document.addEventListener("keydown", e => { if (e.key === "Escape") closeLayer(); });
$("#menuBtn").onclick = () => document.body.classList.toggle("nav-open");
$("#scrim").onclick = () => document.body.classList.remove("nav-open");
$("#bell").onclick = () => { $("#bellPop").hidden = !$("#bellPop").hidden; $("#whoPop").hidden = true; };
$("#whoBtn").onclick = () => { $("#whoPop").hidden = !$("#whoPop").hidden; $("#bellPop").hidden = true; };
window.addEventListener("hashchange", onRoute);

/* ---------------- login + access gate ---------------- */
function showGate(html) { $("#boot").hidden = true; $("#app").hidden = true; $("#gate").hidden = false; $("#gbox").innerHTML = html; }
const gateHead = '<img class="lg" src="images/logo.png" alt="Dispatch"><h1>Dispatch Admin</h1>';
function showLogin(msg, ok) {
  me = null;
  showGate(gateHead + '<p class="s">Sign in to manage the website.</p><form id="lf" novalidate><label for="le">Email</label><input id="le" type="email" autocomplete="username" inputmode="email"><label for="lp">Password</label><input id="lp" type="password" autocomplete="current-password">' +
    (msg ? '<div class="' + (ok ? "okm" : "err") + '">' + esc(msg) + '</div>' : "") + '<button class="btn" type="submit">Sign in</button></form><button class="lnk" id="lfg" type="button">Forgot password?</button>' + (SITE_URL ? '<a class="lnk" href="' + esc(SITE_URL) + '">&larr; Back to website</a>' : ''));
  $("#lf").onsubmit = async e => {
    e.preventDefault(); const em = $("#le").value.trim(), pw = $("#lp").value; if (!em || !pw) return showLogin("Enter your email and password.");
    const b = $("#lf button"); b.disabled = true; b.textContent = "Signing in...";
    try { await store.login(em, pw); } catch (err) { showLogin(store.friendly(err)); }
  };
  $("#lfg").onclick = async () => { const em = $("#le").value.trim(); if (!em) return showLogin("Type your email first, then tap Forgot password."); try { await store.reset(em); showLogin("Reset link sent. Check your inbox and spam folder.", true); } catch (err) { showLogin(store.friendly(err)); } };
}
function showDenied(u) {
  me = null;
  showGate(gateHead + '<p class="s">This account is not an administrator yet.</p><ol><li>In the Firebase console open <b>Firestore Database</b>.</li><li>Create a collection called <code>admins</code>.</li><li>Add a document whose ID is exactly this user ID:<br><code>' + esc(u.uid) + '</code></li><li>Add one field, for example <code>role</code> = <code>owner</code>, save, then refresh this page.</li></ol><button class="btn ghost" id="dn">Sign out</button>');
  $("#dn").onclick = () => store.logout();
}
async function enter(u) {
  me = u; $("#boot").hidden = false; $("#gate").hidden = true;
  try { await loadAll(); } catch (e) { console.error(e); return showGate(gateHead + '<p class="s">Could not load your data.</p><div class="err">' + esc(permMsg(e)) + '</div><button class="btn ghost" id="dn" style="margin-top:14px;width:100%">Sign out</button>'), $("#dn").onclick = () => store.logout(); }
  $("#boot").hidden = true; $("#app").hidden = false; $("#demoBar").hidden = !DEMO;
  const nm = u.displayName || (u.email || "A").split("@")[0]; $("#av").textContent = nm.charAt(0).toUpperCase(); $("#whoName").textContent = nm.charAt(0).toUpperCase() + nm.slice(1);
  $("#whoPop").innerHTML = '<div class="em">' + esc(u.email || "") + '</div>' + (SITE_URL ? '<a href="' + esc(SITE_URL) + '" target="_blank" rel="noopener">View website</a>' : '') + '<button id="lo2">Logout</button>';
  $("#lo2").onclick = () => store.logout();
  onRoute();
}
(async function boot() {
  try { store = await createStore(); }
  catch (e) { console.error(e); return showGate(gateHead + '<p class="s">The admin panel could not start.</p><div class="err">' + esc(e.message || "Unknown error") + '</div>'); }
  store.onUser(async u => {
    if (!u) return showLogin();
    if (!(await store.isAdmin(u.uid))) return showDenied(u);
    enter(u);
  });
})();

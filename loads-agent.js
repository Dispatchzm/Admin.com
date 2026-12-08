/* =====================================================================
   DISPATCH LOADS AGENT
   Turns raw text (e.g. WhatsApp messages) or form answers into clean
   load records. It runs in the browser: no server, no keys, no cost.
   It is a careful rule-based reader, not an AI: anything it is unsure
   about is flagged, and flagged loads always wait for human review.
   ===================================================================== */
(function (root) {
  "use strict";

  var ZM = ["Lusaka","Kafue","Chilanga","Chongwe","Mazabuka","Monze","Choma","Kalomo","Zimba","Livingstone","Sesheke","Senanga","Mongu","Kaoma","Mumbwa","Kapiri Mposhi","Kabwe","Mkushi","Serenje",
    "Ndola","Kitwe","Chingola","Mufulira","Luanshya","Chililabombwe","Solwezi","Kasama","Mansa","Kashikishi","Mpulungu","Mbala","Mpika","Chinsali","Isoka","Nakonde","Chipata","Katete","Petauke",
    "Nyimba","Kapiri","Kalulushi","Chambishi","Mpongwe","Lufwanyama","Kansanshi","Lumwana","Lundazi","Samfya","Kawambwa","Luwingu","Mwinilunga","Siavonga","Chirundu","Copperbelt","Macopolo","Linda"];
  var BORDER = ["Mokambo","Kasumbalesa","Kazungula","Tunduma","Sakania"];
  var FOREIGN = ["Harare","Bulawayo","Mutare","Beitbridge","Victoria Falls","Chitungwiza","Gweru","Masvingo","Mutoko","Balaka","Lilongwe","Blantyre","Mzuzu","Gaborone","Francistown","Kasane","Windhoek",
    "Walvis Bay","Johannesburg","Pretoria","Durban","Cape Town","Dar es Salaam","Dodoma","Mbeya","Lubumbashi","Kolwezi","Likasi","Maputo","Beira","Tete","Nacala","Luanda","Lobito"];
  var COUNTRIES = /\b(zimbabwe|malawi|botswana|namibia|south africa|tanzania|drc|d\.r\.c|congo|mozambique|angola)\b/i;
  var PLACES = ZM.concat(BORDER, FOREIGN);
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
  var PLACE_RE_SRC = "\\b(" + PLACES.slice().sort(function (a, b) { return b.length - a.length; }).map(esc).join("|") + ")\\b";
  var CANON = {}; PLACES.forEach(function (p) { CANON[p.toLowerCase()] = p; }); CANON["kapiri"] = "Kapiri Mposhi";
  var PLACE_ALT = PLACES.slice().sort(function (a, b) { return b.length - a.length; }).map(esc).join("|");
  var FOREIGN_SET = {}; FOREIGN.concat(BORDER).forEach(function (p) { FOREIGN_SET[p.toLowerCase()] = 1; });

  var CARGO = [[/cement/i, "Cement"], [/mealie\s*meal/i, "Mealie meal"], [/maize|\bcorn\b/i, "Maize"], [/fertili[sz]er/i, "Fertilizer"], [/\btiles?\b/i, "Tiles"], [/solar/i, "Solar panels"],
    [/drinks?\b|beverages?|\bbeer\b|\bsoda\b|juice/i, "Drinks"], [/sugar/i, "Sugar"], [/copper/i, "Copper"], [/cobalt/i, "Cobalt"], [/\bcoal\b/i, "Coal"], [/timber|\blogs\b/i, "Timber"],
    [/\bsand\b/i, "Sand"], [/stones?\b|aggregate|quarry/i, "Stone"], [/soya|\bsoy\b/i, "Soya"], [/wheat/i, "Wheat"], [/diesel|petrol|\bfuel\b/i, "Fuel"], [/steel|rebar|\biron\b/i, "Steel"],
    [/cooking\s*oil/i, "Cooking oil"], [/flour/i, "Flour"], [/\bsalt\b/i, "Salt"], [/tobacco/i, "Tobacco"], [/cotton/i, "Cotton"], [/groceries|fmcg/i, "Groceries"], [/furniture/i, "Furniture"],
    [/bricks?\b/i, "Bricks"], [/gypsum/i, "Gypsum"], [/limestone/i, "Limestone"], [/\blime\b/i, "Lime"], [/clinker/i, "Clinker"], [/manganese/i, "Manganese"], [/sulph(ur|uric)/i, "Sulphur"], [/chemicals?/i, "Chemicals"], [/\bbran\b/i, "Bran"], [/building\s*materials?/i, "Building materials"], [/general\s*(cargo|goods|load)/i, "General cargo"]];
  var TRUCKS = [[/super\s?-?link/i, "Super Link"], [/tri-?\s?axle/i, "Triaxle"], [/\blink\b/i, "Link"], [/\bsemi\b/i, "Semi"], [/flat\s?-?beds?/i, "Flat bed"], [/tippers?/i, "Tipper"], [/tankers?/i, "Tanker"],
    [/reefer|refrigerat/i, "Reefer"], [/tautliner/i, "Tautliner"], [/low\s?-?bed/i, "Low bed"], [/rigid/i, "Rigid"], [/drop\s?-?side/i, "Dropside"], [/pan\s?trailer/i, "Pan trailer"],
    [/open\s?trailer/i, "Open trailer"], [/double\s?stance/i, "Double stance"], [/containers?\b/i, "Container"]];

  function today() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
  function cap(s) { s = String(s || "").trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function titleWords(s) { return String(s || "").trim().replace(/\s+/g, " ").replace(/(^|[\s(\/-])([a-z])/g, function (m, a, b) { return a + b.toUpperCase(); }); }
  function clean(s) {
    return String(s || "").replace(/\r/g, "").replace(/[\u200B-\u200F\uFEFF]/g, "")
      .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, function (c) { return c === "\u27A1" ? " -> " : " "; })
      .replace(/[*_~`]/g, "").replace(/[ \t]+/g, " ");
  }

  /* ---------- pieces ---------- */
  function takePhones(t) {
    var phones = [];
    t = t.replace(/\+?\d[\d\s-]{7,16}\d/g, function (m) {
      var d = m.replace(/\D/g, "");
      if (/^0[79]\d{8}$/.test(d)) { phones.push("+260" + d.slice(1)); return " "; }
      if (/^260[79]\d{8}$/.test(d)) { phones.push("+" + d); return " "; }
      if (d.length >= 9 && d.length <= 13 && !/^(\d)\1+$/.test(d) && /^\+/.test(m.trim())) { phones.push("+" + d); return " "; }
      return m;
    });
    return { text: t, phones: phones };
  }
  function takeAmounts(t) {
    var found = [], usd = false;
    function bad(idx, len) {
      var after = t.slice(idx + len, idx + len + 24), before = t.slice(Math.max(0, idx - 14), idx);
      return /^\s*(?:\w+\s){0,2}commission/i.test(after) || /(less|minus|commission|total|only)\s*$/i.test(before);
    }
    function push(v, cur, idx, len) { if (v >= 100 && !bad(idx, len)) found.push({ v: v, cur: cur, idx: idx }); }
    var m, num = function (s, k) { var v = parseFloat(s.replace(/,/g, "")); return k ? v * 1000 : v; };
    var A = /\b(?:K|ZMW|ZK|KW)\s?(\d[\d,]*(?:\.\d+)?)(\s?k\b)?/gi; while ((m = A.exec(t))) push(num(m[1], m[2]), "K", m.index, m[0].length);
    var B = /(?:\$|\bUSD\s?)\s?(\d[\d,]*(?:\.\d+)?)(\s?k\b)?/gi; while ((m = B.exec(t))) { push(num(m[1], m[2]), "$", m.index, m[0].length); usd = true; }
    var C = /(\d[\d,]*(?:\.\d+)?)(\s?k)?\s?(kwacha|zmw|usd|dollars?)\b/gi; while ((m = C.exec(t))) { var c = /usd|dollar/i.test(m[3]) ? "$" : "K"; if (c === "$") usd = true; push(num(m[1], m[2]), c, m.index, m[0].length); }
    var D = /\b(?:rate|price|offer(?:ing)?|paying|pays?|@)\s*(?:is|of|:|=|-)?\s*(\d[\d,]{3,}|\d{1,3}\s?k)\b/gi;
    while ((m = D.exec(t))) { var s = m[1].replace(/\s?k$/i, ""), k = /k$/i.test(m[1]); push(num(s, k), usd ? "$" : "K", m.index, m[0].length); }
    if (!found.length) { var E = /(?:^|[\s(])(\d{2,3})\s?k\b/gi; while ((m = E.exec(t))) push(parseInt(m[1], 10) * 1000, "K", m.index, m[0].length); }
    var seen = {}, uniq = found.filter(function (a) { var key = a.cur + a.v; if (seen[key]) return false; seen[key] = 1; return true; });
    return uniq;
  }
  function rateText(am) {
    if (!am.length) return "";
    var cur = am[0].cur, vals = am.filter(function (a) { return a.cur === cur; }).map(function (a) { return a.v; });
    var lo = Math.min.apply(0, vals), hi = Math.max.apply(0, vals), p = cur === "$" ? "$" : "K";
    return lo === hi ? p + fmt(lo) : p + fmt(lo) + " \u2013 " + p + fmt(hi);
  }
  function findPlaces(t) {
    var re = new RegExp(PLACE_RE_SRC, "gi"), out = [], m;
    while ((m = re.exec(t))) {
      var end = m.index + m[0].length, q = /^\s*\(([^)]{1,30})\)/.exec(t.slice(end)), name = CANON[m[0].toLowerCase()] || m[0];
      out.push({ name: name, qual: q ? q[1].trim() : "", start: m.index, end: q ? end + q[0].length : end });
      if (q) re.lastIndex = end + q[0].length;          // skip the bracket text so it is not read as another place
    }
    return out;
  }
  var CONNECT = /^\s*(?:(?:going|heading|moving|delivering|delivered|loading|offloading|goes|up)\s+)?(?:to|->|=>|\u2192|>|\u2013|\u2014|-|~|\/|towards|2)\s*$/i;
  function placeLabel(p) { return p.name + (p.qual ? " (" + cap(p.qual) + ")" : ""); }
  function route(t) {
    t = t.replace(new RegExp("\\bvia\\s+(?:" + PLACE_ALT + ")(?:\\s*\\([^)\\n]*\\))?", "gi"), " ");
    var lab = {};
    t.split("\n").forEach(function (line) {
      var a = /^\s*(?:from|loading(?:\s*point)?|load\s*from|origin|pick\s?-?up|collection)\s*[:=\-]\s*(.+)$/i.exec(line); if (a && !lab.from) lab.from = a[1];
      var b = /^\s*(?:to|offloading(?:\s*point)?|destination|deliver(?:y)?|drop\s?-?off)\s*[:=\-]\s*(.+)$/i.exec(line); if (b && !lab.to) lab.to = b[1];
    });
    if (lab.from && lab.to) {
      var fix = function (v) { var p = findPlaces(v)[0]; var raw = v.replace(/[.,;]+$/, "").trim().slice(0, 60); return p && p.start === 0 ? placeLabel(p) : titleWords(raw); };
      return { from: fix(lab.from), to: fix(lab.to), found: true };
    }
    var pl = findPlaces(t);
    for (var i = 0; i < pl.length - 1; i++) if (CONNECT.test(t.slice(pl[i].end, pl[i + 1].start))) return { from: placeLabel(pl[i]), to: placeLabel(pl[i + 1]), found: true };
    var stripped = t; CARGO.forEach(function (c) { stripped = stripped.replace(c[0], " "); });
    var g = /([A-Z][A-Za-z'.]+(?: [A-Z][A-Za-z'.]+){0,2})(?: ?\([^)\n]{1,25}\))? ?(?:\bto\b|->|=>|\u2192|\u2013|\u2014|>) ?([A-Z][A-Za-z'.]+(?: [A-Z][A-Za-z'.]+){0,2})/.exec(stripped);
    if (g) return { from: g[1].trim(), to: g[2].trim(), found: true, guessed: true };
    return { from: "", to: "", found: false };
  }
  function hasRoute(line) { return route(clean(line)).found; }
  function cargoOf(t, labelled) {
    for (var i = 0; i < CARGO.length; i++) if (CARGO[i][0].test(t)) return CARGO[i][1];
    var m = /^\s*(?:cargo|goods|commodity|product|load)\s*[:=\-]\s*(.+)$/im.exec(t) || (labelled || null);
    return m ? cap(String(m[1] || m).trim().replace(/[.,;]+$/, "").slice(0, 60)) : "";
  }
  function notesOf(t) {
    var n = [];
    if (/\b(urgent|asap)\b/i.test(t)) n.push("Urgent");
    if (/\bconfirmed\b/i.test(t)) n.push("Confirmed");
    if (/\bloading\s+now\b/i.test(t)) n.push("Loading now");
    if (/\btarp(aulin)?s?\b/i.test(t)) n.push("Needs tarpaulin");
    if (/\b(loading|ready)\s+(today|tonight|tomorrow)\b/i.test(t)) n.push(cap(/\b(?:loading|ready)\s+(today|tonight|tomorrow)\b/i.exec(t)[0].toLowerCase()));
    var v = new RegExp("\\bvia\\s+(" + PLACE_ALT + ")\\b", "i").exec(t) || /\bvia\s+([A-Za-z][A-Za-z' ]{1,24}?)(?=\s*(?:\n|,|\.|$|\d))/i.exec(t);
    if (v) n.push("Via " + (CANON[v[1].toLowerCase()] || titleWords(v[1].trim())));
    return n.join(" \u00b7 ");
  }
  function trucksOf(t) {
    var out = [];
    TRUCKS.map(function (x) { var m = x[0].exec(t); return m ? { i: m.index, l: x[1] } : null; }).filter(Boolean).sort(function (a, b) { return a.i - b.i; })
      .forEach(function (x) { if (out.indexOf(x.l) < 0) out.push(x.l); });
    return out.slice(0, 3).join(" / ");
  }
  function paymentOf(t) {
    var m, re = /\b(\d{2})\s*[\/:]\s*(\d{2})\b/g;
    while ((m = re.exec(t))) if (+m[1] + +m[2] === 100) return m[1] + "/" + m[2];
    if (/\b100\s?%/.test(t) || /\b(full payment|pay in full|cash on loading)\b/i.test(t)) return "100%";
    return "";
  }

  /* ---------- one block of text -> one load ---------- */
  function parseBlock(raw, opts) {
    opts = opts || {};
    var flags = [], t = clean(raw);
    if (/https?:\/\/|www\./i.test(t)) { flags.push({ code: "link", msg: "Contains a web link", critical: true }); t = t.replace(/https?:\/\/\S+|www\.\S+/gi, " "); }
    var em = /[\w.+-]+@[\w-]+\.[\w.-]+/.exec(t); if (em) t = t.replace(em[0], " ");
    var ph = takePhones(t); t = ph.text;
    var am = takeAmounts(t), rate = rateText(am);
    var rt = route(t);
    var cargo = cargoOf(t), truck = trucksOf(t), payment = paymentOf(t);
    var tonnes = "", totalLoads = "", mm;
    if ((mm = /(\d+)\s*[x\u00d7]\s*(\d+(?:\.\d+)?)\s?(?:t|ton|tons|tonne|tonnes)\b/i.exec(t))) { totalLoads = mm[1] + " trucks"; tonnes = mm[2]; }
    var tn = /\b(\d+(?:\.\d+)?)\s?(?:t|ton|tons|tonne|tonnes|mt)\b/i.exec(t.replace(/\b(?:total|volume|approx\.?|about|around|monthly)\s*(?:of\s*)?\d[\d,]*\s?(?:t|tons?|tonnes?|mt)\b/ig, " "));
    if (!tonnes && tn) { var v = parseFloat(tn[1]); if (v > 60) totalLoads = fmt(v) + " Tonnes"; else tonnes = String(v); }
    var tot = /\b(?:total|volume|approx\.?|about|around|monthly)\s*(?:of\s*)?(\d[\d,]*)\s?(?:t|tons?|tonnes?|mt)\b/i.exec(t); if (tot) totalLoads = fmt(parseFloat(tot[1].replace(/,/g, ""))) + " Tonnes";
    var nt = /\b(\d+)\s*(?:trucks?|vehicles?)\b/i.exec(t); if (nt && !totalLoads) totalLoads = nt[1] + (+nt[1] === 1 ? " truck" : " trucks");
    var name = "", nm = /(?:^|\n)\s*(?:name|contact person|company|posted by)\s*[:=\-]\s*([A-Za-z][\w .&'-]{1,40})/im.exec(t) ||
      /\b(?:[Cc]all|[Cc]ontact|[Ww]hats[Aa]pp|WA|[Aa]sk for|[Tt]ext)\s+([A-Z][a-z]+(?: [A-Z][a-z]+)?)\b(?=\s*(?:on|at|:|\+|\d|$|\n))/.exec(raw);
    if (nm && !/^(me|us|now|on|at|the|for|today|anytime)$/i.test(nm[1].trim())) name = nm[1].trim();
    var foreign = false;
    if (COUNTRIES.test(t) || /\bUSD\b|\$/.test(t)) foreign = true;
    if (rt.found) [rt.from, rt.to].forEach(function (s) { var p = findPlaces(s)[0]; if (p && FOREIGN_SET[p.name.toLowerCase()] && !/zambia/i.test(p.qual)) foreign = true; });
    var region = foreign ? "outside" : "local";
    if (!rt.found) flags.push({ code: "route", msg: "Route (from/to) not found", critical: true });
    else if (rt.guessed) flags.push({ code: "guess", msg: "Places guessed, please check the route", critical: true });
    if (!cargo) flags.push({ code: "cargo", msg: "Cargo not found", critical: true });
    if (!rate) flags.push({ code: "rate", msg: "Rate not found", critical: true });
    else if (am.length > 2) flags.push({ code: "rates", msg: "Several rates found, please check", critical: false });
    if (!tonnes && !truck) flags.push({ code: "size", msg: "Tonnes / truck type not stated", critical: false });
    if (!payment) flags.push({ code: "pay", msg: "Payment terms not found", critical: false });
    if (!ph.phones.length && !opts.noPhone) flags.push({ code: "phone", msg: "No contact number found", critical: false });
    if (/(.)\1{9,}/.test(t)) flags.push({ code: "spam", msg: "Looks like spam", critical: true });
    var variants = [], pm, PR = /(\d+(?:\.\d+)?)\s?(?:t|ton|tons|tonne|tonnes)\b\s*[:\-=@]?\s*(K|ZMW|ZK|\$)\s?(\d[\d,]*(?:\.\d+)?)(\s?k\b)?/gi;
    while ((pm = PR.exec(t))) { var pv = parseFloat(pm[3].replace(/,/g, "")) * (pm[4] ? 1000 : 1); if (pv >= 100) variants.push({ tonnes: String(parseFloat(pm[1])), cur: pm[2] === "$" ? "$" : "K", v: pv }); }
    var distinct = {}; variants = variants.filter(function (x) { if (distinct[x.tonnes]) return false; distinct[x.tonnes] = 1; return true; });
    var load = { region: region, cargo: cargo || "Not stated", tonnes: tonnes, truck: truck, from: rt.from, to: rt.to, payment: payment, totalLoads: totalLoads, rate: rate, note: notesOf(t),
      status: "Draft", posted: today(), source: opts.source || "agent", agentFlags: flags.map(function (f) { return f.msg; }) };
    var contact = { name: name, phone: ph.phones[0] || "", email: em ? em[0] : "", kind: "", raw: String(raw).trim().slice(0, 2500), source: opts.source || "agent" };
    return { load: load, contact: contact, flags: flags, critical: flags.some(function (f) { return f.critical; }), variants: variants.length >= 2 ? variants : null };
  }

  /* ---------- a pasted pile of text -> many loads ---------- */
  var LABEL_LINE = /^[-\u2022*\u25AA]?\s*(rate|price|pay|payment|terms|truck|trucks|weight|tonnes?|cargo|goods|contact|call|phone|tel|whatsapp|name|note|notes|from|to|loading|offloading|destination|origin|total)\b/i;
  var START_LINE = /^(?:\d+[\).:]\s|[-\u2022*\u25AA\u25B6\u25BA\u27A1]\s|load\s*\d*\s*[:#-]|loads?\b)/i;
  function splitBlocks(text) {
    var lines = clean(text).split("\n").map(function (s) { return s.trim(); }), blocks = [], cur = [];
    lines.forEach(function (line) {
      if (!line) { if (cur.length) { blocks.push(cur); cur = []; } return; }
      var curHas = cur.some(hasRoute);
      if (cur.length && curHas && !LABEL_LINE.test(line) && (START_LINE.test(line) || hasRoute(line))) { blocks.push(cur); cur = []; }
      cur.push(line);
    });
    if (cur.length) blocks.push(cur);
    var texts = blocks.map(function (b) { return b.join("\n"); }), merged = [];
    texts.forEach(function (b) {
      var prev = merged.length ? merged[merged.length - 1] : null;
      if (prev !== null && hasRoute(prev) && isDetailOnly(b)) merged[merged.length - 1] = prev + "\n" + b; else merged.push(b);
    });
    return merged;
  }
  function isDetailOnly(b) {
    var t = clean(b);
    if (hasRoute(t)) return false;
    for (var i = 0; i < CARGO.length; i++) if (CARGO[i][0].test(t)) return false;        // a new cargo starts a new load
    return takePhones(t).phones.length > 0 || !!paymentOf(t) || /^\s*[-\u2022*]?\s*(call|contact|whatsapp|wa|phone|tel|payment|pay|terms|rate|price|note|notes|urgent|truck|trucks)\b/im.test(t) ||
      /^\s*(?:\d+(?:\.\d+)?\s?(?:t|ton|tons|tonne|tonnes)\s*)?(?:K|ZMW|\$)\s?\d/im.test(t);
  }
  function parseRaw(text) {
    var out = [], skipped = 0;
    splitBlocks(text).forEach(function (b) {
      var r = parseBlock(b);
      if (!hasRoute(b) && r.load.cargo === "Not stated" && !r.load.rate) { skipped++; return; }    // chat, greetings, not a load
      if (r.variants) {
        r.variants.forEach(function (v) {
          var c = JSON.parse(JSON.stringify(r)); c.load.tonnes = v.tonnes; c.load.rate = (v.cur === "$" ? "$" : "K") + fmt(v.v);
          c.flags = c.flags.filter(function (f) { return f.code !== "rates" && f.code !== "size"; }); c.load.agentFlags = c.flags.map(function (f) { return f.msg; });
          c.critical = c.flags.some(function (f) { return f.critical; }); c.variants = null; c.split = true; out.push(c);
        });
      } else out.push(r);
    });
    return { items: out, skipped: skipped };
  }

  /* ---------- form answers -> one checked load ---------- */
  function checkForm(f) {
    var flags = [], g = function (k) { return String(f[k] == null ? "" : f[k]).trim(); };
    var joined = [g("cargo"), g("qty"), g("from"), g("to"), g("rate"), g("pay"), g("notes"), g("ttype"), g("name")].join(" \n ");
    if (/https?:\/\/|www\./i.test(joined)) flags.push({ code: "link", msg: "Contains a web link", critical: true });
    if (/(.)\1{9,}/.test(joined)) flags.push({ code: "spam", msg: "Looks like spam", critical: true });
    var strip = function (s) { return String(s).replace(/https?:\/\/\S+|www\.\S+/gi, " ").replace(/\+?\d[\d\s-]{8,16}\d/g, " ").replace(/\s+/g, " ").trim(); };
    var cargo = titleWords(strip(g("cargo"))).slice(0, 80), from = titleWords(strip(g("from"))).slice(0, 80), to = titleWords(strip(g("to"))).slice(0, 80);
    var tonnes = "", totalLoads = "", qty = g("qty"), q;
    if ((q = /(\d[\d,]*(?:\.\d+)?)/.exec(qty))) {
      var v = parseFloat(q[1].replace(/,/g, ""));
      if (/total|volume|monthly/i.test(qty) || v > 60) totalLoads = fmt(v) + " Tonnes"; else tonnes = String(v);
    }
    if (g("trucks")) totalLoads = totalLoads || (parseInt(g("trucks"), 10) + (parseInt(g("trucks"), 10) === 1 ? " truck" : " trucks"));
    var am = takeAmounts(g("rate")), rate = rateText(am);
    if (!rate && g("rate")) { var bare = /^\s*(\d[\d,]*)\s*$/.exec(g("rate")); if (bare) rate = "K" + fmt(parseFloat(bare[1].replace(/,/g, ""))); else { rate = strip(g("rate")).slice(0, 60); flags.push({ code: "rateFmt", msg: "Rate format unclear", critical: false }); } }
    if (!rate) flags.push({ code: "rate", msg: "No rate given", critical: true });
    var payment = paymentOf(g("pay")) || strip(g("pay")).slice(0, 40);
    var noteBits = [];
    if (g("notes")) noteBits.push(strip(g("notes")));
    if (g("ready")) { var d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(g("ready")); if (d) noteBits.push("Ready " + (+d[3]) + " " + ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][+d[2] - 1] + " " + d[1]); }
    var note = noteBits.join(" \u00b7 ").slice(0, 300);
    var region = /outside/i.test(g("region")) ? "outside" : "local";
    var foreign = COUNTRIES.test(joined) || [from, to].some(function (s) { var p = findPlaces(s)[0]; return p && FOREIGN_SET[p.name.toLowerCase()]; });
    if (foreign && region === "local") { region = "outside"; flags.push({ code: "region", msg: "Trip type set to Outside (foreign place found)", critical: false }); }
    var digits = g("phone").replace(/\D/g, ""), phone = "";
    if (/^0[79]\d{8}$/.test(digits)) phone = "+260" + digits.slice(1); else if (/^260[79]\d{8}$/.test(digits)) phone = "+" + digits; else if (digits.length >= 9 && digits.length <= 13) phone = (/^\+/.test(g("phone")) ? "+" : "") + digits;
    else flags.push({ code: "phone", msg: "Phone number looks wrong", critical: true });
    if (!cargo || !from || !to) flags.push({ code: "req", msg: "Cargo or route missing", critical: true });
    var raw = ["Name: " + g("name") + (g("kind") ? " (" + g("kind") + ")" : ""), "Phone: " + g("phone"), g("email") && "Email: " + g("email"), "Cargo: " + g("cargo"), "Weight / quantity: " + qty, "From: " + g("from"), "To: " + g("to"),
      "Trip: " + g("region"), g("ready") && "Ready: " + g("ready"), g("ttype") && "Truck needed: " + g("ttype"), g("trucks") && "Trucks: " + g("trucks"), g("rate") && "Rate: " + g("rate"), g("pay") && "Payment: " + g("pay"), g("notes") && "Notes: " + g("notes")]
      .filter(Boolean).join("\n").slice(0, 2500);
    var load = { region: region, cargo: cargo, tonnes: tonnes, truck: titleWords(strip(g("ttype"))).slice(0, 60), from: from, to: to, payment: payment, totalLoads: totalLoads, rate: rate, note: note,
      status: "Draft", posted: today(), source: "public-form", agentFlags: flags.map(function (x) { return x.msg; }).slice(0, 10) };
    var contact = { name: strip(g("name")).slice(0, 80), phone: phone.slice(0, 30), email: g("email").slice(0, 80), kind: g("kind").slice(0, 20), raw: raw, source: "public-form" };
    return { load: load, contact: contact, flags: flags, critical: flags.some(function (x) { return x.critical; }) };
  }

  root.LoadsAgent = { parseRaw: parseRaw, parseBlock: parseBlock, splitBlocks: splitBlocks, checkForm: checkForm };
  if (typeof module !== "undefined" && module.exports) module.exports = root.LoadsAgent;
})(typeof window !== "undefined" ? window : globalThis);

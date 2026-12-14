/* Admin data layer: Firebase (real) or demo (fake, in-memory, ?demo=1). */
export const DEMO = new URLSearchParams(location.search).has("demo");
export const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
export const pad = (n, w = 3) => String(n).padStart(w, "0");
export const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const fmtK = n => "K" + Math.round(+n || 0).toLocaleString("en-US");
export const todayStr = () => { const d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1, 2) + "-" + pad(d.getDate(), 2); };
export const fmtDate = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ""); return m ? (+m[3]) + " " + MON[+m[2] - 1] + " " + m[1] : (s || ""); };
export const DEFAULT_SETTINGS = { bands: [{ from: 0, pct: 6 }, { from: 30000, pct: 7 }, { from: 40000, pct: 8 }] };
export function commissionPct(amount, bands) { let p = bands[0].pct; bands.forEach(b => { if (amount >= b.from) p = b.pct; }); return p; }
export function maxK(rate) { let m = 0; String(rate || "").replace(/K\s*([\d,]+(?:\.\d+)?)/g, (_, n) => { m = Math.max(m, parseFloat(n.replace(/,/g, ""))); }); return m; }
export const PREFIX = { loads: "LD", trucks: "T", news: "N", revenue: "R" };
export function nextId(col, list) {
  const p = PREFIX[col]; let max = 0;
  list.forEach(x => { const m = new RegExp("^" + p + "-(\\d+)$").exec(x.id); if (m) max = Math.max(max, +m[1]); });
  return p + "-" + pad(max + 1);
}

/* Turn the built-in website data files into database records (used by Import and by demo mode). */
export function seedFromStatic(W) {
  const loads = (W.DISPATCH_LOADS || []).map(l => {
    const n = parseInt(String(l.id).replace(/\D/g, ""), 10) || 0;
    const st = l.show === false ? "Draft" : l.status === "Assigned" ? "Pending" : l.status === "Closed" ? "Completed" : "Active";
    return { id: "LD-" + pad(n), region: l.region, cargo: l.cargo, tonnes: l.tonnes || "", truck: l.truck || "", from: l.from, to: l.to,
             payment: l.payment || "", totalLoads: l.totalLoads || "", rate: l.rate || "", note: l.note || "", status: st, posted: l.posted || todayStr() };
  }).sort((a, b) => a.id < b.id ? -1 : 1);
  const trucks = (W.DISPATCH_TRUCKS || []).map((t, i) => ({
    id: "T-" + pad(i + 1), type: t.type, title: t.truck, going: t.going, rate: t.rate || "To be agreed", company: t.company || "", plate: "", location: "",
    status: t.status === "Trucks wanted" ? "Trucks wanted" : t.status === "Pending" ? "On Route" : t.status === "Busy" ? "Unavailable" : "Available", added: todayStr() }));
  const news = (W.DISPATCH_NEWS || []).slice().sort((a, b) => a.date < b.date ? -1 : 1).map((n, i) => ({
    id: "N-" + pad(i + 1), title: n.title, category: n.category, summary: n.summary, body: n.body || "",
    sourceName: n.source ? n.source.name : "", sourceUrl: n.source ? n.source.url : "", imageUrl: "", status: "Published",
    date: /^\d{4}-\d{2}$/.test(n.date) ? n.date + "-01" : n.date }));
  return { loads, trucks, news };
}

function demoRevenue() {
  const out = [], now = new Date(); let seed = 7;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const src = ["commission_local", "commission_local", "commission_outside", "listing_fee", "commission_local", "other"];
  for (let i = 0; i < 26; i++) {
    const d = new Date(now); d.setDate(d.getDate() - Math.floor(rnd() * 70));
    const s = src[i % src.length], load = s.startsWith("commission") ? Math.round((12000 + rnd() * 28000) / 500) * 500 : 0;
    const pct = load >= 40000 ? 8 : load >= 30000 ? 7 : 6;
    const amount = load ? Math.round(load * pct / 100) : Math.round((300 + rnd() * 900) / 50) * 50;
    out.push({ id: "R-" + pad(i + 1), date: d.getFullYear() + "-" + pad(d.getMonth() + 1, 2) + "-" + pad(d.getDate(), 2), source: s, loadId: "", loadLabel: "", loadAmount: load, pct: load ? pct : 0, amount, note: "Demo entry" });
  }
  return out.sort((a, b) => a.date < b.date ? 1 : -1);
}

function demoUsers() {
  const names = ["Chanda Mwila", "Mutale Banda", "Bwalya Phiri", "Natasha Zulu", "Joseph Tembo", "Mwape Lungu", "Grace Mumba", "Peter Chola", "Thandiwe Ngoma", "Kelvin Sakala", "Ruth Kunda", "Moses Daka", "Esther Musonda", "Isaac Mulenga"];
  const roles = ["Transporter with a truck", "Customer with a load", "Transporter with a truck", "Both"], now = new Date();
  return names.map((n, i) => { const d = new Date(now); d.setDate(d.getDate() - Math.floor(i * i * 0.37 + i * 2.4)); d.setHours(8 + i % 9, (i * 17) % 60, 0, 0);
    return { id: "demo-user-" + pad(i + 1, 2), name: n, phone: "+2609700000" + pad(i + 1, 2), email: n.toLowerCase().replace(/[^a-z]+/g, ".") + "@example.com", role: roles[i % roles.length], joined: d.toISOString() }; });
}
function demoStore(W) {
  const seed = seedFromStatic(W);
  const data = { loads: seed.loads, trucks: seed.trucks, news: seed.news, revenue: demoRevenue(), loadContacts: [], users: demoUsers() };
  const meta = { state: { seeded: true } };
  return {
    mode: "demo",
    onUser: cb => { setTimeout(() => cb({ uid: "demo", email: "demo@dispatch.zm" }), 0); return () => {}; },
    login: async () => {}, logout: async () => { location.reload(); }, reset: async () => {}, friendly: e => (e && e.message) || "Error",
    isAdmin: async () => true,
    list: async n => JSON.parse(JSON.stringify(data[n])),
    save: async (n, id, d) => { const i = data[n].findIndex(x => x.id === id), rec = { ...d, id }; if (i >= 0) data[n][i] = rec; else data[n].unshift(rec); },
    remove: async (n, id) => { data[n] = data[n].filter(x => x.id !== id); },
    getMeta: async id => meta[id] || null,
    setMeta: async (id, d) => { meta[id] = { ...(meta[id] || {}), ...d }; }
  };
}

async function firebaseStore() {
  const A = await import("./auth.js");
  const FS = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");
  if (!A.configured) throw new Error("Firebase is not set up yet. Add your keys to firebase-config.js.");
  const db = A.db;
  return {
    mode: "firebase",
    onUser: A.onUser, login: A.logIn, logout: A.logOut, reset: A.resetPassword, friendly: A.friendly,
    async isAdmin(uid) { try { return (await FS.getDoc(FS.doc(db, "admins", uid))).exists(); } catch (e) { return false; } },
    async list(n) { const s = await FS.getDocs(FS.collection(db, n)); return s.docs.map(d => ({ ...d.data(), id: d.id })); },
    async save(n, id, data) { await FS.setDoc(FS.doc(db, n, id), { ...data, updatedAt: FS.serverTimestamp() }, { merge: true }); },
    async remove(n, id) { await FS.deleteDoc(FS.doc(db, n, id)); },
    async getMeta(id) { try { const d = await FS.getDoc(FS.doc(db, "meta", id)); return d.exists() ? d.data() : null; } catch (e) { return null; } },
    async setMeta(id, data) { await FS.setDoc(FS.doc(db, "meta", id), data, { merge: true }); }
  };
}

export async function createStore() { return DEMO ? demoStore(window) : firebaseStore(); }

// Connects the phones to the TV through public message relays (MQTT). No account needed.
// The TV owns the game and saves it in its own browser. It sends the whole game to the phones
// every few seconds and on every change. Phones send small requests and repeat them until the
// TV confirms. Everything is encrypted with a key that only travels inside the QR code.
const RELAYS = window.TEST_RELAYS || ["wss://broker.emqx.io:8084/mqtt", "wss://broker.hivemq.com:8884/mqtt"];
const IS_TV = !!document.getElementById("h-lobby");
const $ = id => document.getElementById(id);
const show = id => document.querySelectorAll(".screen").forEach(s => s.classList.toggle("active", s.id === id));
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function banner(text) { $("banner").textContent = text; $("banner").hidden = !text; }
function dbError(e) { console.error(e); banner("Something went wrong. Refresh this page. Your game is saved."); }
const NOW = { now: true };
let clockOffset = null;
const serverNow = () => Date.now() + (clockOffset || 0);
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

// ---- room and key ----
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
let room = IS_TV ? store.get("nyeRoom") : location.hash.slice(1) || store.get("nyeJoined");
if (IS_TV && !room) { room = b64(crypto.getRandomValues(new Uint8Array(9))) + "." + b64(crypto.getRandomValues(new Uint8Array(16))); store.set("nyeRoom", room); }
if (!IS_TV && room) store.set("nyeJoined", room);
const [roomId, roomKey] = (room || "").split(".");
const cryptoKey = roomKey ? crypto.subtle.importKey("raw", unb64(roomKey), "AES-GCM", false, ["encrypt", "decrypt"]) : null;
async function seal(obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await cryptoKey, new TextEncoder().encode(JSON.stringify(obj))));
  const out = new Uint8Array(12 + body.length); out.set(iv); out.set(body, 12); return out;
}
async function open(bytes) {
  const b = new Uint8Array(bytes);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, await cryptoKey, b.slice(12))));
}

// ---- the shared game data, read and written by path ----
let tree = {}, loaded = IS_TV, acks = {}, queue = [];
if (IS_TV) try { const saved = JSON.parse(store.get("nyeTree")); if (saved) { tree = saved.tree; acks = saved.acks; } } catch {}
const listeners = new Set();
const parts = p => p.split("/").filter(Boolean);
const read = (t, p) => parts(p).reduce((o, k) => (o == null ? null : o[k]), t) ?? null;
function write(t, p, v) {
  const ks = parts(p), last = ks.pop(); let o = t;
  for (const k of ks) o = o[k] && typeof o[k] === "object" ? o[k] : (o[k] = {});
  if (v == null) delete o[last]; else o[last] = v;
}
// Phones show their own unconfirmed requests straight away.
function view() {
  if (IS_TV || !queue.length) return tree;
  const t = structuredClone(tree); queue.forEach(q => write(t, q.path, q.value)); return t;
}
function notify() {
  if (!loaded) return;
  const t = view();
  for (const l of [...listeners]) {
    if (!listeners.has(l)) continue;
    const v = read(t, l.path), j = JSON.stringify(v);
    if (j !== l.last) { l.last = j; l.cb({ val: () => (v === null ? null : JSON.parse(j)) }); }
  }
}
const stamp = v => JSON.parse(JSON.stringify(v), (k, x) => (x && x.now === true ? Date.now() : x));
function node(path) {
  const mine = new Set();
  const n = {
    child: p => node(path ? path + "/" + p : p),
    on(_, cb) { const l = { path, cb, last: undefined }; mine.add(l); listeners.add(l); notify(); },
    off() { mine.forEach(l => listeners.delete(l)); mine.clear(); },
    once: () => new Promise(done => { const l = { path, last: undefined, cb: s => { listeners.delete(l); done(s); } }; listeners.add(l); notify(); }),
    async set(v) {
      if (IS_TV) { if (path) write(tree, path, stamp(v)); else tree = stamp(v); changed(); }
      else { queue.push({ id: Math.max(Date.now(), (queue.at(-1) || { id: 0 }).id + 1), path, value: stamp(v), raw: v }); notify(); flush(); }
    },
    remove: () => n.set(null),
  };
  return n;
}
const root = node("");

// ---- relays ----
const clients = [], topic = `nyejeopardy/${roomId}`;
const publish = (sub, bytes, opts) => clients.forEach(c => c.connected && c.publish(`${topic}/${sub}`, bytes, opts));

// TV side
let version = 0, sending = false, again = false;
function changed() { store.set("nyeTree", JSON.stringify({ tree, acks })); notify(); broadcast(); }
async function broadcast() {
  if (sending) { again = true; return; }
  sending = true;
  try {
    const key = tree.state && tree.state.cur && tree.state.cur.key;
    const slim = { ...tree, answers: key && tree.answers && tree.answers[key] ? { [key]: tree.answers[key] } : {} };
    version = Math.max(version + 1, Date.now());
    publish("game", await seal({ version, now: Date.now(), tree: slim, acks }), { qos: 1, retain: true });
  } finally { sending = false; if (again) { again = false; broadcast(); } }
}
// Phones may only join, answer the open clue once, or place one bet.
function allowed(pid, path, value) {
  const [area, a, b, extra] = parts(path), s = tree.state || {};
  if (extra || !/^p[a-z0-9]+$/.test(pid) || !value) return false;
  if (area === "players") return a === pid && !b && typeof value.name === "string" && value.name.length <= 14;
  if (area === "answers") return b === pid && s.phase === "clue" && s.cur.key === a && !read(tree, path) && !!read(tree, "players/" + pid) && typeof value.text === "string" && value.text.length <= 60;
  return false;
}
const allowedBet = (pid, path, value) => path === "bets/" + pid && tree.state && tree.state.phase === "bet" && read(tree, path) === null && !!read(tree, "players/" + pid) && Number.isFinite(value);
function receive({ pid, id, path, value }) {
  if (id <= (acks[pid] || 0)) return broadcast();
  acks[pid] = id;
  if (allowed(pid, path, value) || allowedBet(pid, path, value)) write(tree, path, stamp(value));
  changed();
}
// Phone side
let lastHeard = 0, seen = 0;
async function flush() {
  if (!queue.length) return;
  const { id, path, raw } = queue[0];
  publish("up", await seal({ pid: store.get("nyeId"), id, path, value: raw }), { qos: 1 });
}
function hear(msg, live) {
  const off = msg.now - Date.now();
  if (clockOffset === null || off > clockOffset) clockOffset = off; // the least delayed message is the most accurate
  if (live) lastHeard = Date.now();
  if (msg.version <= seen) return;
  seen = msg.version; tree = msg.tree; acks = msg.acks || {}; loaded = true;
  const done = acks[store.get("nyeId")] || 0, before = queue.length;
  queue = queue.filter(q => q.id > done);
  notify();
  if (queue.length && queue.length < before) flush();
}

if (room && roomKey) {
  for (const url of RELAYS) {
    const c = mqtt.connect(url, { reconnectPeriod: 1500, connectTimeout: 8000, keepalive: 20 });
    clients.push(c);
    c.on("connect", () => { c.subscribe(`${topic}/${IS_TV ? "up" : "game"}`, { qos: 1 }); if (IS_TV) broadcast(); else flush(); });
    c.on("message", async (_, bytes, packet) => {
      let msg; try { msg = await open(bytes); } catch { return; } // not ours
      IS_TV ? receive(msg) : hear(msg, !packet.retain);
    });
    c.on("error", e => console.warn(url, e.message));
  }
  const began = Date.now();
  setInterval(() => {
    const on = clients.some(c => c.connected), waited = Date.now() - began > 8000;
    if (IS_TV) { broadcast(); banner(on || !waited ? "" : "Can't connect. Check this laptop's internet."); }
    else { flush(); banner(!waited ? "" : !on ? "No connection. Check your internet." : Date.now() - lastHeard > 12000 ? "Can't reach the TV. Make sure the game is open on it." : ""); }
  }, 2500);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) clients.forEach(c => c.connected || c.reconnect()); });
}

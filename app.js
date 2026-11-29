// =====================================================
//  KONFIGURATION – hier Kategorien & Kacheln anpassen
// =====================================================
const CATEGORIES = {
  expense: [
    { id: "food",      name: "Essen",        icon: "dining", color: "#ffd400" },
    { id: "transport", name: "Mobilität",    icon: "bike",   color: "#ff9f0a" },
    { id: "clothing",  name: "Kleidung",     icon: "shirt",  color: "#fff0a0" },
    { id: "leisure",   name: "Freizeit",     icon: "ticket", color: "#bdbdbd" },
    { id: "other",     name: "Sonstiges",    icon: "box",    color: "#5f5f5f" },
    { id: "rent",      name: "Miete",        icon: "home",   color: "#c9a400" },
    { id: "insurance", name: "Versicherung", icon: "shield", color: "#8a8a8a" },
  ],
  income: [
    { id: "salary",  name: "Lohn",      icon: "briefcase", color: "#ffd400" },
    { id: "side",    name: "Nebenjob",  icon: "receipt",   color: "#ffe866" },
    { id: "gift",    name: "Geschenk",  icon: "gift",      color: "#ffffff" },
    { id: "otherIn", name: "Sonstiges", icon: "plus",      color: "#bdbdbd" },
  ],
};
// Einzahlungen aufs Sparkonto (eigener Typ "saving", zählt nicht als Ausgabe)
const SAVINGS = { id: "savings", name: "Sparen", icon: "coins", color: "#ffffff" };

// Kacheln auf dem Startscreen ("savings" öffnet die Spar-Eingabe)
const QUICK_TILES = ["food", "transport", "clothing", "leisure", "savings", "other"];

// Alte Kategorien → neue (bestehende Buchungen werden beim Laden umgestellt)
const CATEGORY_MIGRATION = { eating: "food", coffee: "food", shopping: "clothing", household: "other" };

// Linien-Icons (24×24, stroke = currentColor)
const ICONS = {
  dining:    '<path d="M6 3v5a2 2 0 0 0 4 0V3M8 10v11M17 21V3c-2 1.5-3 4-3 7.5h3"/>',
  bike:      '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l3.5-7H16l2 7M9.5 9l3 7H6M14 6h2.5"/>',
  ticket:    '<path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z"/><path d="M14 8v1.5M14 11.25v1.5M14 14.5V16"/>',
  shirt:     '<path d="M8.5 4L3 7l2 4.5 3-1.2V20h8v-9.7l3 1.2L21 7l-5.5-3c-.6 1.6-1.9 2.5-3.5 2.5S9.1 5.6 8.5 4z"/>',
  coins:     '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
  home:      '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>',
  shield:    '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/>',
  box:       '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 13h18"/>',
  receipt:   '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  gift:      '<rect x="4" y="9" width="16" height="11" rx="1"/><path d="M3 9h18M12 9v11M12 9C10.5 6 7 5.5 7 7.5S10 9 12 9s5 .5 5-1.5S13.5 6 12 9"/>',
  plus:      '<path d="M12 5v14M5 12h14"/>',
  close:     '<path d="M6 6l12 12M18 6L6 18"/>',
  dot:       '<circle cx="12" cy="12" r="4"/>',
};
const icon = (name) => `<svg class="icon-svg" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ICONS.dot}</svg>`;

const STORAGE_KEY = "budget-app-transactions"; // alter Speicher (nur für Übernahme)
const CHART_MODE_KEY = "financebro-chart-mode";
const CURRENCY = new Intl.NumberFormat("de-CH", { style: "currency", currency: "CHF" });
const NUM = new Intl.NumberFormat("de-CH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// =====================================================
//  STATE
// =====================================================
let transactions = [];
let goals = [];
let positions = [];
let selectedMonth = currentMonthKey();
let quickCategory = null;
let chartMode = localStorage.getItem(CHART_MODE_KEY) || "sankey";

// =====================================================
//  LOKALE DATENBANK (IndexedDB)
// =====================================================
const DB_NAME = "financebro";
const TX = "transactions";
const GOALS = "goals";
const POS = "positions";
let dbPromise = null;

function openDB() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 3);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(TX)) db.createObjectStore(TX, { keyPath: "id" });
        if (!db.objectStoreNames.contains(GOALS)) db.createObjectStore(GOALS, { keyPath: "id" });
        if (!db.objectStoreNames.contains(POS)) db.createObjectStore(POS, { keyPath: "id" });
      };
      req.onsuccess = () => {
        const db = req.result;
        // Neue App-Version will die Datenbank erweitern → diese (alte) Seite gibt sie frei
        db.onversionchange = () => { db.close(); location.reload(); };
        resolve(db);
      };
      req.onerror = () => reject(req.error);
      // Eine ältere Version ist noch offen und blockiert das Update
      req.onblocked = () => alert("FinanceBro ist noch in einem anderen Fenster offen. Bitte dort schliessen, damit das Update deine Daten übernehmen kann.");
    });
  }
  return dbPromise;
}

async function dbRun(storeName, mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const result = fn(tx.objectStore(storeName));
    tx.oncomplete = () => resolve(result?.result ?? result);
    tx.onerror = () => reject(tx.error);
  });
}

const dbGetAll = (s) => dbRun(s, "readonly", (store) => store.getAll());
const dbPutMany = (s, list) => dbRun(s, "readwrite", (store) => list.forEach((x) => store.put(x)));
const dbDelete = (s, id) => dbRun(s, "readwrite", (store) => store.delete(id));

// Alte Buchungen auf das aktuelle Schema bringen
function migrateTx(t) {
  const out = { ...t, category: CATEGORY_MIGRATION[t.category] || t.category };
  if (out.category === "invest") Object.assign(out, { type: "saving", category: "savings" });
  return out;
}

async function load() {
  // Einmalige Übernahme der alten Daten aus localStorage
  const legacy = localStorage.getItem(STORAGE_KEY);
  if (legacy) {
    try {
      await dbPutMany(TX, JSON.parse(legacy) || []);
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      console.warn("Übernahme alter Daten fehlgeschlagen", e);
    }
  }
  const raw = await dbGetAll(TX);
  const list = raw.map(migrateTx);
  const changed = list.filter((t, i) => JSON.stringify(t) !== JSON.stringify(raw[i]));
  if (changed.length) await dbPutMany(TX, changed);
  return { list, goalList: await dbGetAll(GOALS), posList: await dbGetAll(POS) };
}

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));

async function addTransaction({ type, amount, category, note = "", date, goalId = null, fx = null }) {
  const t = {
    id: newId(),
    type,
    amount: Math.round(Number(amount) * 100) / 100,
    category,
    note: note.trim(),
    date: date || todayISO(),
  };
  if (type === "saving" && goalId) t.goalId = goalId;
  if (fx) t.fx = fx;

  const goal = goals.find((g) => g.id === t.goalId);
  const before = goal ? goalSaved(goal.id) : 0;

  transactions.push(t);
  if (goal && t.amount > 0) pendingFloat = { goalId: goal.id, text: `+ ${fmt(t.amount)}` };
  renderAll();
  haptic.success();
  const celebrated = goal && t.amount > 0 ? celebrate(goal, before, goalSaved(goal.id)) : false;

  try {
    await dbPutMany(TX, [t]);
  } catch (e) {
    alert("Speichern fehlgeschlagen: " + e.message);
  }
  return { t, celebrated };
}

async function updateTransaction(t) {
  transactions = transactions.map((x) => (x.id === t.id ? t : x));
  renderAll();
  haptic.success();
  try {
    await dbPutMany(TX, [t]);
  } catch (e) {
    alert("Speichern fehlgeschlagen: " + e.message);
  }
}

async function deleteTransaction(id) {
  transactions = transactions.filter((t) => t.id !== id);
  haptic.tap();
  renderAll();
  try {
    await dbDelete(TX, id);
  } catch (e) {
    alert("Löschen fehlgeschlagen: " + e.message);
  }
}

// =====================================================
//  HAPTIK (Vibration)
//  Android: Vibration API. iPhone (iOS 18+): Safari gibt beim
//  Umschalten eines <input switch> ein kurzes haptisches Feedback.
// =====================================================
const haptic = (() => {
  const canVibrate = typeof navigator.vibrate === "function";
  const iosTick = () => {
    const label = document.createElement("label");
    label.setAttribute("aria-hidden", "true");
    label.style.display = "none";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.setAttribute("switch", "");
    label.appendChild(input);
    document.head.appendChild(label);
    label.click();
    label.remove();
  };
  const run = (pattern) => {
    try {
      if (canVibrate) navigator.vibrate(pattern);
      else {
        const pulses = Array.isArray(pattern) ? Math.ceil(pattern.length / 2) : 1;
        for (let i = 0; i < pulses; i++) setTimeout(iosTick, i * 120);
      }
    } catch { /* keine Haptik verfügbar */ }
  };
  return {
    tap: () => run(8),
    success: () => run([12, 70, 18]),
  };
})();

// =====================================================
//  HELPERS
// =====================================================
const $ = (sel) => document.querySelector(sel);
const fmt = (n) => CURRENCY.format(n);

// Datum als "YYYY-MM-DD" in lokaler Zeit (nicht UTC)
function toISO(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function todayISO() {
  return toISO(new Date());
}
function parseISO(s) {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}
// Montag der aktuellen Woche
function weekStartISO() {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toISO(d);
}
function currentMonthKey() {
  return todayISO().slice(0, 7);
}
function monthLabel(key, opts = { month: "long", year: "numeric" }) {
  const [y, m] = key.split("-");
  return new Date(y, m - 1).toLocaleDateString("de-CH", opts);
}
function getCategory(id) {
  if (id === SAVINGS.id) return SAVINGS;
  return [...CATEGORIES.expense, ...CATEGORIES.income].find((c) => c.id === id)
    || { id, name: id, icon: "dot", color: "#8f8f8f" };
}
function filtered() {
  if (selectedMonth === "all") return transactions;
  return transactions.filter((t) => t.date.startsWith(selectedMonth));
}
function sumBy(list, type) {
  return list.filter((t) => t.type === type).reduce((s, t) => s + t.amount, 0);
}
function groupByCategory(list, type) {
  const map = {};
  list.filter((t) => t.type === type).forEach((t) => {
    map[t.category] = (map[t.category] || 0) + t.amount;
  });
  return Object.entries(map)
    .map(([id, value]) => ({ ...getCategory(id), value }))
    .sort((a, b) => b.value - a.value);
}
function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

let toastTimer;
function toast(msg, action = null) {
  const el = $("#toast");
  el.innerHTML = `<span>${escapeHTML(msg)}</span>` + (action ? `<button type="button">${action.label}</button>` : "");
  if (action) el.querySelector("button").onclick = () => { el.classList.remove("show"); action.run(); };
  el.classList.toggle("has-action", !!action);
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), action ? 4000 : 2600);
}

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Zahl von "from" nach "to" hochzählen
function countUp(el, from, to, format = fmt, dur = 900) {
  const token = (el._anim = (el._anim || 0) + 1);
  if (from === to || reducedMotion()) { el.textContent = format(to); return; }
  const start = performance.now();
  const step = (now) => {
    if (el._anim !== token) return;
    const p = Math.min(1, (now - start) / dur);
    const e = 1 - Math.pow(1 - p, 3);
    el.textContent = format(from + (to - from) * e);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// Konfetti in Gelb/Weiss
function confetti() {
  if (reducedMotion()) return;
  const c = document.createElement("canvas");
  c.className = "confetti";
  document.body.appendChild(c);
  const dpr = window.devicePixelRatio || 1, W = innerWidth, H = innerHeight;
  c.width = W * dpr; c.height = H * dpr;
  const ctx = c.getContext("2d");
  ctx.scale(dpr, dpr);
  const colors = ["#ffd400", "#ffffff", "#ff9f0a", "#fff0a0"];
  const parts = Array.from({ length: 170 }, (_, i) => ({
    x: W / 2 + (Math.random() - 0.5) * W * 0.4,
    y: H * 0.4,
    vx: (Math.random() - 0.5) * 16,
    vy: -Math.random() * 15 - 7,
    w: 6 + Math.random() * 6,
    h: 9 + Math.random() * 9,
    r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.35,
    color: colors[i % colors.length],
  }));
  const DUR = 3000, start = performance.now();
  const frame = (now) => {
    const t = now - start;
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = Math.max(0, 1 - Math.max(0, t - 1800) / (DUR - 1800));
    parts.forEach((p) => {
      p.vy += 0.38; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 2)));
      ctx.restore();
    });
    if (t < DUR) requestAnimationFrame(frame); else c.remove();
  };
  requestAnimationFrame(frame);
}

// Dialoge: "Abbrechen"-Knöpfe
document.querySelectorAll("dialog [data-close]").forEach((b) =>
  b.addEventListener("click", () => b.closest("dialog").close())
);

// =====================================================
//  FREMDWÄHRUNGEN (Tageskurse der EZB via frankfurter.dev)
// =====================================================
const CURRENCIES = ["CHF", "EUR", "USD", "GBP", "AUD", "BRL", "CAD", "CNY", "CZK", "DKK", "HKD", "HUF", "IDR", "ILS",
  "INR", "ISK", "JPY", "KRW", "MXN", "MYR", "NOK", "NZD", "PHP", "PLN", "RON", "SEK", "SGD", "THB", "TRY", "ZAR"];
const FX_KEY = "financebro-fx";
const LAST_CUR_KEY = "financebro-last-currency";
let fxCache = {};
try { fxCache = JSON.parse(localStorage.getItem(FX_KEY)) || {}; } catch { fxCache = {}; }

const round2 = (n) => Math.round(n * 100) / 100;

// Kurse "1 CHF = x Fremdwährung" für ein Datum (oder heute)
async function fxRates(dateISO) {
  const key = !dateISO || dateISO >= todayISO() ? "latest" : dateISO;
  const cached = fxCache[key];
  const fresh = cached && (key !== "latest" || Date.now() - cached.fetched < 6 * 3600 * 1000);
  if (fresh) return cached;
  try {
    const res = await fetch(`https://api.frankfurter.dev/v1/${key}?base=CHF`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const j = await res.json();
    fxCache[key] = { date: j.date, fetched: Date.now(), rates: j.rates };
    const keys = Object.keys(fxCache).filter((k) => k !== "latest").sort();
    keys.slice(0, Math.max(0, keys.length - 60)).forEach((k) => delete fxCache[k]);
    try { localStorage.setItem(FX_KEY, JSON.stringify(fxCache)); } catch { /* voll */ }
    return fxCache[key];
  } catch (e) {
    if (cached) return cached;              // veralteter Kurs ist besser als keiner
    if (fxCache.latest) return fxCache.latest;
    throw new Error("Kein Wechselkurs verfügbar – bitte kurz online gehen.");
  }
}

// Betrag in Fremdwährung → CHF (+ Angaben zur Umrechnung)
async function toCHF(amount, cur, dateISO) {
  if (!cur || cur === "CHF") return { chf: round2(amount), fx: null };
  const data = await fxRates(dateISO);
  const perCHF = data.rates[cur];
  if (!perCHF) throw new Error(`Für ${cur} gibt es keinen Kurs.`);
  const rate = 1 / perCHF; // CHF pro 1 Einheit
  return { chf: round2(amount * rate), fx: { cur, amount: round2(amount), rate: +rate.toFixed(6), date: data.date } };
}

// =====================================================
//  ZAHLENFELD (statt Handy-Tastatur)
// =====================================================
const INT_FMT = new Intl.NumberFormat("de-CH", { maximumFractionDigits: 0 });
const BACKSPACE = '<svg class="icon-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h11v14H9l-6-7z"/><path d="M12.5 9.5l5 5M17.5 9.5l-5 5"/></svg>';

class AmountPad {
  constructor(root) {
    this.root = root;
    root._pad = this;
    this.value = "0";
    this.cur = "CHF";
    this.currency = true;
    this.date = null;
    root.innerHTML = `
      <div class="pad-display">
        <select class="cur-select" aria-label="Währung">${CURRENCIES.map((c) => `<option>${c}</option>`).join("")}</select>
        <span class="cur-static">CHF</span>
        <span class="pad-value">0</span>
      </div>
      <div class="pad-hint"></div>
      <div class="pad-keys">
        ${["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "back"].map((k) =>
          `<button type="button" class="pad-key ${k === "back" ? "back" : ""}" data-k="${k}" aria-label="${k === "back" ? "Löschen" : k}">${k === "back" ? BACKSPACE : k}</button>`).join("")}
      </div>`;
    this.sel = root.querySelector(".cur-select");
    this.sel.addEventListener("change", () => { this.cur = this.sel.value; haptic.tap(); this.render(); });

    // pointerdown statt click: reagiert sofort, auch bei schnellem Tippen
    root.querySelector(".pad-keys").addEventListener("pointerdown", (e) => {
      const key = e.target.closest(".pad-key");
      if (!key) return;
      e.preventDefault();
      this.press(key.dataset.k);
      if (key.dataset.k === "back") this.holdTimer = setTimeout(() => { this.value = "0"; this.render(); haptic.success(); }, 550);
    });
    const stopHold = () => clearTimeout(this.holdTimer);
    root.addEventListener("pointerup", stopHold);
    root.addEventListener("pointerleave", stopHold);
    root.addEventListener("pointercancel", stopHold);
  }

  configure({ value = 0, cur = "CHF", currency = true, date = null, decimals = 2, unit = "" } = {}) {
    this.currency = currency;
    this.decimals = decimals;
    this.root.querySelector(".cur-static").textContent = unit || "CHF";
    this.cur = currency ? cur : "CHF";
    this.date = date;
    this.value = value > 0 ? String(+value.toFixed(decimals)) : "0";
    this.sel.value = this.cur;
    this.root.classList.toggle("no-currency", !currency);
    this.render();
  }

  get amount() { return Number(this.value) || 0; }

  press(k) {
    let v = this.value;
    if (k === "back") v = v.length > 1 ? v.slice(0, -1) : "0";
    else if (k === ".") { if (!v.includes(".")) v += "."; }
    else {
      const [int, dec] = v.split(".");
      if (dec !== undefined && dec.length >= (this.decimals ?? 2)) return this.nudge();
      if (dec === undefined && int.replace("-", "").length >= 7) return this.nudge();
      v = v === "0" ? k : v + k;
    }
    this.value = v;
    haptic.tap();
    this.render();
  }

  nudge() {
    const el = this.root.querySelector(".pad-value");
    el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake");
  }

  render() {
    const [int, dec] = this.value.split(".");
    const shown = INT_FMT.format(Number(int) || 0) + (dec !== undefined ? "." + dec : "");
    const el = this.root.querySelector(".pad-value");
    el.textContent = shown;
    el.classList.toggle("zero", this.amount === 0);
    el.classList.toggle("long", shown.length > 9);
    this.renderHint();
  }

  async renderHint() {
    const hint = this.root.querySelector(".pad-hint");
    if (!this.currency || this.cur === "CHF") { hint.textContent = ""; return; }
    const token = (this.hintToken = (this.hintToken || 0) + 1);
    hint.textContent = "Kurs wird geladen …";
    try {
      const { chf, fx } = await toCHF(this.amount || 1, this.cur, this.date);
      if (token !== this.hintToken) return;
      const rate = fx.rate.toLocaleString("de-CH", { maximumFractionDigits: 4 });
      hint.textContent = this.amount
        ? `≈ ${fmt(chf)} · 1 ${this.cur} = ${rate} CHF`
        : `1 ${this.cur} = ${rate} CHF (Kurs vom ${parseISO(fx.date).toLocaleDateString("de-CH")})`;
    } catch (e) {
      if (token === this.hintToken) hint.textContent = e.message;
    }
  }
}

// Tastatur am Computer: Ziffern, Punkt/Komma, Backspace
document.addEventListener("keydown", (e) => {
  if (e.target.closest("input, textarea, select")) return;
  const dialogs = [...document.querySelectorAll("dialog[open]")];
  const pad = dialogs.length && dialogs[dialogs.length - 1].querySelector(".pad")?._pad;
  if (!pad) return;
  if (/^[0-9]$/.test(e.key)) pad.press(e.key);
  else if (e.key === "." || e.key === ",") pad.press(".");
  else if (e.key === "Backspace") pad.press("back");
  else return;
  e.preventDefault();
});

// ---------- Betragsfelder in Formularen (öffnen das Zahlenfeld) ----------
const AmountField = {
  get(el) { return { value: Number(el.dataset.value) || 0, cur: el.dataset.cur || "CHF" }; },
  set(el, value = 0, cur = "CHF") {
    const dec = Number(el.dataset.decimals || 2);
    el.dataset.value = value > 0 ? +value.toFixed(dec) : "";
    el.dataset.cur = el.dataset.currency === "true" ? cur : "CHF";
    this.render(el);
    el.dispatchEvent(new Event("amountchange"));
  },
  render(el) {
    const { value, cur } = this.get(el);
    el.classList.toggle("empty", !(value > 0));
    el.classList.remove("invalid");
    const unit = el.dataset.unit;
    const qtyFmt = (v) => v.toLocaleString("de-CH", { maximumFractionDigits: Number(el.dataset.decimals || 2) });
    el.textContent = value > 0
      ? (unit ? `${qtyFmt(value)} ${unit}` : `${cur} ${NUM.format(value)}`)
      : `${el.dataset.placeholder} (${unit || cur})`;
  },
  setCurrencyAllowed(el, allowed) {
    el.dataset.currency = allowed ? "true" : "false";
    if (!allowed) el.dataset.cur = "CHF";
    this.render(el);
  },
  flag(el) { el.classList.add("invalid"); haptic.tap(); },
};

let quickPad, sheetPad, padTarget = null;

function initAmountInputs() {
  quickPad = new AmountPad($("#quick-pad"));
  sheetPad = new AmountPad($("#sheet-pad"));
  document.querySelectorAll(".amount-field").forEach((el) => {
    AmountField.set(el, 0, "CHF");
    el.addEventListener("click", () => {
      padTarget = el;
      const { value, cur } = AmountField.get(el);
      const dateInput = el.dataset.dateInput && document.getElementById(el.dataset.dateInput);
      sheetPad.configure({
        value, cur,
        currency: el.dataset.currency === "true",
        date: dateInput?.value || null,
        decimals: Number(el.dataset.decimals || 2),
        unit: el.dataset.unit || "",
      });
      $("#pad-title").textContent = el.dataset.placeholder;
      $("#pad-modal").showModal();
      haptic.tap();
    });
  });
  $("#pad-form").addEventListener("submit", () => {
    if (padTarget) AmountField.set(padTarget, sheetPad.amount, sheetPad.cur);
  });
}

// =====================================================
//  NAVIGATION + SWIPE
// =====================================================
const SCREENS = ["invest", "goals", "quick", "list", "stats"];
const TITLES = { goals: "Sparziele", quick: "Schnellerfassung", list: "Buchungen", stats: "Auswertung", invest: "Anlegen" };
let currentScreen = "quick";

document.querySelectorAll(".bottom-nav button").forEach((btn) => {
  btn.addEventListener("click", () => showScreen(btn.dataset.screen));
});

function showScreen(name, direction = 0) {
  if (name === currentScreen) return;
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active", "from-left", "from-right"));
  document.querySelectorAll(".bottom-nav button").forEach((b) => b.classList.remove("active"));
  if (!direction) direction = SCREENS.indexOf(name) > SCREENS.indexOf(currentScreen) ? 1 : -1;
  $(`#screen-${name}`).classList.add("active", direction > 0 ? "from-right" : "from-left");
  $(`.bottom-nav button[data-screen="${name}"]`).classList.add("active");
  $("#screen-title").textContent = TITLES[name];
  document.body.dataset.screen = name;
  currentScreen = name;
  window.scrollTo(0, 0);
  haptic.tap();
  if (name === "stats") renderStats(); // Diagramm braucht sichtbaren Container
  if (name === "goals") { goalView = new Map(); savView = null; renderGoals(); } // Animation ab 0
  if (name === "invest") { renderInvest(); refreshQuotes(); }
}

let touchStart = null;

document.addEventListener("touchstart", (e) => {
  const t = e.touches[0];
  const edge = 24; // Bildschirmränder frei lassen (iOS-Zurück-Geste)
  if (e.touches.length !== 1 || document.querySelector("dialog[open]") || !$("#chart-full").hidden ||
      e.target.closest("input, select, textarea") ||
      t.clientX < edge || t.clientX > window.innerWidth - edge) {
    touchStart = null;
    return;
  }
  touchStart = { x: t.clientX, y: t.clientY, time: Date.now() };
}, { passive: true });

document.addEventListener("touchend", (e) => {
  if (!touchStart) return;
  const t = e.changedTouches[0];
  const dx = t.clientX - touchStart.x;
  const dy = t.clientY - touchStart.y;
  const fast = Date.now() - touchStart.time < 600;
  touchStart = null;
  if (!fast || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
  if (detailGoalId) { if (dx > 0) closeGoalDetail(); return; } // Detailseite: nach rechts wischen = zurück
  if (detailPosId) { if (dx > 0) closePosDetail(); return; }

  const i = SCREENS.indexOf(currentScreen);
  const next = dx < 0 ? i + 1 : i - 1; // nach links wischen = nächste Ansicht
  if (next >= 0 && next < SCREENS.length) showScreen(SCREENS[next], dx < 0 ? 1 : -1);
}, { passive: true });

// =====================================================
//  MONATSFILTER
// =====================================================
function renderMonthFilter() {
  const months = new Set(transactions.map((t) => t.date.slice(0, 7)));
  months.add(currentMonthKey());
  const sorted = [...months].sort().reverse();
  const sel = $("#month-filter");
  sel.innerHTML =
    sorted.map((m) => `<option value="${m}">${monthLabel(m)}</option>`).join("") +
    `<option value="all">Alle</option>`;
  sel.value = selectedMonth;
}

$("#month-filter").addEventListener("change", (e) => {
  selectedMonth = e.target.value;
  renderAll();
});

// =====================================================
//  SCREEN 0: SPARZIELE
// =====================================================
const savings = () => transactions.filter((t) => t.type === "saving");
const sumAmounts = (list) => list.reduce((s, t) => s + t.amount, 0);
const goalSaved = (id) => sumAmounts(savings().filter((t) => t.goalId === id));
const freeSaved = () => {
  const ids = new Set(goals.map((g) => g.id));
  return sumAmounts(savings().filter((t) => !ids.has(t.goalId)));
};
const availableFor = (goalId) => (goalId ? goalSaved(goalId) : freeSaved());

const MILESTONES = [
  { pct: 25, text: "25 % geschafft – guter Start!" },
  { pct: 50, text: "Halbzeit! 50 % erreicht" },
  { pct: 75, text: "75 % – fast geschafft!" },
];

// Meilenstein oder Ziel erreicht? → feiern
function celebrate(goal, before, after) {
  const pb = (before / goal.target) * 100, pa = (after / goal.target) * 100;
  if (pb < 100 && pa >= 100) {
    setTimeout(confetti, 350);
    setTimeout(haptic.success, 500);
    toast(`Ziel erreicht: ${goal.name}`);
    return true;
  }
  const m = [...MILESTONES].reverse().find((x) => pb < x.pct && pa >= x.pct);
  if (m) { toast(m.text); return true; }
  return false;
}

let goalView = new Map(); // zuletzt angezeigte Werte je Ziel (für Animationen)
let savView = null;       // zuletzt angezeigte Werte der Sparkonto-Karte
let pendingFloat = null;  // "+ CHF 50" über einer Zielkarte

const RING_R = 42, RING_C = 2 * Math.PI * RING_R;
const ringOffset = (pct) => RING_C * (1 - Math.min(Math.max(pct, 0), 100) / 100);
const pctText = (v) => `${Math.floor(v)}%`;

function monthsBetween(fromISO, toISO) {
  const [y1, m1] = fromISO.split("-").map(Number);
  const [y2, m2] = toISO.split("-").map(Number);
  return (y2 - y1) * 12 + (m2 - m1);
}
function addMonths(iso, n) {
  const d = parseISO(iso);
  d.setDate(1);
  d.setMonth(d.getMonth() + n);
  return toISO(d);
}
const shortMonth = (iso) => parseISO(iso).toLocaleDateString("de-CH", { month: "short", year: "numeric" });

// Wie viele Monate in Folge wurde (netto) gespart?
function savingStreak() {
  const byMonth = {};
  savings().forEach((t) => { const k = t.date.slice(0, 7); byMonth[k] = (byMonth[k] || 0) + t.amount; });
  let key = currentMonthKey();
  if (!(byMonth[key] > 0)) key = addMonths(key + "-01", -1).slice(0, 7);
  let streak = 0;
  while (byMonth[key] > 0) { streak++; key = addMonths(key + "-01", -1).slice(0, 7); }
  return streak;
}

function goalMeta(g, saved) {
  const today = todayISO();
  const rest = g.target - saved;
  if (rest <= 0) return { main: "Ziel erreicht", sub: "Stark. Zeit für das nächste Ziel." };

  let main = `Noch ${fmt(rest)}`;
  if (g.deadline) {
    main = g.deadline < today
      ? `Noch ${fmt(rest)} · Zieldatum vorbei`
      : `${fmt(rest / Math.max(1, monthsBetween(today, g.deadline)))} / Monat bis ${shortMonth(g.deadline)}`;
  }

  // Prognose aus dem bisherigen Spartempo
  let sub = "Leg los – jeder Franken zählt.";
  const months = Math.max(1, monthsBetween(g.created || today, today) + 1);
  const perMonth = saved / months;
  if (perMonth > 0) {
    const eta = addMonths(today, Math.ceil(rest / perMonth));
    sub = `Bei deinem Tempo erreicht: ${shortMonth(eta)}`;
    if (g.deadline && eta.slice(0, 7) > g.deadline.slice(0, 7)) sub += " · etwas zulegen";
  }
  return { main, sub };
}

function renderGoals() {
  const all = savings();
  const month = currentMonthKey();
  const vals = {
    total: sumAmounts(all),
    month: sumAmounts(all.filter((t) => t.date.startsWith(month))),
    free: freeSaved(),
  };
  const prev = savView || { total: 0, month: 0, free: 0 };
  countUp($("#sav-total"), prev.total, vals.total, fmt, 1100);
  countUp($("#sav-month"), prev.month, vals.month);
  countUp($("#sav-free"), prev.free, vals.free);
  savView = vals;
  $("#sav-month-label").textContent = `Gespart ${monthLabel(month, { month: "long" })}`;
  const streak = savingStreak();
  $("#sav-streak").innerHTML = streak
    ? `<span class="streak-dot"></span><span>Spar-Serie: <strong>${streak} ${streak === 1 ? "Monat" : "Monate"}</strong> in Folge</span>`
    : `<span class="streak-dot off"></span><span>Starte diesen Monat deine Spar-Serie</span>`;
  $("#sav-out").disabled = vals.total <= 0;

  const el = $("#goals");
  if (!goals.length) {
    el.innerHTML = `<p class="empty card">Noch keine Sparziele. Lege dein erstes Ziel an.</p>`;
    return;
  }

  const sorted = [...goals].sort((a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999"));
  const next = new Map();
  el.innerHTML = sorted.map((g) => {
    const saved = goalSaved(g.id);
    const pct = (saved / g.target) * 100;
    const old = goalView.get(g.id) || { saved: 0, pct: 0 };
    next.set(g.id, { saved, pct });
    const meta = goalMeta(g, saved);
    return `
      <article class="goal ${pct >= 100 ? "reached" : ""}" data-goal="${g.id}">
        <div class="goal-main">
          <div class="ring">
            <svg viewBox="0 0 100 100" aria-hidden="true">
              <circle class="ring-track" cx="50" cy="50" r="${RING_R}"/>
              <circle class="ring-fill ${old.pct <= 0 ? "empty" : ""}" cx="50" cy="50" r="${RING_R}"
                stroke-dasharray="${RING_C}" stroke-dashoffset="${ringOffset(old.pct)}" data-offset="${ringOffset(pct)}" data-pct="${pct}"/>
            </svg>
            <span class="ring-pct" data-from="${old.pct}" data-to="${pct}">${pctText(old.pct)}</span>
          </div>
          <div class="goal-info">
            <div class="goal-top">
              <strong class="goal-name">${escapeHTML(g.name)}</strong>
              <button class="del" data-del-goal="${g.id}" aria-label="Ziel löschen">${icon("close")}</button>
            </div>
            <span class="goal-saved" data-from="${old.saved}" data-to="${saved}">${fmt(old.saved)}</span>
            <span class="goal-target">von ${fmt(g.target)}</span>
          </div>
        </div>
        <div class="goal-meta">
          <span class="meta-main">${meta.main}</span>
          <span class="meta-sub">${meta.sub}</span>
        </div>
        <div class="goal-actions">
          <button class="btn small" data-deposit="${g.id}">Einzahlen</button>
          <button class="btn small ghost" data-open="${g.id}">Insights</button>
        </div>
        ${saved > 0 ? `<button class="link-btn" data-withdraw="${g.id}">Aufs Konto zurückbuchen</button>` : ""}
      </article>`;
  }).join("");
  goalView = next;

  // Animationen: Ringe füllen, Zahlen zählen hoch
  requestAnimationFrame(() => requestAnimationFrame(() => {
    el.querySelectorAll(".ring-fill").forEach((c) => {
      c.classList.toggle("empty", Number(c.dataset.pct) <= 0);
      c.setAttribute("stroke-dashoffset", c.dataset.offset);
    });
    el.querySelectorAll(".ring-pct").forEach((n) => countUp(n, +n.dataset.from, +n.dataset.to, pctText, 1100));
    el.querySelectorAll(".goal-saved").forEach((n) => countUp(n, +n.dataset.from, +n.dataset.to, fmt, 1100));
  }));

  // "+ CHF 50" steigt über der Karte auf
  if (pendingFloat) {
    const card = el.querySelector(`[data-goal="${pendingFloat.goalId}"]`);
    if (card) {
      const f = document.createElement("span");
      f.className = "float-amount";
      f.textContent = pendingFloat.text;
      card.appendChild(f);
      f.addEventListener("animationend", () => f.remove());
      card.classList.add("pulse");
    }
    pendingFloat = null;
  }
}

$("#goals").addEventListener("click", async (e) => {
  const dep = e.target.closest("[data-deposit]");
  if (dep) return openSavingModal(dep.dataset.deposit);

  const wd = e.target.closest("[data-withdraw]");
  if (wd) return openWithdrawModal(wd.dataset.withdraw);

  const del = e.target.closest("[data-del-goal]");
  if (del) {
    const g = goals.find((x) => x.id === del.dataset.delGoal);
    if (!g || !confirm(`Sparziel «${g.name}» löschen? Das gesparte Geld bleibt auf dem Sparkonto (ohne Ziel).`)) return;
    goals = goals.filter((x) => x.id !== g.id);
    haptic.tap();
    renderAll();
    try { await dbDelete(GOALS, g.id); } catch (err) { alert("Löschen fehlgeschlagen: " + err.message); }
    return;
  }

  // Karte (oder "Insights") antippen → Detailseite
  const card = e.target.closest("[data-goal]");
  if (card && (!e.target.closest("button") || e.target.closest("[data-open]"))) openGoalDetail(card.dataset.goal);
});

$("#sav-in").addEventListener("click", () => openSavingModal());
$("#sav-out").addEventListener("click", () => openWithdrawModal());

$("#goal-add-btn").addEventListener("click", () => {
  $("#goal-form").reset();
  AmountField.set($("#goal-target"), 0);
  $("#goal-modal").showModal();
  haptic.tap();
});

$("#goal-form").addEventListener("submit", async (e) => {
  if (!(AmountField.get($("#goal-target")).value > 0)) {
    e.preventDefault();
    return AmountField.flag($("#goal-target"));
  }
  const g = {
    id: newId(),
    name: $("#goal-name").value.trim(),
    target: round2(AmountField.get($("#goal-target")).value),
    deadline: $("#goal-deadline").value || "",
    created: todayISO(),
  };
  if (!g.name || !(g.target > 0)) return;
  goals.push(g);
  haptic.success();
  renderAll();
  try { await dbPutMany(GOALS, [g]); } catch (err) { alert("Speichern fehlgeschlagen: " + err.message); }
});

function goalOptions(selected = "", withAvailable = false) {
  const label = (name, id) => (withAvailable ? `${name} · ${fmt(availableFor(id))}` : name);
  return `<option value="">${label("Ohne bestimmtes Ziel", null)}</option>` +
    goals.map((g) => `<option value="${g.id}" ${g.id === selected ? "selected" : ""}>${escapeHTML(label(g.name, g.id))}</option>`).join("");
}

// ---------- Sparziel-Detail: Prognose + Verlauf ----------
const MONTH_MS = 30.44 * 86400000;
const monthShort = (d) => d.toLocaleDateString("de-CH", { month: "short", year: "2-digit" });
const monthLong = (iso) => parseISO(iso).toLocaleDateString("de-CH", { month: "long", year: "numeric" });

function quantile(sorted, p) {
  const i = (sorted.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}

/**
 * Prognose aus den bisherigen Einzahlungen:
 *  erwartet = Ø pro Monat seit Start
 *  gut      = wie in den stärkeren Monaten (75 %-Quantil)
 *  schlecht = wie in den schwächeren Monaten (25 %-Quantil)
 * Bei weniger als 3 Monaten Daten: ±30 % um den Durchschnitt.
 */
function goalForecast(g) {
  const today = todayISO();
  const txs = savings().filter((t) => t.goalId === g.id).sort((a, b) => a.date.localeCompare(b.date));
  const saved = sumAmounts(txs);
  const rest = g.target - saved;
  const startISO = [g.created, txs[0]?.date].filter(Boolean).sort()[0] || today;
  const n = Math.max(1, monthsBetween(startISO, today) + 1);
  const monthly = Array(n).fill(0);
  txs.forEach((t) => { const i = monthsBetween(startISO, t.date); if (i >= 0 && i < n) monthly[i] += t.amount; });

  const rate = Math.max(0, saved / n);
  let good = rate * 1.3, bad = rate * 0.7;
  if (n >= 3) {
    const sorted = [...monthly].sort((a, b) => a - b);
    good = Math.max(quantile(sorted, 0.75), rate);
    bad = Math.min(quantile(sorted, 0.25), rate);
  }
  if (bad < rate * 0.4) bad = rate * 0.4; // nie "unendlich" pessimistisch

  const eta = (r) => (rest <= 0 ? today : r > 0 ? addMonths(today, Math.ceil(rest / r)) : null);

  // Wann wurde das Ziel erreicht?
  let reachedOn = null, cum = 0;
  for (const t of txs) { cum += t.amount; if (!reachedOn && cum >= g.target) reachedOn = t.date; if (cum < g.target) reachedOn = null; }

  return {
    txs, saved, rest, startISO, monthly, rate, good, bad,
    months: rate > 0 && rest > 0 ? Math.ceil(rest / rate) : 0,
    etaExp: eta(rate), etaGood: eta(good), etaBad: eta(bad),
    reachedOn,
  };
}

const shortCHF = (v) => (v >= 1000 ? `${(v / 1000).toLocaleString("de-CH", { maximumFractionDigits: 1 })}k` : `${Math.round(v)}`);

function renderGoalChart(g, f) {
  const W = 360, H = 230, P = { l: 40, r: 14, t: 22, b: 28 };
  const today = parseISO(todayISO()).getTime();
  const start = parseISO(f.startISO).getTime();
  const forecast = f.rest > 0 && f.rate > 0;

  // Horizont: bis die schlechte Prognose (oder das Zieldatum) erreicht ist, max. 5 Jahre
  let end = today + MONTH_MS;
  if (forecast) end = Math.max(end, parseISO(f.etaBad).getTime());
  if (g.deadline) end = Math.max(end, parseISO(g.deadline).getTime());
  end = Math.min(end, today + 60 * MONTH_MS);
  end += (end - start) * 0.04;

  const yMax = Math.max(g.target, f.saved) * 1.12 || 1;
  const x = (ms) => P.l + ((ms - start) / Math.max(1, end - start)) * (W - P.l - P.r);
  const y = (v) => H - P.b - (v / yMax) * (H - P.t - P.b);
  const pts = (arr) => arr.map(([ms, v]) => `${x(ms).toFixed(1)},${y(v).toFixed(1)}`).join(" ");

  // Bisheriger Verlauf (kumuliert)
  const past = [[start, 0]];
  let cum = 0;
  f.txs.forEach((t) => { cum += t.amount; past.push([parseISO(t.date).getTime(), Math.max(0, cum)]); });
  past.push([today, Math.max(0, f.saved)]);

  // Zukunft je Szenario (monatlich, gedeckelt beim Ziel)
  const series = (r) => {
    const out = [];
    for (let i = 0, ms = today; ms <= end + 1; i++, ms = today + i * MONTH_MS) out.push([ms, Math.min(g.target, f.saved + r * i)]);
    return out;
  };

  let svg = `<svg viewBox="0 0 ${W} ${H}" class="goal-chart-svg" aria-label="Verlauf und Prognose">`;

  // Gitter + Y-Beschriftung
  [0, g.target / 2, g.target].forEach((v) => {
    svg += `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" class="gc-grid"/>`;
    svg += `<text x="${P.l - 6}" y="${y(v)}" class="gc-axis" text-anchor="end" dominant-baseline="middle">${shortCHF(v)}</text>`;
  });

  if (forecast) {
    const good = series(f.good), bad = series(f.bad), exp = series(f.rate);
    svg += `<polygon class="gc-cone" points="${pts(good)} ${pts([...bad].reverse())}"/>`;
    svg += `<polyline class="gc-good" points="${pts(good)}"/>`;
    svg += `<polyline class="gc-bad" points="${pts(bad)}"/>`;
    svg += `<polyline class="gc-exp" points="${pts(exp)}"/>`;
  }

  // Ziellinie
  svg += `<line x1="${P.l}" x2="${W - P.r}" y1="${y(g.target)}" y2="${y(g.target)}" class="gc-target"/>`;
  svg += `<text x="${W - P.r}" y="${y(g.target) - 7}" class="gc-label accent" text-anchor="end">Ziel ${shortCHF(g.target)}</text>`;

  // Zieldatum
  if (g.deadline) {
    const dx = x(parseISO(g.deadline).getTime());
    if (dx > P.l && dx < W - P.r) {
      svg += `<line x1="${dx}" x2="${dx}" y1="${P.t}" y2="${H - P.b}" class="gc-deadline"/>`;
      svg += `<text x="${dx - 4}" y="${H - P.b - 6}" class="gc-label" text-anchor="end">Zieldatum</text>`;
    }
  }

  // Heute
  const tx = x(today);
  svg += `<line x1="${tx}" x2="${tx}" y1="${P.t}" y2="${H - P.b}" class="gc-today"/>`;

  // Bisher: Fläche + Linie (wird "gezeichnet")
  svg += `<polygon class="gc-area" points="${pts(past)} ${x(today)},${y(0)} ${x(start)},${y(0)}"/>`;
  svg += `<polyline class="gc-line" pathLength="1" points="${pts(past)}"/>`;
  svg += `<circle cx="${tx}" cy="${y(Math.max(0, f.saved))}" r="4.5" class="gc-dot"/>`;

  // Prognose-Punkt am Ziel
  if (forecast) {
    const ex = x(parseISO(f.etaExp).getTime());
    if (ex <= W - P.r) svg += `<circle cx="${ex}" cy="${y(g.target)}" r="5" class="gc-eta"/>`;
  }

  // X-Beschriftung
  if (tx - P.l > 50) svg += `<text x="${P.l}" y="${H - 8}" class="gc-axis">${monthShort(new Date(start))}</text>`;
  svg += `<text x="${tx}" y="${H - 8}" class="gc-axis strong" text-anchor="middle">Heute</text>`;
  if (end - today > MONTH_MS * 2) svg += `<text x="${W - P.r}" y="${H - 8}" class="gc-axis" text-anchor="end">${monthShort(new Date(end))}</text>`;

  return svg + `</svg>`;
}

let detailGoalId = null;

function renderGoalDetail(animate = false) {
  if (!detailGoalId) return;
  const g = goals.find((x) => x.id === detailGoalId);
  if (!g) return closeGoalDetail();
  const f = goalForecast(g);
  const pct = (f.saved / g.target) * 100;
  const today = todayISO();
  $("#detail-title").textContent = g.name;

  // Prognose-Text
  let fc;
  if (f.rest <= 0) {
    fc = { label: "Ziel erreicht", main: f.reachedOn ? parseISO(f.reachedOn).toLocaleDateString("de-CH", { day: "numeric", month: "long", year: "numeric" }) : "Geschafft", sub: "Stark. Zeit für das nächste Ziel." };
  } else if (!(f.rate > 0)) {
    fc = { label: "Prognose", main: "Noch offen", sub: "Sobald du einzahlst, rechnet FinanceBro aus, wann du dein Ziel erreichst." };
  } else {
    fc = {
      label: "Voraussichtlich erreicht",
      main: monthLong(f.etaExp),
      sub: `in ${f.months} ${f.months === 1 ? "Monat" : "Monaten"} · bei Ø ${fmt(f.rate)} / Monat`,
    };
  }

  let deadlineNote = "";
  if (g.deadline && f.rest > 0) {
    const monthsLeft = monthsBetween(today, g.deadline);
    const need = f.rest / Math.max(1, monthsLeft);
    if (g.deadline < today) {
      deadlineNote = `<p class="fc-note late">Dein Zieldatum (${monthLong(g.deadline)}) ist vorbei. Es fehlen noch ${fmt(f.rest)}.</p>`;
    } else if (f.rate > 0 && f.etaExp.slice(0, 7) <= g.deadline.slice(0, 7)) {
      const ahead = monthsBetween(f.etaExp, g.deadline);
      deadlineNote = `<p class="fc-note ok">Du liegst im Plan${ahead > 0 ? `: etwa ${ahead} ${ahead === 1 ? "Monat" : "Monate"} vor deinem Zieldatum` : ""}.</p>`;
    } else {
      const late = f.rate > 0 ? monthsBetween(g.deadline, f.etaExp) : null;
      deadlineNote = `<p class="fc-note late">${late ? `Mit deinem Tempo ${late} ${late === 1 ? "Monat" : "Monate"} nach dem Zieldatum. ` : ""}Mit <strong>${fmt(need)} / Monat</strong> schaffst du es bis ${monthLong(g.deadline)}.</p>`;
    }
  }

  const deposits = f.txs.filter((t) => t.amount > 0);
  const biggest = deposits.reduce((m, t) => Math.max(m, t.amount), 0);
  const history = [...f.txs].sort((a, b) => b.date.localeCompare(a.date));
  const showRange = f.rest > 0 && f.rate > 0;

  $("#detail-body").innerHTML = `
    <div class="detail-hero ${pct >= 100 ? "reached" : ""}">
      <div class="ring big">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle class="ring-track" cx="50" cy="50" r="${RING_R}"/>
          <circle class="ring-fill ${animate || pct <= 0 ? "empty" : ""}" cx="50" cy="50" r="${RING_R}"
            stroke-dasharray="${RING_C}" stroke-dashoffset="${animate ? RING_C : ringOffset(pct)}" data-offset="${ringOffset(pct)}" data-pct="${pct}"/>
        </svg>
        <span class="ring-pct" id="detail-pct">${pctText(animate ? 0 : pct)}</span>
      </div>
      <div class="hero-info">
        <span class="goal-saved big" id="detail-saved">${fmt(animate ? 0 : f.saved)}</span>
        <span class="goal-target">von ${fmt(g.target)}</span>
        <span class="hero-rest">${f.rest > 0 ? `Noch ${fmt(f.rest)}` : "Ziel erreicht"}</span>
      </div>
    </div>

    <div class="card forecast">
      <span class="fc-label">${fc.label}</span>
      <strong class="fc-main">${fc.main}</strong>
      <span class="fc-sub">${fc.sub}</span>
      ${showRange ? `
      <div class="fc-range">
        <div><span class="fc-dot good"></span><span>Gut</span><strong>${monthLong(f.etaGood)}</strong></div>
        <div><span class="fc-dot bad"></span><span>Schlecht</span><strong>${monthLong(f.etaBad)}</strong></div>
      </div>` : ""}
      ${deadlineNote}
    </div>

    ${f.txs.length ? `<div class="card">
      <h2>Verlauf &amp; Prognose</h2>
      <div class="goal-chart ${animate ? "animate" : ""}">${renderGoalChart(g, f)}</div>
      <div class="gc-legend">
        <span><i class="lg-line"></i>Bisher</span>
        ${showRange ? `<span><i class="lg-dash"></i>Erwartet</span><span><i class="lg-cone"></i>Gut bis schlecht</span>` : ""}
      </div>
      ${showRange ? `<p class="gc-explain">Gut: wie in deinen stärkeren Monaten. Schlecht: wie in deinen schwächeren.</p>` : ""}
    </div>` : ""}

    <div class="kpis">
      <div class="kpi"><span class="label">Ø Monat</span><strong>${NUM.format(f.rate)}</strong><span class="unit">CHF</span></div>
      <div class="kpi"><span class="label">Einzahl.</span><strong>${deposits.length}</strong><span class="unit">${deposits.length === 1 ? "Mal" : "Mal"}</span></div>
      <div class="kpi"><span class="label">Grösste</span><strong>${NUM.format(biggest)}</strong><span class="unit">CHF</span></div>
    </div>

    <div class="detail-actions">
      <button type="button" class="btn" data-deposit="${g.id}">Einzahlen</button>
      <button type="button" class="btn outline" data-withdraw="${g.id}" ${f.saved > 0 ? "" : "disabled"}>Auszahlen</button>
    </div>

    <h2 class="section-title">Einzahlungen</h2>
    <ul class="tx-list">${history.length ? history.map((t) => txRowHTML(t, true)).join("") : `<li class="empty">Noch keine Einzahlungen</li>`}</ul>

    <button type="button" class="link-btn danger detail-delete" data-del-goal="${g.id}">Sparziel löschen</button>
  `;

  if (animate) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const c = $("#detail-body .ring-fill");
      c.classList.toggle("empty", pct <= 0);
      c.setAttribute("stroke-dashoffset", c.dataset.offset);
      countUp($("#detail-pct"), 0, pct, pctText, 1200);
      countUp($("#detail-saved"), 0, f.saved, fmt, 1200);
    }));
  }
}

function openGoalDetail(id) {
  detailGoalId = id;
  const el = $("#goal-detail");
  el.hidden = false;
  el.scrollTop = 0;
  el.classList.remove("closing");
  document.body.classList.add("no-scroll");
  renderGoalDetail(true);
  haptic.tap();
  if (!history.state?.goalDetail) history.pushState({ goalDetail: id }, "");
}

function closeGoalDetail(fromHistory = false) {
  if (!detailGoalId) return;
  detailGoalId = null;
  const el = $("#goal-detail");
  el.classList.add("closing");
  setTimeout(() => { if (!detailGoalId) { el.hidden = true; el.classList.remove("closing"); } }, 220);
  document.body.classList.remove("no-scroll");
  haptic.tap();
  // Eintrag im Verlauf still entfernen (Android-Zurück-Taste soll dann wieder die App steuern)
  if (!fromHistory && history.state?.goalDetail) { ignorePop = true; history.back(); }
}

let ignorePop = false;
$("#detail-back").addEventListener("click", () => closeGoalDetail());
window.addEventListener("popstate", () => {
  if (ignorePop) { ignorePop = false; return; }
  closeGoalDetail(true);
  closePosDetail(true);
});

$("#detail-body").addEventListener("click", async (e) => {
  const dep = e.target.closest("[data-deposit]");
  if (dep) return openSavingModal(dep.dataset.deposit);
  const wd = e.target.closest("[data-withdraw]");
  if (wd) return openWithdrawModal(wd.dataset.withdraw);
  const delTx = e.target.closest(".del");
  if (delTx) return deleteTransaction(delTx.dataset.id);
  const row = e.target.closest("[data-edit]");
  if (row) return openEdit(row.dataset.edit);
  const delGoal = e.target.closest("[data-del-goal]");
  if (delGoal) {
    const g = goals.find((x) => x.id === delGoal.dataset.delGoal);
    if (!g || !confirm(`Sparziel «${g.name}» löschen? Das gesparte Geld bleibt auf dem Sparkonto (ohne Ziel).`)) return;
    goals = goals.filter((x) => x.id !== g.id);
    closeGoalDetail();
    renderAll();
    try { await dbDelete(GOALS, g.id); } catch (err) { alert("Löschen fehlgeschlagen: " + err.message); }
  }
});

// =====================================================
//  SCREEN 1: SCHNELLERFASSUNG
// =====================================================
// Homescreen zeigt immer den aktuellen Tag / Monat
function renderSummary() {
  const today = todayISO();
  const month = currentMonthKey();
  const monthList = transactions.filter((t) => t.date.startsWith(month));
  const exp = sumBy(monthList, "expense");
  const inc = sumBy(monthList, "income");
  const saved = sumBy(monthList, "saving");
  $("#sum-today").textContent = fmt(sumBy(transactions.filter((t) => t.date === today), "expense"));
  $("#sum-expense").textContent = fmt(exp);
  $("#sum-balance").textContent = fmt(inc - exp - saved);
  $("#sum-month-label").textContent = `Ausgaben ${monthLabel(month, { month: "long" })}`;
}

function renderTiles() {
  $("#tiles").innerHTML = QUICK_TILES.map((id) => {
    const c = getCategory(id);
    return `
      <button class="tile ${id === SAVINGS.id ? "alt" : ""}" data-cat="${id}">
        <span class="name">${c.name}</span>
      </button>`;
  }).join("");
}

let quickMode = "expense"; // "expense" | "deposit" | "withdraw"

function openQuickModal(category, mode = "expense", goalId = "") {
  quickCategory = category;
  quickMode = mode;
  const QUICK_TEXT = {
    expense: [getCategory(category).name, ""],
    deposit: ["Aufs Sparkonto", "Wie viel legst du zur Seite?"],
    withdraw: ["Auszahlen", "Geht zurück auf dein normales Konto."],
  };
  $("#quick-form").reset();
  $("#quick-title").textContent = QUICK_TEXT[mode][0];
  $("#quick-sub").textContent = QUICK_TEXT[mode][1];
  $("#quick-sub").hidden = mode === "expense";
  $("#quick-error").hidden = true;
  $("#quick-submit").textContent = { expense: "Speichern", deposit: "Einzahlen", withdraw: "Auszahlen" }[mode];
  const sel = $("#quick-goal");
  sel.hidden = mode === "expense" || !goals.length;
  if (mode !== "expense") sel.innerHTML = goalOptions(goalId, mode === "withdraw");
  quickPad.configure({
    currency: mode === "expense",
    cur: localStorage.getItem(LAST_CUR_KEY) || "CHF",
    date: todayISO(),
  });
  $("#quick-modal").showModal();
  document.activeElement?.blur?.(); // keine Handy-Tastatur
  haptic.tap();
}
const openSavingModal = (goalId = "") => openQuickModal(SAVINGS.id, "deposit", goalId);
const openWithdrawModal = (goalId = "") => openQuickModal(SAVINGS.id, "withdraw", goalId);

$("#tiles").addEventListener("click", (e) => {
  const tile = e.target.closest(".tile");
  if (!tile) return;
  if (tile.dataset.cat === SAVINGS.id) openSavingModal();
  else openQuickModal(tile.dataset.cat);
});

$("#quick-form").addEventListener("submit", async (e) => {
  e.preventDefault(); // Dialog erst schliessen, wenn alles geklappt hat
  const amount = quickPad.amount;
  const note = $("#quick-note").value;
  const goalId = $("#quick-goal").value || null;
  const showError = (msg) => {
    $("#quick-error").textContent = msg;
    $("#quick-error").hidden = false;
    haptic.tap();
  };
  if (!(amount > 0)) { quickPad.nudge(); return showError("Bitte einen Betrag eingeben."); }

  if (quickMode === "withdraw") {
    const avail = availableFor(goalId);
    if (amount > avail + 0.001) return showError(avail > 0 ? `Verfügbar sind nur ${fmt(avail)}.` : "Hier ist noch kein Geld drauf.");
    $("#quick-modal").close();
    addTransaction({ type: "saving", amount: -amount, category: SAVINGS.id, goalId, note });
    toast(`${fmt(amount)} zurück aufs Konto`);
  } else if (quickMode === "deposit") {
    $("#quick-modal").close();
    addTransaction({ type: "saving", amount, category: SAVINGS.id, goalId, note });
  } else {
    let conv;
    try { conv = await toCHF(amount, quickPad.cur, todayISO()); } catch (err) { return showError(err.message); }
    localStorage.setItem(LAST_CUR_KEY, quickPad.cur);
    $("#quick-modal").close();
    addTransaction({ type: "expense", amount: conv.chf, fx: conv.fx, category: quickCategory, note });
    if (conv.fx) toast(`${conv.fx.cur} ${NUM.format(conv.fx.amount)} = ${fmt(conv.chf)}`);
  }
});

// =====================================================
//  SCREEN 2: BUCHUNGEN
// =====================================================
const formType = () => document.querySelector('input[name="type"]:checked').value;

function renderCategorySelect() {
  const sel = $("#f-category");
  const prev = sel.value;
  const type = formType();
  sel.innerHTML = type === "saving"
    ? goalOptions()
    : CATEGORIES[type].map((c) => `<option value="${c.id}">${c.name}</option>`).join("");
  if ([...sel.options].some((o) => o.value === prev)) sel.value = prev;
}

document.querySelectorAll('input[name="type"]').forEach((r) =>
  r.addEventListener("change", () => {
    renderCategorySelect();
    AmountField.setCurrencyAllowed($("#f-amount"), formType() !== "saving");
    haptic.tap();
  })
);

$("#tx-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const type = formType();
  const field = $("#f-amount");
  const { value, cur } = AmountField.get(field);
  if (!(value > 0)) return AmountField.flag(field);
  const date = $("#f-date").value;
  let conv;
  try { conv = await toCHF(value, cur, date); } catch (err) { return alert(err.message); }
  addTransaction({
    type,
    amount: conv.chf,
    fx: conv.fx,
    category: type === "saving" ? SAVINGS.id : $("#f-category").value,
    goalId: type === "saving" ? $("#f-category").value || null : null,
    note: $("#f-note").value,
    date,
  });
  if (conv.fx) toast(`${conv.fx.cur} ${NUM.format(conv.fx.amount)} = ${fmt(conv.chf)}`);
  AmountField.set(field, 0, cur);
  $("#f-note").value = "";
});

function renderList() {
  const list = [...filtered()].sort((a, b) => b.date.localeCompare(a.date));
  const ul = $("#tx-list");
  if (!list.length) {
    ul.innerHTML = `<li class="empty">Noch keine Buchungen</li>`;
    return;
  }
  ul.innerHTML = list.map((t) => txRowHTML(t)).join("");
}

// goalContext: Ansicht eines Sparziels → Einzahlung = "+", Auszahlung = "−"
function txRowHTML(t, goalContext = false) {
  {
    const c = getCategory(t.category);
    const withdraw = t.type === "saving" && t.amount < 0;
    const sign = goalContext ? (withdraw ? "−" : "+") : t.type === "income" || withdraw ? "+" : "−";
    const date = parseISO(t.date).toLocaleDateString("de-CH");
    const goal = !goalContext && t.type === "saving" && goals.find((g) => g.id === t.goalId);
    const orig = t.fx ? `${t.fx.cur} ${NUM.format(t.fx.amount)}` : "";
    const details = [date, goal ? escapeHTML(goal.name) : "", t.note ? escapeHTML(t.note) : ""].filter(Boolean).join(" · ");
    return `
      <li class="tx" data-edit="${t.id}" style="--c:${c.color}">
        <span class="chip">${icon(c.icon)}</span>
        <div class="info">
          <strong>${withdraw ? "Auszahlung" : goalContext ? "Einzahlung" : c.name}</strong>
          <small>${details}</small>
        </div>
        <span class="amt-wrap">
          <span class="amt ${goalContext ? (withdraw ? "saving" : "income") : t.type}">${sign} ${fmt(Math.abs(t.amount))}</span>
          ${orig ? `<small class="amt-orig">${orig}</small>` : ""}
        </span>
        <button class="del" data-id="${t.id}" aria-label="Löschen">${icon("close")}</button>
      </li>`;
  }
}

$("#tx-list").addEventListener("click", (e) => {
  const btn = e.target.closest(".del");
  if (btn) return deleteTransaction(btn.dataset.id);
  const row = e.target.closest("[data-edit]");
  if (row) openEdit(row.dataset.edit);
});

// ---------- Buchung bearbeiten ----------
let editId = null;
const editKind = () => document.querySelector('input[name="etype"]:checked').value;
const isSavingKind = (k) => k === "deposit" || k === "withdraw";

function renderEditCategory(selected) {
  const kind = editKind();
  const sel = $("#e-category");
  sel.innerHTML = isSavingKind(kind)
    ? goalOptions()
    : CATEGORIES[kind].map((c) => `<option value="${c.id}">${c.name}</option>`).join("");
  if (selected !== undefined && [...sel.options].some((o) => o.value === selected)) sel.value = selected;
}

function openEdit(id) {
  const t = transactions.find((x) => x.id === id);
  if (!t) return;
  editId = id;
  const kind = t.type === "saving" ? (t.amount < 0 ? "withdraw" : "deposit") : t.type;
  document.querySelector(`input[name="etype"][value="${kind}"]`).checked = true;
  renderEditCategory(t.type === "saving" ? t.goalId || "" : t.category);
  const field = $("#e-amount");
  field.dataset.currency = t.type === "saving" ? "false" : "true";
  AmountField.set(field, t.fx ? t.fx.amount : Math.abs(t.amount), t.fx ? t.fx.cur : "CHF");
  $("#e-note").value = t.note || "";
  $("#e-date").value = t.date;
  $("#edit-error").hidden = true;
  $("#edit-modal").showModal();
  haptic.tap();
}

document.querySelectorAll('input[name="etype"]').forEach((r) =>
  r.addEventListener("change", () => {
    renderEditCategory($("#e-category").value);
    AmountField.setCurrencyAllowed($("#e-amount"), !isSavingKind(editKind()));
    haptic.tap();
  })
);

$("#edit-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const old = transactions.find((x) => x.id === editId);
  const kind = editKind();
  const { value: amount, cur } = AmountField.get($("#e-amount"));
  const date = $("#e-date").value;
  const showError = (msg) => { $("#edit-error").textContent = msg; $("#edit-error").hidden = false; haptic.tap(); };
  if (!old || !(amount > 0) || !date) return showError("Bitte Betrag und Datum angeben.");

  const saving = isSavingKind(kind);
  let chf = amount, fx = null;
  if (!saving && cur !== "CHF") {
    // Kurs nur neu holen, wenn sich Währung, Betrag oder Datum geändert haben
    if (old.fx && old.fx.cur === cur && old.fx.amount === round2(amount) && old.date === date) {
      chf = Math.abs(old.amount); fx = old.fx;
    } else {
      try { ({ chf, fx } = await toCHF(amount, cur, date)); } catch (err) { return showError(err.message); }
    }
  }
  const t = {
    ...old,
    type: saving ? "saving" : kind,
    amount: round2(kind === "withdraw" ? -chf : chf),
    category: saving ? SAVINGS.id : $("#e-category").value,
    note: $("#e-note").value.trim(),
    date,
  };
  if (fx) t.fx = fx; else delete t.fx;
  if (saving && $("#e-category").value) t.goalId = $("#e-category").value;
  else delete t.goalId;
  $("#edit-modal").close();
  updateTransaction(t);
});

$("#edit-delete").addEventListener("click", () => {
  if (!confirm("Diese Buchung wirklich löschen?")) return;
  $("#edit-modal").close();
  deleteTransaction(editId);
});

// =====================================================
//  SCREEN 3: AUSWERTUNG
// =====================================================
function renderStats() {
  const list = filtered();
  renderKpis(list);
  renderChart(list);
  renderBreakdown(list);
}

/**
 * Drei Kacheln: Tag, Woche, Monat.
 * Aktueller Monat → echte Werte (heute, diese Woche, Monat bisher).
 * Vergangener Monat / "Alle" → Durchschnitt pro Tag und Woche + Total.
 */
function renderKpis(list) {
  const expenses = list.filter((t) => t.type === "expense");
  const total = expenses.reduce((s, t) => s + t.amount, 0);
  let tiles;

  if (selectedMonth === currentMonthKey()) {
    const today = todayISO();
    const week = weekStartISO();
    const sum = (fn) => sumBy(transactions.filter((t) => fn(t.date)), "expense");
    tiles = [
      { label: "Heute", value: sum((d) => d === today) },
      { label: "Woche", value: sum((d) => d >= week && d <= today) },
      { label: "Monat", value: total },
    ];
  } else {
    let days;
    if (selectedMonth === "all") {
      const first = expenses.map((t) => t.date).sort()[0] || todayISO();
      days = Math.round((parseISO(todayISO()) - parseISO(first)) / 86400000) + 1;
    } else {
      const [y, m] = selectedMonth.split("-").map(Number);
      days = new Date(y, m, 0).getDate();
    }
    const perDay = total / Math.max(days, 1);
    tiles = [
      { label: "Ø Tag", value: perDay },
      { label: "Ø Woche", value: perDay * 7 },
      { label: selectedMonth === "all" ? "Total" : "Monat", value: total },
    ];
  }

  $("#kpis").innerHTML = tiles.map((k) => `
    <div class="kpi">
      <span class="label">${k.label}</span>
      <strong>${NUM.format(k.value)}</strong>
      <span class="unit">CHF</span>
    </div>`).join("");
}

function renderBreakdown(list) {
  const cats = groupByCategory(list, "expense");
  const max = cats[0]?.value || 1;
  $("#cat-breakdown").innerHTML = cats.length
    ? cats.map((c) => `
        <li>
          <div class="row"><span>${c.name}</span><strong>${fmt(c.value)}</strong></div>
          <div class="bar"><div style="width:${(c.value / max) * 100}%;background:${c.color}"></div></div>
        </li>`).join("")
    : `<li class="empty">Keine Ausgaben in diesem Zeitraum</li>`;
}

// ---------- Diagramm: Umschalter Fluss / Kreis ----------
const CHART_TITLES = { sankey: "Geldfluss", pie: "Ausgaben" };

function renderChart(list) {
  $("#chart-title").textContent = CHART_TITLES[chartMode];
  document.querySelectorAll(".seg button").forEach((b) => b.classList.toggle("active", b.dataset.mode === chartMode));
  const el = $("#chart");
  el.classList.toggle("clickable", chartMode === "sankey");
  if (chartMode === "pie") renderPie(list, el);
  else renderSankey(list, el);
}

document.querySelectorAll(".seg button").forEach((b) =>
  b.addEventListener("click", () => {
    if (b.dataset.mode === chartMode) return;
    chartMode = b.dataset.mode;
    localStorage.setItem(CHART_MODE_KEY, chartMode);
    haptic.tap();
    renderChart(filtered());
  })
);

// Sankey antippen → Vollbild
$("#chart").addEventListener("click", () => {
  if (chartMode === "sankey" && $("#chart svg")) openFullscreen();
});
$("#chart-expand").addEventListener("click", openFullscreen);

// ---------- Vollbild ----------
function openFullscreen() {
  const full = $("#chart-full");
  full.hidden = false;
  full.classList.toggle("rotate", chartMode === "sankey");
  document.body.classList.add("no-scroll");
  $("#full-title").textContent = CHART_TITLES[chartMode] + (selectedMonth === "all" ? " · Alle" : " · " + monthLabel(selectedMonth));
  haptic.tap();
  requestAnimationFrame(renderFullscreen);
}

function renderFullscreen() {
  const full = $("#chart-full");
  if (full.hidden) return;
  const box = $("#full-chart");
  if (chartMode === "pie") {
    renderPie(filtered(), box, { large: true });
  } else {
    // Masse vor der Drehung (clientWidth/Height ignorieren CSS-Transform)
    const W = Math.max(box.clientWidth, 480);
    const H = Math.max(box.clientHeight, 260);
    renderSankey(filtered(), box, { W, H, side: Math.min(190, W * 0.26), font: 13, amounts: true });
  }
}

function closeFullscreen() {
  $("#chart-full").hidden = true;
  document.body.classList.remove("no-scroll");
  haptic.tap();
}

$("#full-close").addEventListener("click", closeFullscreen);
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#chart-full").hidden) closeFullscreen(); });
window.addEventListener("resize", () => requestAnimationFrame(renderFullscreen));

// ---------- Kreisdiagramm (Donut) ----------
function renderPie(list, container, { large = false } = {}) {
  const cats = groupByCategory(list, "expense");
  const total = cats.reduce((s, c) => s + c.value, 0);
  if (!total) {
    container.innerHTML = `<p class="empty">Keine Ausgaben in diesem Zeitraum</p>`;
    return;
  }

  const R = 95, STROKE = 34;
  const C = 2 * Math.PI * R;
  const gap = cats.length > 1 ? 3 : 0;
  let acc = 0;
  const segs = cats.map((c, i) => {
    const len = (c.value / total) * C;
    const seg = { ...c, i, len: Math.max(len - gap, 0.5), offset: -acc, pct: (c.value / total) * 100 };
    acc += len;
    return seg;
  });

  container.innerHTML = `
    <div class="donut-wrap ${large ? "large" : ""}">
      <div class="donut-box">
        <svg viewBox="0 0 240 240" class="donut" aria-label="Ausgaben nach Kategorie">
          <g transform="rotate(-90 120 120)">
            <circle cx="120" cy="120" r="${R}" class="donut-track" stroke-width="${STROKE}"/>
            ${segs.map((s) => `
              <circle cx="120" cy="120" r="${R}" class="donut-seg" data-i="${s.i}"
                stroke="${s.color}" stroke-width="${STROKE}"
                stroke-dasharray="0 ${C}" stroke-dashoffset="${s.offset}"
                data-dash="${s.len} ${C}"><title>${s.name}: ${fmt(s.value)}</title></circle>`).join("")}
          </g>
        </svg>
        <div class="donut-center">
          <span class="dc-label">Total</span>
          <strong class="dc-value">${fmt(total)}</strong>
          <span class="dc-sub">${cats.length} Kategorien</span>
        </div>
      </div>
      <ul class="legend">
        ${segs.map((s) => `
          <li data-i="${s.i}">
            <span class="dot" style="background:${s.color}"></span>
            <span class="lg-name">${s.name}</span>
            <span class="lg-pct">${Math.round(s.pct)} %</span>
            <span class="lg-val">${fmt(s.value)}</span>
          </li>`).join("")}
      </ul>
    </div>`;

  // Einblend-Animation: Segmente "wachsen" ins Bild
  requestAnimationFrame(() => requestAnimationFrame(() => {
    container.querySelectorAll(".donut-seg").forEach((el) => el.setAttribute("stroke-dasharray", el.dataset.dash));
  }));

  // Antippen: Segment hervorheben + Wert in der Mitte zeigen
  let active = null;
  const select = (i) => {
    active = active === i ? null : i;
    const wrap = container.querySelector(".donut-wrap");
    wrap.classList.toggle("has-active", active !== null);
    container.querySelectorAll("[data-i]").forEach((el) => el.classList.toggle("active", Number(el.dataset.i) === active));
    const s = segs[active];
    container.querySelector(".dc-label").textContent = s ? s.name : "Total";
    container.querySelector(".dc-value").textContent = fmt(s ? s.value : total);
    container.querySelector(".dc-sub").textContent = s ? `${Math.round(s.pct)} % der Ausgaben` : `${cats.length} Kategorien`;
    haptic.tap();
  };
  container.onclick = (e) => {
    const hit = e.target.closest("[data-i]");
    if (hit) select(Number(hit.dataset.i));
  };
}

// ---------- Sankey ----------
/**
 * 3-Spalten-Sankey ohne Library:
 *   Einnahmen  →  Budget  →  Ausgaben + Sparkonto + Übrig
 * Falls mehr raus- als reingeht, kommt links ein "Defizit"-Knoten dazu.
 */
function renderSankey(list, container, opts = {}) {
  container.onclick = null;
  // Kompakt (Karte): nur Namen, grössere Schrift. Vollbild: Namen + Beträge.
  const { W = 420, H = 300, side = 92, font = 12, amounts = false } = opts;
  const label = (n) => (amounts ? `${n.name} · ${fmt(n.value)}` : n.name);
  const incomes = groupByCategory(list, "income");
  const outs = groupByCategory(list, "expense");
  const saved = sumBy(list, "saving");
  if (saved > 0) outs.push({ ...SAVINGS, name: "Sparkonto", value: saved });
  else if (saved < 0) incomes.push({ ...SAVINGS, name: "Vom Sparkonto", value: -saved });

  const totalIn = incomes.reduce((s, c) => s + c.value, 0);
  const totalOut = outs.reduce((s, c) => s + c.value, 0);

  if (!totalIn && !totalOut) {
    container.innerHTML = `<p class="empty">Noch keine Daten für diesen Zeitraum</p>`;
    return;
  }

  if (totalIn > totalOut) {
    outs.push({ id: "_rest", name: "Übrig", color: "#3a3a3a", value: totalIn - totalOut });
  } else if (totalOut > totalIn) {
    incomes.push({ id: "_deficit", name: "Defizit", color: "#ff4d4d", value: totalOut - totalIn });
  }
  const total = Math.max(totalIn, totalOut);

  const nodeW = Math.round(font * 1.3), gap = Math.round(font * 0.75);
  const top = font * 2; // Platz für "Budget"-Label
  const colX = [side, W / 2 - nodeW / 2, W - side - nodeW];
  const usableH = (n) => H - top - gap * (n - 1);
  const scale = Math.min(usableH(incomes.length), usableH(outs.length)) / total;

  const layoutColumn = (nodes) => {
    const colH = nodes.reduce((s, n) => s + n.value * scale, 0) + gap * (nodes.length - 1);
    let y = top + (H - top - colH) / 2;
    return nodes.map((n) => {
      const h = n.value * scale;
      const out = { ...n, y, h };
      y += h + gap;
      return out;
    });
  };

  const left = layoutColumn(incomes);
  const right = layoutColumn(outs);
  const midH = total * scale;
  const mid = { y: top + (H - top - midH) / 2, h: midH };

  const band = (x0, y0, x1, y1, h) => {
    const xm = (x0 + x1) / 2;
    return `M${x0},${y0 + h / 2} C${xm},${y0 + h / 2} ${xm},${y1 + h / 2} ${x1},${y1 + h / 2}`;
  };

  let svg = `<svg class="sankey-svg" viewBox="0 0 ${W} ${H}" font-size="${font}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">`;

  let midY = mid.y;
  left.forEach((n) => {
    svg += `<path class="link" d="${band(colX[0] + nodeW, n.y, colX[1], midY, n.h)}"
             stroke="${n.color}" stroke-width="${Math.max(n.h, 1)}"><title>${n.name}: ${fmt(n.value)}</title></path>`;
    midY += n.h;
  });
  midY = mid.y;
  right.forEach((n) => {
    svg += `<path class="link" d="${band(colX[1] + nodeW, midY, colX[2], n.y, n.h)}"
             stroke="${n.color}" stroke-width="${Math.max(n.h, 1)}"><title>${n.name}: ${fmt(n.value)}</title></path>`;
    midY += n.h;
  });

  // Beschriftungen auseinanderschieben, damit sie sich nicht überlappen
  const spreadLabels = (nodes) => {
    const minGap = font * 1.25;
    const ys = nodes.map((n) => n.y + n.h / 2);
    for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + minGap);
    const overflow = ys[ys.length - 1] - (H - font * 0.6);
    if (overflow > 0) {
      ys[ys.length - 1] -= overflow;
      for (let i = ys.length - 2; i >= 0; i--) ys[i] = Math.min(ys[i], ys[i + 1] - minGap);
    }
    return ys;
  };
  const leftY = spreadLabels(left);
  const rightY = spreadLabels(right);

  left.forEach((n, i) => {
    svg += `<rect x="${colX[0]}" y="${n.y}" width="${nodeW}" height="${Math.max(n.h, 1)}" fill="${n.color}" rx="3"/>`;
    svg += `<text x="${colX[0] - 6}" y="${leftY[i]}" text-anchor="end" dominant-baseline="middle">${label(n)}</text>`;
  });
  svg += `<rect x="${colX[1]}" y="${mid.y}" width="${nodeW}" height="${mid.h}" fill="#ffd400" rx="3"/>`;
  svg += `<text x="${colX[1] + nodeW / 2}" y="${mid.y - font * 0.7}" text-anchor="middle">${amounts ? `Budget ${fmt(total)}` : "Budget"}</text>`;
  right.forEach((n, i) => {
    svg += `<rect x="${colX[2]}" y="${n.y}" width="${nodeW}" height="${Math.max(n.h, 1)}" fill="${n.color}" rx="3"/>`;
    svg += `<text x="${colX[2] + nodeW + 6}" y="${rightY[i]}" dominant-baseline="middle">${label(n)}</text>`;
  });

  svg += `</svg>`;
  container.innerHTML = svg;
}

// =====================================================
//  SCREEN 4: ANLEGEN (Depot via Google-Tabelle)
//  Kurse kommen aus einer freigegebenen Google-Tabelle mit GOOGLEFINANCE().
// =====================================================
const UNLOCK_KEY = "financebro-invest-unlocked";
const SHEET_KEY = "financebro-sheet-link";
const QUOTES_KEY = "financebro-quotes";
// SHA-256 von "financebro:<Code>". Neuer Code: printf 'financebro:1234' | shasum -a 256
const UNLOCK_HASH = "bf4243866a7649f4a3ac2700e6d064478239c949a156a3168799fb9c8484dce8";

let quotes = {};
try { quotes = JSON.parse(localStorage.getItem(QUOTES_KEY)) || {}; } catch { quotes = {}; }
let quotesLoading = false;
let quotesError = "";
let pfView = null;

const isUnlocked = () => localStorage.getItem(UNLOCK_KEY) === "1";
const sheetLink = () => localStorage.getItem(SHEET_KEY) || "";

async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

// ---------- Weste antippen → PIN ----------
let pin = "";
$("#pin-keys").innerHTML = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "back"].map((k) =>
  k ? `<button type="button" class="pad-key ${k === "back" ? "back" : ""}" data-k="${k}" aria-label="${k === "back" ? "Löschen" : k}">${k === "back" ? BACKSPACE : k}</button>` : `<span></span>`
).join("");

function renderPinDots(state = "") {
  const dots = $("#pin-dots");
  dots.className = "pin-dots " + state;
  dots.querySelectorAll("span").forEach((d, i) => d.classList.toggle("on", i < pin.length));
}

async function pressPin(k) {
  if (k === "back") pin = pin.slice(0, -1);
  else if (pin.length < 4) pin += k;
  haptic.tap();
  renderPinDots();
  if (pin.length < 4) return;

  const ok = (await sha256("financebro:" + pin)) === UNLOCK_HASH;
  if (ok) {
    renderPinDots("ok");
    localStorage.setItem(UNLOCK_KEY, "1");
    haptic.success();
    setTimeout(() => {
      $("#pin-modal").close();
      renderInvest(true);
      confetti();
      toast("Willkommen im Depot, Bro.");
      refreshQuotes(true);
    }, 350);
  } else {
    renderPinDots("wrong");
    haptic.success(); // doppelter Impuls = "falsch"
    setTimeout(() => { pin = ""; renderPinDots(); }, 500);
  }
}

$("#pin-keys").addEventListener("pointerdown", (e) => {
  const key = e.target.closest(".pad-key");
  if (!key) return;
  e.preventDefault();
  pressPin(key.dataset.k);
});
document.addEventListener("keydown", (e) => {
  if (!$("#pin-modal").open) return;
  if (/^[0-9]$/.test(e.key)) pressPin(e.key);
  else if (e.key === "Backspace") pressPin("back");
});

$("#vest-btn").addEventListener("click", () => {
  const btn = $("#vest-btn");
  btn.classList.remove("wiggle"); void btn.offsetWidth; btn.classList.add("wiggle");
  haptic.tap();
  setTimeout(() => { pin = ""; renderPinDots(); $("#pin-modal").showModal(); }, 380);
});

// Einmal entsperrt = für immer offen (kein Sperren-Knopf)

// ---------- Google-Tabelle ----------
function sheetCsvUrl(link) {
  const id = link.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,})/)?.[1];
  if (!id) return null;
  const gid = link.match(/[#&?]gid=(\d+)/)?.[1];
  return `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv${gid ? `&gid=${gid}` : ""}`;
}

function parseCSV(text) {
  const rows = [];
  let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

// "1'234.56", "1.234,56", "52,3" → Zahl
function parseNum(str) {
  let s = String(str ?? "").replace(/[^\d.,-]/g, "");
  if (!s) return NaN;
  const lastDot = s.lastIndexOf("."), lastComma = s.lastIndexOf(",");
  if (lastDot >= 0 && lastComma >= 0) {
    const dec = lastDot > lastComma ? "." : ",";
    s = s.split(dec === "." ? "," : ".").join("").replace(dec, ".");
  } else if (lastComma >= 0) {
    s = s.replace(/,/g, s.split(",").length === 2 ? "." : "");
  }
  return Number(s);
}

async function fetchQuotes() {
  const url = sheetCsvUrl(sheetLink());
  if (!url) throw new Error("Bitte den Freigabe-Link der Google-Tabelle verwenden (Teilen → Link kopieren).");
  let res;
  try { res = await fetch(url, { cache: "no-store" }); }
  catch { throw new Error("Tabelle nicht erreichbar. Ist sie für «Jeder mit dem Link» freigegeben? Oder bist du offline?"); }
  const text = await res.text();
  if (!res.ok || text.trimStart().startsWith("<")) throw new Error("Tabelle nicht lesbar. Bitte «Jeder mit dem Link: Betrachter» einstellen.");

  const rows = parseCSV(text).filter((r) => r[0] && r[0].trim());
  const out = {};
  rows.forEach((r, i) => {
    let ticker = r[0].trim().toUpperCase();
    if (i === 0 && isNaN(parseNum(r[1]))) return; // Kopfzeile
    if (!ticker.includes(":")) ticker = "SWX:" + ticker; // wie in der Vorlage: ohne Börse = Schweizer Börse
    out[ticker] = {
      price: parseNum(r[1]),
      changePct: parseNum(r[2]),
      cur: (r[3] || "").trim().toUpperCase().replace(/^#.*/, "") || "CHF",
      name: (r[4] || "").trim(),
    };
  });
  if (!Object.keys(out).length) throw new Error("In der Tabelle wurden keine Ticker gefunden (Spalte A).");
  return out;
}

async function refreshQuotes(force = false) {
  if (!isUnlocked() || !sheetLink() || quotesLoading) return;
  if (!force && quotes.fetched && Date.now() - quotes.fetched < 60 * 1000) return;
  quotesLoading = true;
  $("#pf-refresh").classList.add("spin");
  renderPfStatus();
  try {
    quotes = { fetched: Date.now(), items: await fetchQuotes() };
    localStorage.setItem(QUOTES_KEY, JSON.stringify(quotes));
    quotesError = "";
  } catch (e) {
    quotesError = e.message;
  } finally {
    quotesLoading = false;
    $("#pf-refresh").classList.remove("spin");
    renderInvest();
  }
}
$("#pf-refresh").addEventListener("click", () => { haptic.tap(); refreshQuotes(true); });

// ---------- Bewertung in CHF ----------
// Vorlage: In Spalte A nur den Ticker eintippen (z.B. VWRL). Ohne Börse wird SWX: (Schweizer Börse) ergänzt.
// Semikolon = deutschsprachige Google-Tabellen (bei englischer Einstellung: Komma).
const TEMPLATE_ROWS = 100;
const TEMPLATE_TSV = [
  ["Ticker", "Kurs", "Veränderung %", "Währung", "Name"],
  ...Array.from({ length: TEMPLATE_ROWS }, (_, i) => {
    const r = i + 2;
    const t = `IF(ISNUMBER(SEARCH(":";A${r}));A${r};"SWX:"&A${r})`;
    const gf = (attr, fallback) => `=IF(A${r}="";"";IFERROR(GOOGLEFINANCE(${t};"${attr}");${fallback}))`;
    return [["VWRL", "NESN"][i] || "", gf("price", '"nicht gefunden"'), gf("changepct", "0"), gf("currency", '""'), gf("name", '""')];
  }),
].map((r) => r.join("\t")).join("\n");

// Positionen bestehen aus Käufen: { id, ticker, created, buys: [{ id, date, qty, invested }] }
function migratePos(p) {
  if (Array.isArray(p.buys)) return p;
  const { qty, invested, ...rest } = p;
  return { ...rest, buys: [{ id: newId(), date: p.created || todayISO(), qty: qty || 0, invested: invested || 0 }] };
}
const posQty = (p) => p.buys.reduce((s, b) => s + b.qty, 0);
const posInvested = (p) => p.buys.reduce((s, b) => s + (b.invested || 0), 0);
const posSince = (p) => p.buys.map((b) => b.date).sort()[0];
const qtyFmt = (v) => v.toLocaleString("de-CH", { maximumFractionDigits: 4 });
const splitTicker = (t) => (t.includes(":") ? t.split(":") : ["", t]);

async function valuePositions() {
  let fx = null;
  try { fx = await fxRates(); } catch { /* ohne Wechselkurs nur CHF-Titel */ }
  return positions.map((p) => {
    const qty = posQty(p), invested = posInvested(p);
    const base = { ...p, qty, invested };
    const q = quotes.items?.[p.ticker];
    if (!q || !(q.price > 0)) return { ...base, missing: true };
    let price = q.price, cur = q.cur || "CHF";
    if (cur === "GBX") { price /= 100; cur = "GBP"; }
    const rate = cur === "CHF" ? 1 : fx?.rates?.[cur] ? 1 / fx.rates[cur] : null;
    if (!rate) return { ...base, missing: true, price, cur, q };
    const value = qty * price * rate;
    const pct = Number.isFinite(q.changePct) ? q.changePct : 0;
    const day = value * (pct / (100 + pct));
    return { ...base, q, price, cur, rate, value, day, pct, pl: value - invested };
  });
}

const signed = (v) => (v > 0 ? "+ " : v < 0 ? "− " : "") + fmt(Math.abs(v));
const pctFmt = (v) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toLocaleString("de-CH", { maximumFractionDigits: 2, minimumFractionDigits: 2 })} %`;
const trend = (v) => (v > 0.0001 ? "up" : v < -0.0001 ? "down" : "");

function renderPfStatus() {
  const el = $("#pf-status");
  if (quotesLoading) el.textContent = "Kurse werden geladen …";
  else if (quotesError) el.textContent = quotesError;
  else if (quotes.fetched) el.textContent = `Stand ${new Date(quotes.fetched).toLocaleTimeString("de-CH", { hour: "2-digit", minute: "2-digit" })} · bis 20 Min. verzögert`;
  else el.textContent = "Noch keine Kurse geladen";
  el.classList.toggle("error", !!quotesError && !quotesLoading);
}

function renderSetup(show) {
  const box = $("#pf-setup");
  if (!show) { box.innerHTML = ""; return; }
  box.innerHTML = `
    <div class="card setup">
      <h2>Google-Tabelle verbinden</h2>
      <ol class="steps">
        <li>Neue Google-Tabelle erstellen: <strong>sheets.new</strong></li>
        <li><button type="button" class="link-btn inline" id="pf-template">Vorlage kopieren</button> und in Zelle <strong>A1</strong> einfügen. Dann nur noch deine Ticker in Spalte A tippen, z.B. <strong>VWRL</strong> oder <strong>NESN</strong> (Schweizer Börse). Andere Börsen mit Präfix, z.B. <strong>NASDAQ:AAPL</strong>. Steht «nicht gefunden», kennt Google den Titel nicht. Zeigt eine Zelle <strong>#ERROR!</strong>, in den Formeln <strong>;</strong> durch <strong>,</strong> ersetzen.</li>
        <li><strong>Teilen</strong> → «Jeder mit dem Link» → <strong>Betrachter</strong> → Link kopieren.</li>
        <li>Link hier einfügen:</li>
      </ol>
      <input type="url" id="pf-link" placeholder="https://docs.google.com/spreadsheets/d/…" value="${escapeHTML(sheetLink())}" />
      <p class="form-error" id="pf-error" hidden></p>
      <button type="button" class="btn" id="pf-connect">Verbinden</button>
    </div>`;
}

// ---------- Depot-Verlauf (eigene Tageswerte) ----------
const HIST_KEY = "financebro-pf-history";
let pfHistory = [];
try { pfHistory = JSON.parse(localStorage.getItem(HIST_KEY)) || []; } catch { pfHistory = []; }

function recordSnapshot(value, invested) {
  const d = todayISO();
  const last = pfHistory[pfHistory.length - 1];
  const entry = { d, v: round2(value), i: round2(invested) };
  if (last && last.d === d) pfHistory[pfHistory.length - 1] = entry;
  else pfHistory.push(entry);
  pfHistory = pfHistory.slice(-1500);
  try { localStorage.setItem(HIST_KEY, JSON.stringify(pfHistory)); } catch { /* voll */ }
}

function renderDepotChart(currentValue) {
  const card = $("#pf-chart-card");
  const buys = positions.flatMap((p) => p.buys).sort((a, b) => a.date.localeCompare(b.date));
  card.hidden = !buys.length;
  if (!buys.length) return;

  const W = 360, H = 200, P = { l: 44, r: 12, t: 14, b: 26 };
  const DAY = 86400000;
  const today = parseISO(todayISO()).getTime();
  const hist = pfHistory.map((h) => [parseISO(h.d).getTime(), h.v]);
  const start = Math.min(parseISO(buys[0].date).getTime(), hist[0]?.[0] ?? today);
  const end = Math.max(today, start + 7 * DAY);

  // Investiert als Treppe
  const inv = [[start, 0]];
  let cum = 0;
  buys.forEach((b) => {
    const t = parseISO(b.date).getTime();
    inv.push([t, cum]);
    cum += b.invested || 0;
    inv.push([t, cum]);
  });
  inv.push([end, cum]);

  const val = hist.length ? hist : [];
  if (currentValue > 0 && (!val.length || val[val.length - 1][0] < today)) val.push([today, currentValue]);

  const yMax = Math.max(cum, ...val.map((v) => v[1]), 1) * 1.12;
  const x = (ms) => P.l + ((ms - start) / (end - start)) * (W - P.l - P.r);
  const y = (v) => H - P.b - (v / yMax) * (H - P.t - P.b);
  const pts = (arr) => arr.map(([t, v]) => `${x(t).toFixed(1)},${y(v).toFixed(1)}`).join(" ");

  let svg = `<svg viewBox="0 0 ${W} ${H}" class="goal-chart-svg" aria-label="Depotverlauf">`;
  [0, yMax / 2.24, yMax / 1.12].forEach((v) => {
    svg += `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" class="gc-grid"/>`;
    svg += `<text x="${P.l - 6}" y="${y(v)}" class="gc-axis" text-anchor="end" dominant-baseline="middle">${shortCHF(v)}</text>`;
  });
  svg += `<polyline class="gc-invested" points="${pts(inv)}"/>`;
  if (val.length >= 2) {
    svg += `<polygon class="gc-area" points="${pts(val)} ${x(val[val.length - 1][0])},${y(0)} ${x(val[0][0])},${y(0)}"/>`;
    svg += `<polyline class="gc-line" points="${pts(val)}"/>`;
  }
  if (val.length) svg += `<circle cx="${x(val[val.length - 1][0])}" cy="${y(val[val.length - 1][1])}" r="4.5" class="gc-dot"/>`;
  // Kauf-Markierungen
  let c2 = 0;
  buys.forEach((b) => {
    c2 += b.invested || 0;
    svg += `<circle cx="${x(parseISO(b.date).getTime())}" cy="${y(c2)}" r="3.5" class="gc-buy"><title>${parseISO(b.date).toLocaleDateString("de-CH")}: ${fmt(b.invested || 0)}</title></circle>`;
  });
  svg += `<text x="${P.l}" y="${H - 8}" class="gc-axis">${monthShort(new Date(start))}</text>`;
  svg += `<text x="${W - P.r}" y="${H - 8}" class="gc-axis strong" text-anchor="end">Heute</text>`;
  $("#pf-chart").innerHTML = svg + "</svg>";
  $("#pf-chart-note").textContent = hist.length < 2
    ? "Der Wertverlauf füllt sich ab jetzt: Jeden Tag, an dem du die App öffnest, wird dein Depotwert gespeichert."
    : `Depotwert von ${hist.length} Tagen gespeichert.`;
}

let setupOpen = false;

async function renderInvest(animate = false) {
  const unlocked = isUnlocked();
  $("#invest-locked").hidden = unlocked;
  $("#invest-app").hidden = !unlocked;
  if (!unlocked) return;

  renderSetup(setupOpen || !sheetLink());
  $("#pf-link-info").textContent = sheetLink()
    ? "Kurse kommen aus deiner Google-Tabelle (GOOGLEFINANCE). Neue Titel fügst du dort in Spalte A hinzu."
    : "Noch keine Tabelle verbunden.";
  renderPfStatus();

  const rows = await valuePositions();
  const ok = rows.filter((r) => !r.missing);
  const total = ok.reduce((s, r) => s + r.value, 0);
  const day = ok.reduce((s, r) => s + r.day, 0);
  const invested = ok.reduce((s, r) => s + r.invested, 0);
  const pl = total - invested;

  // Tageswert speichern, wenn alle Kurse frisch und vollständig sind
  const fresh = quotes.fetched && Date.now() - quotes.fetched < 12 * 3600 * 1000 && !quotesError;
  if (fresh && rows.length && ok.length === rows.length) recordSnapshot(total, invested);

  const prev = animate || !pfView ? { total: 0 } : pfView;
  countUp($("#pf-total"), prev.total, total, fmt, animate ? 1200 : 700);
  pfView = { total };
  const dayEl = $("#pf-day"), plEl = $("#pf-pl");
  dayEl.textContent = ok.length ? `${signed(day)}` : "–";
  dayEl.className = trend(day);
  plEl.innerHTML = ok.length ? `${signed(pl)}${invested ? `<small class="pl-pct">${pctFmt((pl / invested) * 100)}</small>` : ""}` : "–";
  plEl.className = trend(pl);

  renderDepotChart(total);

  const ul = $("#pf-list");
  if (!positions.length) {
    ul.innerHTML = `<li class="empty">Noch keine Käufe. Erfasse deinen ersten.</li>`;
    return;
  }
  ul.innerHTML = rows
    .sort((a, b) => (b.value || 0) - (a.value || 0))
    .map((r) => {
      const [exch, sym] = splitTicker(r.ticker);
      const name = quotes.items?.[r.ticker]?.name || "";
      return `
        <li class="pos" data-pos="${r.id}">
          <span class="pos-badge">${escapeHTML(sym.slice(0, 4))}</span>
          <div class="info">
            <strong>${escapeHTML(name || sym)}</strong>
            <small>${escapeHTML(exch ? exch + " · " : "")}${qtyFmt(r.qty)} Stk.${r.missing ? "" : ` · ${r.cur} ${NUM.format(r.price)}`}</small>
          </div>
          <span class="amt-wrap">
            <span class="amt">${r.missing ? "Kein Kurs" : fmt(r.value)}</span>
            ${r.missing ? "" : `<small class="amt-orig ${trend(r.pct)}">${pctFmt(r.pct)} heute</small>`}
          </span>
        </li>`;
    }).join("");
}

// Setup-Karte
$("#pf-setup").addEventListener("click", async (e) => {
  if (e.target.closest("#pf-template")) {
    try {
      await navigator.clipboard.writeText(TEMPLATE_TSV);
      toast("Vorlage kopiert – in Zelle A1 einfügen");
    } catch {
      prompt("Kopiere diesen Text und füge ihn in Zelle A1 ein:", TEMPLATE_TSV);
    }
    haptic.tap();
  }
  if (e.target.closest("#pf-connect")) {
    const link = $("#pf-link").value.trim();
    const err = $("#pf-error");
    if (!sheetCsvUrl(link)) {
      err.textContent = "Das sieht nicht nach einem Google-Tabellen-Link aus. Bitte über Teilen → Link kopieren.";
      err.hidden = false;
      return haptic.tap();
    }
    localStorage.setItem(SHEET_KEY, link);
    setupOpen = false;
    haptic.success();
    await refreshQuotes(true);
    if (!quotesError) toast(`${Object.keys(quotes.items || {}).length} Titel gefunden`);
  }
});
$("#pf-change-link").addEventListener("click", () => { setupOpen = !setupOpen; renderInvest(); haptic.tap(); });

// ---------- Kauf erfassen / bearbeiten ----------
let buyCtx = { posId: null, buyId: null };

function openBuyModal({ posId = null, buyId = null } = {}) {
  const p = positions.find((x) => x.id === posId);
  const b = p?.buys.find((x) => x.id === buyId);
  const tickers = Object.keys(quotes.items || {});
  if (p && !tickers.includes(p.ticker)) tickers.push(p.ticker);
  if (!tickers.length) {
    toast(sheetLink() ? "Keine Titel in der Tabelle gefunden" : "Zuerst die Google-Tabelle verbinden");
    return haptic.tap();
  }
  buyCtx = { posId: p?.id || null, buyId: b?.id || null };
  $("#pos-title").textContent = b ? "Kauf bearbeiten" : "Kauf erfassen";
  const sel = $("#pos-ticker");
  sel.innerHTML = tickers.map((t) => {
    const name = quotes.items?.[t]?.name;
    return `<option value="${escapeHTML(t)}">${escapeHTML(t)}${name ? " · " + escapeHTML(name) : ""}</option>`;
  }).join("");
  if (p) sel.value = p.ticker;
  sel.disabled = !!p;
  $("#pos-date").value = b?.date || todayISO();
  AmountField.set($("#pos-qty"), b?.qty || 0);
  AmountField.set($("#pos-price"), b?.price || 0);
  AmountField.set($("#pos-invested"), b?.invested || 0);
  setPosMode(b?.price ? "price" : "qty");
  $("#pos-error").hidden = true;
  $("#pos-delete").hidden = !b;
  $("#pos-modal").showModal();
  haptic.tap();
}

$("#pf-add").addEventListener("click", () => openBuyModal());
$("#pf-list").addEventListener("click", (e) => {
  const row = e.target.closest("[data-pos]");
  if (row) openPosDetail(row.dataset.pos);
});

// ---------- Stückzahl aus Kaufkurs ----------
const posMode = () => document.querySelector('input[name="posmode"]:checked').value;
const posCur = () => {
  const c = quotes.items?.[$("#pos-ticker").value]?.cur || "CHF";
  return c === "GBX" ? "GBP" : c;
};

function setPosMode(mode) {
  document.querySelector(`input[name="posmode"][value="${mode}"]`).checked = true;
  const byPrice = mode === "price";
  $("#pos-qty").hidden = byPrice;
  $("#pos-price").hidden = !byPrice;
  $("#pos-calc").hidden = !byPrice;
  const price = $("#pos-price");
  price.dataset.unit = posCur();
  AmountField.render(price);
  updatePosCalc();
}

// Stück = bezahlter Betrag (in Titel-Währung, Kurs vom Kaufdatum) ÷ Kaufkurs
async function qtyFromPrice() {
  const price = AmountField.get($("#pos-price")).value;
  const invested = AmountField.get($("#pos-invested")).value;
  if (!(price > 0 && invested > 0)) return 0;
  const cur = posCur();
  let investedCur = invested;
  if (cur !== "CHF") {
    const fx = await fxRates($("#pos-date").value);
    if (!fx.rates[cur]) throw new Error(`Für ${cur} gibt es keinen Wechselkurs.`);
    investedCur = invested * fx.rates[cur];
  }
  return +(investedCur / price).toFixed(4);
}

async function updatePosCalc() {
  const box = $("#pos-calc");
  if (posMode() !== "price") return;
  let qty = 0;
  try { qty = await qtyFromPrice(); } catch (err) { box.textContent = err.message; return; }
  if (!(qty > 0)) { box.innerHTML = `<span class="calc-muted">Kaufkurs und Betrag eingeben – die Stückzahl rechnet sich selbst.</span>`; return; }
  const whole = Math.floor(qty + 1e-9);
  // Hinweis auf ganze Anteile nur, wenn der Rest nach plausiblen Gebühren aussieht (≤ 3 %)
  const fractional = qty - whole > 0.0001 && whole > 0 && (qty - whole) / qty <= 0.03;
  box.innerHTML = `
    <span class="calc-label">Ergibt</span>
    <strong>${qtyFmt(qty)} Stk.</strong>
    ${fractional && whole > 0 ? `<span class="calc-muted">Kaufst du nur ganze Anteile, sind es wohl <button type="button" class="link-btn inline" id="pos-use-whole">${whole} Stk.</button> – der Rest sind Gebühren.</span>` : ""}`;
}

document.querySelectorAll('input[name="posmode"]').forEach((r) => r.addEventListener("change", () => { setPosMode(posMode()); haptic.tap(); }));
["#pos-price", "#pos-invested"].forEach((sel) => $(sel).addEventListener("amountchange", updatePosCalc));
$("#pos-date").addEventListener("change", updatePosCalc);
$("#pos-ticker").addEventListener("change", () => setPosMode(posMode()));
$("#pos-calc").addEventListener("click", (e) => {
  if (!e.target.closest("#pos-use-whole")) return;
  AmountField.set($("#pos-qty"), Number(e.target.textContent.replace(/[^\d]/g, "")));
  setPosMode("qty");
  haptic.tap();
});

async function savePosition(p) {
  renderInvest();
  renderPosDetail();
  try { await dbPutMany(POS, [p]); } catch (err) { alert("Speichern fehlgeschlagen: " + err.message); }
}

$("#pos-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const invested = round2(AmountField.get($("#pos-invested")).value);
  const date = $("#pos-date").value;
  const byPrice = posMode() === "price";
  let qty = AmountField.get($("#pos-qty")).value;
  let price = null;
  if (byPrice) {
    price = AmountField.get($("#pos-price")).value;
    if (!(price > 0)) return AmountField.flag($("#pos-price"));
    if (!(invested > 0)) return AmountField.flag($("#pos-invested"));
    try { qty = await qtyFromPrice(); } catch (err) { $("#pos-error").textContent = err.message; $("#pos-error").hidden = false; return; }
  }
  if (!(qty > 0)) return AmountField.flag($("#pos-qty"));
  if (!date) { e.preventDefault(); $("#pos-error").textContent = "Bitte ein Kaufdatum angeben."; $("#pos-error").hidden = false; return; }

  const ticker = $("#pos-ticker").value;
  let p = positions.find((x) => x.id === buyCtx.posId) || positions.find((x) => x.ticker === ticker);
  if (!p) {
    p = { id: newId(), ticker, created: todayISO(), buys: [] };
    positions.push(p);
  }
  const buy = { id: buyCtx.buyId || newId(), date, qty, invested };
  if (byPrice) { buy.price = price; buy.priceCur = posCur(); }
  $("#pos-modal").close();
  p.buys = buyCtx.buyId ? p.buys.map((b) => (b.id === buy.id ? buy : b)) : [...p.buys, buy];
  p.buys.sort((a, b) => a.date.localeCompare(b.date));
  haptic.success();
  savePosition(p);
});

$("#pos-delete").addEventListener("click", async () => {
  const p = positions.find((x) => x.id === buyCtx.posId);
  if (!p || !buyCtx.buyId || !confirm("Diesen Kauf löschen?")) return;
  $("#pos-modal").close();
  p.buys = p.buys.filter((b) => b.id !== buyCtx.buyId);
  haptic.tap();
  if (p.buys.length) return savePosition(p);
  deletePosition(p.id);
});

async function deletePosition(id) {
  positions = positions.filter((x) => x.id !== id);
  if (detailPosId === id) closePosDetail();
  renderInvest();
  try { await dbDelete(POS, id); } catch (err) { alert("Löschen fehlgeschlagen: " + err.message); }
}

// ---------- Titel-Detail mit TradingView-Kursdiagramm ----------
let detailPosId = null;

// Google-Börsenkürzel → TradingView
function tvSymbol(ticker) {
  const [ex, sym] = splitTicker(ticker);
  const MAP = { SWX: "SIX", VTX: "SIX", NYSEARCA: "AMEX", LON: "LSE", ETR: "XETR", FRA: "FWB", EPA: "EURONEXT", AMS: "EURONEXT", BIT: "MIL" };
  return ex ? `${MAP[ex] || ex}:${sym}` : sym;
}

function mountTradingView(ticker) {
  const box = $("#tv-box");
  box.innerHTML = `<div class="tradingview-widget-container"><div class="tradingview-widget-container__widget"></div>
    <div class="tradingview-widget-copyright"><a href="https://www.tradingview.com/" rel="noopener nofollow" target="_blank">Chart von TradingView</a></div></div>`;
  $("#tv-note").textContent = navigator.onLine === false
    ? "Offline: Das Kursdiagramm braucht Internet."
    : "Kursdiagramm von TradingView. Kann bis zu 15 Min. verzögert sein.";
  if (navigator.onLine === false) return;
  const s = document.createElement("script");
  s.src = "https://s3.tradingview.com/external-embedding/embed-widget-symbol-overview.js";
  s.async = true;
  s.textContent = JSON.stringify({
    symbols: [["", `${tvSymbol(ticker)}|12M`]],
    chartOnly: false,
    width: "100%",
    height: 300,
    locale: "de_DE",
    colorTheme: "dark",
    theme: "dark",
    isTransparent: false,
    backgroundColor: "#121212",
    widgetFontColor: "#8f8f8f",
    autosize: false,
    showVolume: false,
    hideDateRanges: false,
    hideMarketStatus: true,
    hideSymbolLogo: true,
    scalePosition: "right",
    scaleMode: "Normal",
    fontFamily: "Helvetica Neue, Helvetica, Arial, sans-serif",
    fontSize: "10",
    noTimeScale: false,
    valuesTracking: "1",
    changeMode: "price-and-percent",
    chartType: "area",
    lineWidth: 2,
    lineType: 0,
    // Tageskurse auch für kurze Zeiträume (Minuten-Kurse gibt es für die SIX im Widget nicht)
    dateRanges: ["1m|1D", "3m|1D", "6m|1D", "12m|1D", "60m|1W", "all|1M"],
    lineColor: "#ffd400",
    topColor: "rgba(255, 212, 0, 0.28)",
    bottomColor: "rgba(255, 212, 0, 0)",
    gridLineColor: "rgba(255, 255, 255, 0.06)",
  });
  box.querySelector(".tradingview-widget-container").appendChild(s);
}

async function renderPosDetail() {
  if (!detailPosId) return;
  const rows = await valuePositions();
  const r = rows.find((x) => x.id === detailPosId);
  if (!r) return closePosDetail();
  const [exch, sym] = splitTicker(r.ticker);
  const name = quotes.items?.[r.ticker]?.name || sym;
  $("#pos-detail-title").textContent = name;

  const avg = r.qty ? r.invested / r.qty : 0;
  const since = posSince(r);
  const months = monthsBetween(since, todayISO());
  const held = months >= 1 ? `seit ${months} ${months === 1 ? "Monat" : "Monaten"}` : "seit diesem Monat";

  $("#pos-detail-top").innerHTML = `
    <div class="pos-hero">
      <span class="fc-label">${escapeHTML(r.ticker)}</span>
      <strong class="pos-value">${r.missing ? "Kein Kurs" : fmt(r.value)}</strong>
      ${r.missing ? "" : `<span class="pos-sub ${trend(r.pct)}">${r.cur} ${NUM.format(r.price)} · ${pctFmt(r.pct)} heute</span>`}
      ${r.missing ? "" : `<span class="pos-pl ${trend(r.pl)}">${signed(r.pl)}${r.invested ? ` · ${pctFmt((r.pl / r.invested) * 100)}` : ""} seit Kauf</span>`}
    </div>`;

  $("#pos-detail-bottom").innerHTML = `
    <div class="kpis">
      <div class="kpi"><span class="label">Stück</span><strong>${qtyFmt(r.qty)}</strong><span class="unit">${escapeHTML(exch || sym)}</span></div>
      <div class="kpi"><span class="label">Ø Kauf</span><strong>${NUM.format(avg)}</strong><span class="unit">CHF / Stk.</span></div>
      <div class="kpi"><span class="label">Heute</span><strong>${r.missing ? "–" : NUM.format(r.price * r.rate)}</strong><span class="unit">CHF / Stk.</span></div>
    </div>
    <p class="gc-explain held">Gehalten ${held} (erster Kauf am ${parseISO(since).toLocaleDateString("de-CH")}) · investiert ${fmt(r.invested)}</p>

    <div class="detail-actions">
      <button type="button" class="btn" data-add-buy>Kauf hinzufügen</button>
      <button type="button" class="btn outline" data-del-pos>Position löschen</button>
    </div>

    <h2 class="section-title">Käufe</h2>
    <ul class="tx-list">
      ${[...r.buys].sort((a, b) => b.date.localeCompare(a.date)).map((b) => `
        <li class="tx" data-buy="${b.id}">
          <span class="pos-badge small">KAUF</span>
          <div class="info">
            <strong>${qtyFmt(b.qty)} Stk.</strong>
            <small>${parseISO(b.date).toLocaleDateString("de-CH")}${b.price ? ` · à ${b.priceCur || "CHF"} ${NUM.format(b.price)}` : b.qty ? ` · à ${fmt((b.invested || 0) / b.qty)}` : ""}</small>
          </div>
          <span class="amt-wrap"><span class="amt">${fmt(b.invested || 0)}</span></span>
        </li>`).join("")}
    </ul>`;
}

function openPosDetail(id) {
  const p = positions.find((x) => x.id === id);
  if (!p) return;
  detailPosId = id;
  const el = $("#pos-detail");
  el.hidden = false;
  el.scrollTop = 0;
  el.classList.remove("closing");
  document.body.classList.add("no-scroll");
  renderPosDetail();
  mountTradingView(p.ticker);
  haptic.tap();
  if (!history.state?.posDetail) history.pushState({ posDetail: id }, "");
}

function closePosDetail(fromHistory = false) {
  if (!detailPosId) return;
  detailPosId = null;
  const el = $("#pos-detail");
  el.classList.add("closing");
  setTimeout(() => {
    if (!detailPosId) { el.hidden = true; el.classList.remove("closing"); $("#tv-box").innerHTML = ""; }
  }, 220);
  document.body.classList.remove("no-scroll");
  haptic.tap();
  if (!fromHistory && history.state?.posDetail) { ignorePop = true; history.back(); }
}

$("#pos-back").addEventListener("click", () => closePosDetail());

$("#pos-detail-bottom").addEventListener("click", (e) => {
  if (e.target.closest("[data-add-buy]")) return openBuyModal({ posId: detailPosId });
  if (e.target.closest("[data-del-pos]")) {
    const p = positions.find((x) => x.id === detailPosId);
    if (p && confirm(`Position ${p.ticker} mit allen Käufen löschen?`)) deletePosition(p.id);
    return;
  }
  const row = e.target.closest("[data-buy]");
  if (row) openBuyModal({ posId: detailPosId, buyId: row.dataset.buy });
});

// =====================================================
//  RENDER
// =====================================================
function renderAll() {
  renderMonthFilter();
  renderSummary();
  renderTiles();
  renderGoals();
  renderCategorySelect();
  renderList();
  if ($("#screen-stats").classList.contains("active")) renderStats();
  renderFullscreen();
  renderGoalDetail();
}

// =====================================================
//  BACKUP (Export / Import)
// =====================================================
$("#export-btn").addEventListener("click", async () => {
  const data = JSON.stringify({ app: "FinanceBro", version: 3, exported: new Date().toISOString(), transactions, goals, positions }, null, 2);
  const name = `financebro-backup-${todayISO()}.json`;
  const file = new File([data], name, { type: "application/json" });

  // iPhone: Teilen-Menü → "In Dateien sichern" (z.B. iCloud Drive)
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: name });
      return;
    } catch (e) {
      if (e.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

$("#import-btn").addEventListener("click", () => $("#import-file").click());

$("#import-file").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const list = (Array.isArray(parsed) ? parsed : parsed.transactions || [])
      .filter((t) => t && t.id && t.type && t.date && !isNaN(t.amount))
      .map(migrateTx);
    const goalList = (parsed.goals || []).filter((g) => g && g.id && g.name && g.target > 0);

    const haveTx = new Set(transactions.map((t) => t.id));
    const haveGoals = new Set(goals.map((g) => g.id));
    const freshTx = list.filter((t) => !haveTx.has(t.id));
    const freshGoals = goalList.filter((g) => !haveGoals.has(g.id));

    await dbPutMany(TX, freshTx);
    await dbPutMany(GOALS, freshGoals);
    const havePos = new Set(positions.map((x) => x.id));
    const freshPos = (parsed.positions || []).filter((x) => x && x.id && x.ticker && !havePos.has(x.id)).map(migratePos);
    await dbPutMany(POS, freshPos);
    positions.push(...freshPos);
    transactions.push(...freshTx);
    goals.push(...freshGoals);
    renderAll();
    haptic.success();
    const dupes = list.length - freshTx.length;
    alert(`${freshTx.length} Buchungen und ${freshGoals.length} Sparziele importiert` + (dupes ? `, ${dupes} Buchungen waren schon vorhanden.` : "."));
  } catch (err) {
    alert("Backup konnte nicht gelesen werden: " + err.message);
  }
});

// =====================================================
//  START
// =====================================================
async function init() {
  $("#f-date").value = todayISO();
  initAmountInputs();
  try {
    const data = await load();
    transactions = data.list;
    goals = data.goalList;
    positions = (data.posList || []).map(migratePos);
    const changedPos = positions.filter((x, i) => x !== data.posList[i]);
    if (changedPos.length) dbPutMany(POS, changedPos).catch(() => {});
  } catch (e) {
    alert("Datenbank konnte nicht geöffnet werden: " + e.message);
  }
  renderAll();
  renderInvest();
  refreshQuotes();

  // Browser bitten, die Daten nicht automatisch zu löschen
  if (navigator.storage?.persist) {
    try {
      const persisted = (await navigator.storage.persisted()) || (await navigator.storage.persist());
      $("#storage-info").textContent = persisted
        ? "Gespeichert lokal auf diesem Gerät (dauerhaft). Sichere trotzdem ab und zu ein Backup."
        : "Gespeichert lokal auf diesem Gerät. Tipp: App zum Home-Bildschirm hinzufügen und regelmässig ein Backup sichern.";
    } catch { /* ignorieren */ }
  }

  // Offline-Modus
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch((e) => console.warn("Service Worker", e));
  }
}

init();

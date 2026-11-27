// =====================================================
//  KONFIGURATION – hier Kategorien & Kacheln anpassen
// =====================================================
const CATEGORIES = {
  expense: [
    { id: "food",      name: "Essen",        icon: "dining",   color: "#ffd400" },
    { id: "transport", name: "Mobilität",    icon: "bike",     color: "#ffb800" },
    { id: "clothing",  name: "Kleidung",     icon: "shirt",    color: "#d4d4d4" },
    { id: "leisure",   name: "Freizeit",     icon: "ticket",   color: "#ffffff" },
    { id: "invest",    name: "Anlegen",      icon: "growth",   color: "#ffe866" },
    { id: "other",     name: "Sonstiges",    icon: "box",      color: "#a3a3a3" },
    { id: "rent",      name: "Miete",        icon: "home",     color: "#fff3b0" },
    { id: "insurance", name: "Versicherung", icon: "shield",   color: "#7a7a7a" },
  ],
  income: [
    { id: "salary",  name: "Lohn",       icon: "briefcase", color: "#ffd400" },
    { id: "side",    name: "Nebenjob",   icon: "receipt",   color: "#ffe866" },
    { id: "gift",    name: "Geschenk",   icon: "gift",      color: "#ffffff" },
    { id: "otherIn", name: "Sonstiges",  icon: "plus",      color: "#bdbdbd" },
  ],
};

// Linien-Icons (24×24, stroke = currentColor)
const ICONS = {
  cart:      '<circle cx="9" cy="20" r="1.3"/><circle cx="17" cy="20" r="1.3"/><path d="M3 4h2l2.4 11h10.2l2-8H6.2"/>',
  dining:    '<path d="M6 3v5a2 2 0 0 0 4 0V3M8 10v11M17 21V3c-2 1.5-3 4-3 7.5h3"/>',
  bike:      '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l3.5-7H16l2 7M9.5 9l3 7H6M14 6h2.5"/>',
  ticket:    '<path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z"/><path d="M14 8v1.5M14 11.25v1.5M14 14.5V16"/>',
  shirt:     '<path d="M8.5 4L3 7l2 4.5 3-1.2V20h8v-9.7l3 1.2L21 7l-5.5-3c-.6 1.6-1.9 2.5-3.5 2.5S9.1 5.6 8.5 4z"/>',
  growth:    '<path d="M3 20h18"/><path d="M4 16l5-5 4 3 7-8"/><path d="M15 6h5v5"/>',
  bag:       '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  cup:       '<path d="M4 9h12v4a6 6 0 0 1-6 6 6 6 0 0 1-6-6z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3v3M12 3v3"/>',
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

// IDs der 6 Kacheln auf dem Startscreen
const QUICK_TILES = ["food", "transport", "clothing", "leisure", "invest", "other"];

// Alte Kategorien → neue (bestehende Buchungen werden beim Laden umgestellt)
const CATEGORY_MIGRATION = { eating: "food", coffee: "food", shopping: "clothing", household: "other" };

const STORAGE_KEY = "budget-app-transactions";
const CURRENCY = new Intl.NumberFormat("de-CH", { style: "currency", currency: "CHF" });

// =====================================================
//  STATE & STORAGE
// =====================================================
let transactions = [];
let selectedMonth = currentMonthKey();
let quickCategory = null;

// ---------- Lokale Datenbank (IndexedDB) ----------
const DB_NAME = "financebro";
const DB_STORE = "transactions";
let dbPromise = null;

function openDB() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(DB_STORE, { keyPath: "id" });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function dbRun(mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, mode);
    const result = fn(tx.objectStore(DB_STORE));
    tx.oncomplete = () => resolve(result?.result ?? result);
    tx.onerror = () => reject(tx.error);
  });
}

const dbGetAll = () => dbRun("readonly", (store) => store.getAll());
const dbPutMany = (list) => dbRun("readwrite", (store) => list.forEach((t) => store.put(t)));
const dbDelete = (id) => dbRun("readwrite", (store) => store.delete(id));

const migrateCategory = (t) => ({ ...t, category: CATEGORY_MIGRATION[t.category] || t.category });

async function load() {
  // Einmalige Übernahme der alten Daten aus localStorage
  const legacy = localStorage.getItem(STORAGE_KEY);
  if (legacy) {
    try {
      await dbPutMany((JSON.parse(legacy) || []).map(migrateCategory));
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) {
      console.warn("Übernahme alter Daten fehlgeschlagen", e);
    }
  }
  const list = (await dbGetAll()).map(migrateCategory);
  return list;
}

async function addTransaction({ type, amount, category, note = "", date }) {
  const t = {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    type,
    amount: Math.round(Number(amount) * 100) / 100,
    category,
    note: note.trim(),
    date: date || todayISO(),
  };
  transactions.push(t);
  renderAll();
  try {
    await dbPutMany([t]);
  } catch (e) {
    alert("Speichern fehlgeschlagen: " + e.message);
  }
}

async function deleteTransaction(id) {
  transactions = transactions.filter((t) => t.id !== id);
  renderAll();
  try {
    await dbDelete(id);
  } catch (e) {
    alert("Löschen fehlgeschlagen: " + e.message);
  }
}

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
// Montag der aktuellen Woche
function weekStartISO() {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return toISO(d);
}
function monthLabel(key, opts = { month: "long", year: "numeric" }) {
  const [y, m] = key.split("-");
  return new Date(y, m - 1).toLocaleDateString("de-CH", opts);
}
const NUM = new Intl.NumberFormat("de-CH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function currentMonthKey() {
  return todayISO().slice(0, 7); // "2026-11"
}
function getCategory(id) {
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

// =====================================================
//  NAVIGATION
// =====================================================
const TITLES = { quick: "Schnellerfassung", list: "Buchungen", stats: "Auswertung" };

document.querySelectorAll(".bottom-nav button").forEach((btn) => {
  btn.addEventListener("click", () => showScreen(btn.dataset.screen));
});

const SCREENS = ["quick", "list", "stats"];
let currentScreen = "quick";

function showScreen(name, direction = 0) {
  if (name === currentScreen) return;
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active", "from-left", "from-right"));
  document.querySelectorAll(".bottom-nav button").forEach((b) => b.classList.remove("active"));
  const screen = $(`#screen-${name}`);
  if (!direction) direction = SCREENS.indexOf(name) > SCREENS.indexOf(currentScreen) ? 1 : -1;
  screen.classList.add("active", direction > 0 ? "from-right" : "from-left");
  $(`.bottom-nav button[data-screen="${name}"]`).classList.add("active");
  $("#screen-title").textContent = TITLES[name];
  document.body.dataset.screen = name;
  currentScreen = name;
  window.scrollTo(0, 0);
  if (name === "stats") renderStats(); // Sankey braucht sichtbaren Container
}

// ---------- Swipe zwischen den Ansichten (Handy) ----------
let touchStart = null;

document.addEventListener("touchstart", (e) => {
  const t = e.touches[0];
  const edge = 24; // Bildschirmränder frei lassen (iOS-Zurück-Geste)
  if (e.touches.length !== 1 || $("#quick-modal").open ||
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
  // nur klar horizontale Wischbewegungen zählen
  if (!fast || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;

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
    sorted.map((m) => {
      return `<option value="${m}">${monthLabel(m)}</option>`;
    }).join("") + `<option value="all">Alle</option>`;
  sel.value = selectedMonth;
}

$("#month-filter").addEventListener("change", (e) => {
  selectedMonth = e.target.value;
  renderAll();
});

// =====================================================
//  SCREEN 1: SCHNELLERFASSUNG
// =====================================================
// Homescreen zeigt immer den aktuellen Tag / Monat
function renderSummary() {
  const today = todayISO();
  const month = currentMonthKey();
  const monthList = transactions.filter((t) => t.date.startsWith(month));
  const todayExp = sumBy(transactions.filter((t) => t.date === today), "expense");
  const exp = sumBy(monthList, "expense");
  const inc = sumBy(monthList, "income");
  $("#sum-today").textContent = fmt(todayExp);
  $("#sum-expense").textContent = fmt(exp);
  $("#sum-balance").textContent = fmt(inc - exp);
  $("#sum-month-label").textContent = `Ausgaben ${monthLabel(month, { month: "long" })}`;
}

function renderTiles() {
  $("#tiles").innerHTML = QUICK_TILES.map((id) => {
    const c = getCategory(id);
    return `
      <button class="tile" data-cat="${id}" style="--c:${c.color}">
        <span class="name">${c.name}</span>
      </button>`;
  }).join("");
}

$("#tiles").addEventListener("click", (e) => {
  const tile = e.target.closest(".tile");
  if (!tile) return;
  quickCategory = tile.dataset.cat;
  const c = getCategory(quickCategory);
  $("#quick-title").textContent = c.name;
  $("#quick-form").reset();
  $("#quick-modal").showModal();
  $("#quick-amount").focus();
});

$("#quick-form").addEventListener("submit", () => {
  const amount = $("#quick-amount").value;
  if (!amount) return;
  addTransaction({
    type: "expense",
    amount,
    category: quickCategory,
    note: $("#quick-note").value,
  });
});

$("#quick-cancel").addEventListener("click", () => $("#quick-modal").close());

// =====================================================
//  SCREEN 2: BUCHUNGEN
// =====================================================
function renderCategorySelect() {
  const type = document.querySelector('input[name="type"]:checked').value;
  $("#f-category").innerHTML = CATEGORIES[type]
    .map((c) => `<option value="${c.id}">${c.name}</option>`)
    .join("");
}

document.querySelectorAll('input[name="type"]').forEach((r) =>
  r.addEventListener("change", renderCategorySelect)
);

$("#tx-form").addEventListener("submit", (e) => {
  e.preventDefault();
  addTransaction({
    type: document.querySelector('input[name="type"]:checked').value,
    amount: $("#f-amount").value,
    category: $("#f-category").value,
    note: $("#f-note").value,
    date: $("#f-date").value,
  });
  $("#f-amount").value = "";
  $("#f-note").value = "";
});

function renderList() {
  const list = [...filtered()].sort((a, b) => b.date.localeCompare(a.date));
  const ul = $("#tx-list");
  if (!list.length) {
    ul.innerHTML = `<li class="empty">Noch keine Buchungen</li>`;
    return;
  }
  ul.innerHTML = list.map((t) => {
    const c = getCategory(t.category);
    const sign = t.type === "income" ? "+" : "−";
    const date = new Date(t.date).toLocaleDateString("de-CH");
    return `
      <li style="--c:${c.color}">
        <span class="chip">${icon(c.icon)}</span>
        <div class="info">
          <strong>${c.name}</strong>
          <small>${date}${t.note ? " · " + escapeHTML(t.note) : ""}</small>
        </div>
        <span class="amt ${t.type}">${sign} ${fmt(t.amount)}</span>
        <button class="del" data-id="${t.id}" aria-label="Löschen">${icon("close")}</button>
      </li>`;
  }).join("");
}

$("#tx-list").addEventListener("click", (e) => {
  const btn = e.target.closest(".del");
  if (btn) deleteTransaction(btn.dataset.id);
});

function escapeHTML(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// =====================================================
//  SCREEN 3: AUSWERTUNG (Sankey + Breakdown)
// =====================================================
function renderStats() {
  const list = filtered();
  renderKpis(list);
  renderSankey(list);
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
  const isCurrent = selectedMonth === currentMonthKey();
  let tiles;

  if (isCurrent) {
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
      days = Math.round((new Date(todayISO()) - new Date(first)) / 86400000) + 1;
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

/**
 * Einfaches 3-Spalten-Sankey ohne Library:
 *   Einnahmen-Kategorien  →  Budget  →  Ausgaben-Kategorien (+ Erspartes)
 * Falls Ausgaben > Einnahmen, kommt links ein "Defizit"-Knoten dazu.
 */
function renderSankey(list) {
  const container = $("#sankey");
  const incomes = groupByCategory(list, "income");
  const expenses = groupByCategory(list, "expense");
  const totalIn = incomes.reduce((s, c) => s + c.value, 0);
  const totalOut = expenses.reduce((s, c) => s + c.value, 0);

  if (!totalIn && !totalOut) {
    container.innerHTML = `<p class="empty">Noch keine Daten für diesen Zeitraum</p>`;
    return;
  }

  // Ausgleichsknoten, damit beide Seiten gleich gross sind
  if (totalIn > totalOut) {
    expenses.push({ id: "_saved", name: "Erspart", icon: "dot", color: "#ffffff", value: totalIn - totalOut });
  } else if (totalOut > totalIn) {
    incomes.push({ id: "_deficit", name: "Defizit", icon: "dot", color: "#ff4d4d", value: totalOut - totalIn });
  }
  const total = Math.max(totalIn, totalOut);

  // Layout
  const W = 600, H = 360;
  const nodeW = 14, gap = 8;
  const colX = [110, W / 2 - nodeW / 2, W - 110 - nodeW];
  const usableH = (n) => H - gap * (n - 1);
  const scale = Math.min(usableH(incomes.length), usableH(expenses.length)) / total;

  const layoutColumn = (nodes) => {
    const colH = nodes.reduce((s, n) => s + n.value * scale, 0) + gap * (nodes.length - 1);
    let y = (H - colH) / 2;
    return nodes.map((n) => {
      const h = n.value * scale;
      const out = { ...n, y, h };
      y += h + gap;
      return out;
    });
  };

  const left = layoutColumn(incomes);
  const right = layoutColumn(expenses);
  const midH = total * scale;
  const mid = { y: (H - midH) / 2, h: midH };

  // Pfad zwischen zwei Bändern (Bezier)
  const band = (x0, y0, x1, y1, h) => {
    const xm = (x0 + x1) / 2;
    return `M${x0},${y0 + h / 2} C${xm},${y0 + h / 2} ${xm},${y1 + h / 2} ${x1},${y1 + h / 2}`;
  };

  let svg = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">`;

  // Links: Einnahmen → Budget
  let midY = mid.y;
  left.forEach((n) => {
    svg += `<path class="link" d="${band(colX[0] + nodeW, n.y, colX[1], midY, n.h)}"
             stroke="${n.color}" stroke-width="${Math.max(n.h, 1)}">
             <title>${n.name}: ${fmt(n.value)}</title></path>`;
    midY += n.h;
  });

  // Rechts: Budget → Ausgaben
  midY = mid.y;
  right.forEach((n) => {
    svg += `<path class="link" d="${band(colX[1] + nodeW, midY, colX[2], n.y, n.h)}"
             stroke="${n.color}" stroke-width="${Math.max(n.h, 1)}">
             <title>${n.name}: ${fmt(n.value)}</title></path>`;
    midY += n.h;
  });

  // Knoten + Labels
  left.forEach((n) => {
    svg += `<rect x="${colX[0]}" y="${n.y}" width="${nodeW}" height="${Math.max(n.h, 1)}" fill="${n.color}" rx="3"/>`;
    svg += `<text x="${colX[0] - 6}" y="${n.y + n.h / 2}" text-anchor="end" dominant-baseline="middle">
              ${n.name} · ${fmt(n.value)}</text>`;
  });
  svg += `<rect x="${colX[1]}" y="${mid.y}" width="${nodeW}" height="${mid.h}" fill="#ffd400" rx="3"/>`;
  svg += `<text x="${colX[1] + nodeW / 2}" y="${mid.y - 8}" text-anchor="middle">Budget ${fmt(total)}</text>`;
  right.forEach((n) => {
    svg += `<rect x="${colX[2]}" y="${n.y}" width="${nodeW}" height="${Math.max(n.h, 1)}" fill="${n.color}" rx="3"/>`;
    svg += `<text x="${colX[2] + nodeW + 6}" y="${n.y + n.h / 2}" dominant-baseline="middle">
              ${n.name} · ${fmt(n.value)}</text>`;
  });

  svg += `</svg>`;
  container.innerHTML = svg;
}

// =====================================================
//  INIT
// =====================================================
function renderAll() {
  renderMonthFilter();
  renderSummary();
  renderTiles();
  renderList();
  if ($("#screen-stats").classList.contains("active")) renderStats();
}

// =====================================================
//  BACKUP (Export / Import)
// =====================================================
$("#export-btn").addEventListener("click", async () => {
  const data = JSON.stringify({ app: "FinanceBro", version: 1, exported: new Date().toISOString(), transactions }, null, 2);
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
      .map(migrateCategory);
    const existing = new Set(transactions.map((t) => t.id));
    const fresh = list.filter((t) => !existing.has(t.id));
    await dbPutMany(fresh);
    transactions.push(...fresh);
    renderAll();
    alert(`${fresh.length} Buchungen importiert` + (list.length - fresh.length ? `, ${list.length - fresh.length} waren schon vorhanden.` : "."));
  } catch (err) {
    alert("Backup konnte nicht gelesen werden: " + err.message);
  }
});

// =====================================================
//  START
// =====================================================
async function init() {
  $("#f-date").value = todayISO();
  renderCategorySelect();
  try {
    transactions = await load();
  } catch (e) {
    alert("Datenbank konnte nicht geöffnet werden: " + e.message);
  }
  renderAll();

  // Browser bitten, die Daten nicht automatisch zu löschen
  if (navigator.storage?.persist) {
    const persisted = (await navigator.storage.persisted()) || (await navigator.storage.persist());
    $("#storage-info").textContent = persisted
      ? "Gespeichert lokal auf diesem Gerät (dauerhaft). Sichere trotzdem ab und zu ein Backup."
      : "Gespeichert lokal auf diesem Gerät. Tipp: App zum Home-Bildschirm hinzufügen und regelmässig ein Backup sichern.";
  }

  // Offline-Modus
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch((e) => console.warn("Service Worker", e));
  }
}

init();

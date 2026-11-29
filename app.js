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
let selectedMonth = currentMonthKey();
let quickCategory = null;
let chartMode = localStorage.getItem(CHART_MODE_KEY) || "sankey";

// =====================================================
//  LOKALE DATENBANK (IndexedDB)
// =====================================================
const DB_NAME = "financebro";
const TX = "transactions";
const GOALS = "goals";
let dbPromise = null;

function openDB() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 2);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(TX)) db.createObjectStore(TX, { keyPath: "id" });
        if (!db.objectStoreNames.contains(GOALS)) db.createObjectStore(GOALS, { keyPath: "id" });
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
  return { list, goalList: await dbGetAll(GOALS) };
}

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));

async function addTransaction({ type, amount, category, note = "", date, goalId = null }) {
  const t = {
    id: newId(),
    type,
    amount: Math.round(Number(amount) * 100) / 100,
    category,
    note: note.trim(),
    date: date || todayISO(),
  };
  if (type === "saving" && goalId) t.goalId = goalId;

  const goal = goals.find((g) => g.id === t.goalId);
  const wasReached = goal && goalSaved(goal.id) >= goal.target;

  transactions.push(t);
  renderAll();

  haptic.success();
  if (goal && !wasReached && goalSaved(goal.id) >= goal.target) toast(`Ziel erreicht: ${goal.name}`);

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
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

// Dialoge: "Abbrechen"-Knöpfe
document.querySelectorAll("dialog [data-close]").forEach((b) =>
  b.addEventListener("click", () => b.closest("dialog").close())
);

// =====================================================
//  NAVIGATION + SWIPE
// =====================================================
const SCREENS = ["goals", "quick", "list", "stats"];
const TITLES = { goals: "Sparziele", quick: "Schnellerfassung", list: "Buchungen", stats: "Auswertung" };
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
const goalSaved = (id) => savings().filter((t) => t.goalId === id).reduce((s, t) => s + t.amount, 0);

function renderGoals() {
  const all = savings();
  const goalIds = new Set(goals.map((g) => g.id));
  const month = currentMonthKey();
  $("#sav-total").textContent = fmt(all.reduce((s, t) => s + t.amount, 0));
  $("#sav-month").textContent = fmt(all.filter((t) => t.date.startsWith(month)).reduce((s, t) => s + t.amount, 0));
  $("#sav-month-label").textContent = `Gespart ${monthLabel(month, { month: "long" })}`;
  $("#sav-free").textContent = fmt(all.filter((t) => !goalIds.has(t.goalId)).reduce((s, t) => s + t.amount, 0));

  const el = $("#goals");
  if (!goals.length) {
    el.innerHTML = `<p class="empty card">Noch keine Sparziele. Lege dein erstes Ziel an.</p>`;
    return;
  }

  const today = todayISO();
  el.innerHTML = [...goals]
    .sort((a, b) => (a.deadline || "9999").localeCompare(b.deadline || "9999"))
    .map((g) => {
      const saved = goalSaved(g.id);
      const pct = Math.min(100, (saved / g.target) * 100);
      const reached = saved >= g.target;
      const rest = Math.max(0, g.target - saved);

      let meta = "";
      if (reached) {
        meta = "Erreicht";
      } else if (g.deadline) {
        const [y1, m1] = today.split("-").map(Number);
        const [y2, m2] = g.deadline.split("-").map(Number);
        const monthsLeft = (y2 - y1) * 12 + (m2 - m1);
        const dateLabel = parseISO(g.deadline).toLocaleDateString("de-CH", { month: "short", year: "numeric" });
        meta = g.deadline < today
          ? `Zieldatum ${dateLabel} vorbei`
          : `${fmt(rest / Math.max(1, monthsLeft))} / Monat bis ${dateLabel}`;
      } else {
        meta = `Noch ${fmt(rest)}`;
      }

      return `
        <article class="goal ${reached ? "reached" : ""}">
          <div class="goal-top">
            <strong class="goal-name">${escapeHTML(g.name)}</strong>
            <button class="del" data-del-goal="${g.id}" aria-label="Ziel löschen">${icon("close")}</button>
          </div>
          <div class="goal-amounts">
            <span class="goal-saved">${fmt(saved)}</span>
            <span class="goal-target">von ${fmt(g.target)}</span>
          </div>
          <div class="goal-bar"><div style="width:${pct}%"></div></div>
          <div class="goal-meta">
            <span class="goal-pct">${Math.floor(pct)} %</span>
            <span>${meta}</span>
          </div>
          <button class="btn small" data-deposit="${g.id}">Einzahlen</button>
        </article>`;
    }).join("");
}

$("#goals").addEventListener("click", async (e) => {
  const dep = e.target.closest("[data-deposit]");
  if (dep) return openSavingModal(dep.dataset.deposit);

  const del = e.target.closest("[data-del-goal]");
  if (del) {
    const g = goals.find((x) => x.id === del.dataset.delGoal);
    if (!g || !confirm(`Sparziel «${g.name}» löschen? Das gesparte Geld bleibt auf dem Sparkonto.`)) return;
    goals = goals.filter((x) => x.id !== g.id);
    haptic.tap();
    renderAll();
    try { await dbDelete(GOALS, g.id); } catch (err) { alert("Löschen fehlgeschlagen: " + err.message); }
  }
});

$("#goal-add-btn").addEventListener("click", () => {
  $("#goal-form").reset();
  $("#goal-modal").showModal();
  haptic.tap();
});

$("#goal-form").addEventListener("submit", async () => {
  const g = {
    id: newId(),
    name: $("#goal-name").value.trim(),
    target: Math.round(Number($("#goal-target").value) * 100) / 100,
    deadline: $("#goal-deadline").value || "",
    created: todayISO(),
  };
  if (!g.name || !(g.target > 0)) return;
  goals.push(g);
  haptic.success();
  renderAll();
  try { await dbPutMany(GOALS, [g]); } catch (err) { alert("Speichern fehlgeschlagen: " + err.message); }
});

function goalOptions(selected = "") {
  return `<option value="">Kein bestimmtes Ziel</option>` +
    goals.map((g) => `<option value="${g.id}" ${g.id === selected ? "selected" : ""}>${escapeHTML(g.name)}</option>`).join("");
}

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

function openQuickModal(category, goalId = "") {
  quickCategory = category;
  const isSaving = category === SAVINGS.id;
  $("#quick-form").reset();
  $("#quick-title").textContent = isSaving ? "Aufs Sparkonto" : getCategory(category).name;
  $("#quick-sub").hidden = !isSaving;
  const sel = $("#quick-goal");
  sel.hidden = !isSaving || !goals.length;
  if (isSaving) sel.innerHTML = goalOptions(goalId);
  $("#quick-modal").showModal();
  $("#quick-amount").focus();
  haptic.tap();
}
const openSavingModal = (goalId = "") => openQuickModal(SAVINGS.id, goalId);

$("#tiles").addEventListener("click", (e) => {
  const tile = e.target.closest(".tile");
  if (tile) openQuickModal(tile.dataset.cat);
});

$("#quick-form").addEventListener("submit", () => {
  const amount = $("#quick-amount").value;
  if (!amount) return;
  const isSaving = quickCategory === SAVINGS.id;
  addTransaction({
    type: isSaving ? "saving" : "expense",
    amount,
    category: quickCategory,
    note: $("#quick-note").value,
    goalId: isSaving ? $("#quick-goal").value || null : null,
  });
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
  r.addEventListener("change", () => { renderCategorySelect(); haptic.tap(); })
);

$("#tx-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const type = formType();
  addTransaction({
    type,
    amount: $("#f-amount").value,
    category: type === "saving" ? SAVINGS.id : $("#f-category").value,
    goalId: type === "saving" ? $("#f-category").value || null : null,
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
    const date = parseISO(t.date).toLocaleDateString("de-CH");
    const goal = t.type === "saving" && goals.find((g) => g.id === t.goalId);
    const details = [date, goal ? escapeHTML(goal.name) : "", t.note ? escapeHTML(t.note) : ""].filter(Boolean).join(" · ");
    return `
      <li style="--c:${c.color}">
        <span class="chip">${icon(c.icon)}</span>
        <div class="info">
          <strong>${c.name}</strong>
          <small>${details}</small>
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
  if (saved) outs.push({ ...SAVINGS, name: "Sparkonto", value: saved });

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
}

// =====================================================
//  BACKUP (Export / Import)
// =====================================================
$("#export-btn").addEventListener("click", async () => {
  const data = JSON.stringify({ app: "FinanceBro", version: 2, exported: new Date().toISOString(), transactions, goals }, null, 2);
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
  try {
    const data = await load();
    transactions = data.list;
    goals = data.goalList;
  } catch (e) {
    alert("Datenbank konnte nicht geöffnet werden: " + e.message);
  }
  renderAll();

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

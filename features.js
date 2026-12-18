// features.js - loaded AFTER app.js.
// Adds: monthly view + category chart, optional budgets, bulk ledger actions, rename/merge categories,
// Excel/PDF export, safer logout, auto-sync, bottom navigation, dark mode.
// It extends app.js by wrapping/overriding a few global functions (renderBalance, renderHeads,
// showPage, logout, deleteMainHead, deleteSubHead), so app.js keeps working as before.

// ==================== SMALL UTILITIES ====================
function escHtml(v) {
    return String(v === undefined || v === null ? "" : v)
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function showToast(msg, ms) {
    const t = document.createElement("div");
    t.className = "toast";
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add("show"), 10);
    setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 300); }, ms || 3000);
}

function allEntriesP() {
    return new Promise(resolve => getAllEntries(resolve));
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "03-04-2026" or "2026-04-03" -> "2026-04"  (no timezone problems: plain string parsing)
function monthKeyOf(dateStr) {
    if (!dateStr) return null;
    const p = String(dateStr).split("-");
    if (p.length !== 3) return null;
    const y = p[0].length === 4 ? p[0] : p[2];
    const m = parseInt(p[1], 10);
    if (!/^\d{4}$/.test(y) || !(m >= 1 && m <= 12)) return null;
    return `${y}-${String(m).padStart(2, "0")}`;
}

function monthLabel(key) {
    const [y, m] = key.split("-");
    return `${MONTH_NAMES[parseInt(m, 10) - 1]} ${y}`;
}

const fmtMoney = n => formatAmountPlain(Math.abs(n));

// ==================== BUDGETS (optional) ====================
// One amount per category per month, saved in the cloud table `budgets` (user_id, main_category, year, month, amount)
// and cached on this phone. A month/category WITHOUT an amount has NO limit - nothing is carried forward.
//   local format: { "2026-07": { "Food": 25000, "Fuel": 8000 }, "2026-08": { ... } }
function budgetsKey() { return `budgets_${getCurrentUserId()}`; }
function budgetPendingKey() { return `budgets_pending_${getCurrentUserId()}`; }

function currentMonthKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function monthRange(fromKey, toKey) {
    const out = [];
    let [y, m] = fromKey.split("-").map(Number);
    const [ty, tm] = toKey.split("-").map(Number);
    while ((y < ty || (y === ty && m <= tm)) && out.length < 240) {
        out.push(`${y}-${String(m).padStart(2, "0")}`);
        m++; if (m > 12) { m = 1; y++; }
    }
    return out;
}

function prevMonthKey(key) {
    let [y, m] = key.split("-").map(Number);
    m--; if (m < 1) { m = 12; y--; }
    return `${y}-${String(m).padStart(2, "0")}`;
}

// Budgets saved by the older version ("from this month onward" + exceptions) -> one amount per month
function migrateOldBudgets(raw) {
    const out = {};
    const now = currentMonthKey();
    const startOfTime = `${new Date().getFullYear() - 2}-01`;
    Object.entries(raw.defaults || {}).forEach(([main, val]) => {
        const versions = (Array.isArray(val) ? val : [{ from: "0000-00", amount: Number(val) }])
            .slice().sort((x, y) => x.from.localeCompare(y.from));
        versions.forEach((v, i) => {
            if (!(v.amount > 0)) return;
            const from = v.from === "0000-00" ? startOfTime : v.from;
            const to = i + 1 < versions.length ? prevMonthKey(versions[i + 1].from) : now;
            monthRange(from, to).forEach(k => { (out[k] = out[k] || {})[main] = Number(v.amount); });
        });
    });
    Object.entries(raw.overrides || {}).forEach(([mk, obj]) => {
        Object.entries(obj || {}).forEach(([main, amt]) => { if (amt > 0) (out[mk] = out[mk] || {})[main] = Number(amt); });
    });
    return out;
}

function loadBudgets() {
    let months = {};
    try {
        const raw = JSON.parse(localStorage.getItem(budgetsKey()));
        if (raw && raw.months) {
            months = raw.months;
        } else if (raw && (raw.defaults || raw.overrides)) {
            months = migrateOldBudgets(raw);
            localStorage.setItem(budgetsKey(), JSON.stringify({ v: 2, months }));
            localStorage.setItem(budgetPendingKey(), "1");          // upload the converted budgets
        }
    } catch (e) { /* ignore */ }
    return months;
}

function saveBudgets(months, quiet) {
    localStorage.setItem(budgetsKey(), JSON.stringify({ v: 2, months }));
    localStorage.setItem(budgetPendingKey(), "1");                 // not in the cloud yet
    if (!quiet) setTimeout(pushBudgets, 300);
}

function getBudgetFor(main, monthKey) {
    if (!monthKey) return null;
    const v = Number((loadBudgets()[monthKey] || {})[main]);
    return v > 0 ? v : null;
}

function hasAnyBudget() {
    return Object.values(loadBudgets()).some(o => Object.values(o).some(v => v > 0));
}

function renameBudgetKey(oldName, newName) {
    const b = loadBudgets();
    let changed = false;
    Object.keys(b).forEach(mk => {
        if (b[mk][oldName] !== undefined) {
            if (b[mk][newName] === undefined) b[mk][newName] = b[mk][oldName];
            delete b[mk][oldName];
            changed = true;
        }
    });
    if (changed) saveBudgets(b);
}

// ----- cloud sync (GET/POST /api/budgets) -----
function budgetsToRows(b) {
    const rows = [];
    Object.keys(b).forEach(mk => {
        const [y, m] = mk.split("-").map(Number);
        Object.entries(b[mk]).forEach(([main, amt]) => {
            if (amt > 0) rows.push({ main_category: main, year: y, month: m, amount: Number(amt) });
        });
    });
    return rows;
}

async function pushBudgets() {
    if (typeof authToken === "undefined" || !authToken || !navigator.onLine) return false;
    if (!localStorage.getItem(budgetPendingKey())) return true;
    try {
        const res = await authFetch("/api/budgets", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ budgets: budgetsToRows(loadBudgets()) })
        });
        const r = await res.json();
        if (r.success) { localStorage.removeItem(budgetPendingKey()); return true; }
        console.error("Budget upload failed:", r.message);
    } catch (e) {
        if (e.message !== "SESSION_EXPIRED") console.error("Budget upload error:", e);
    }
    return false;
}

async function pullBudgets() {
    if (typeof authToken === "undefined" || !authToken || !navigator.onLine) return;
    loadBudgets();                                                  // runs the old-format conversion if needed
    if (localStorage.getItem(budgetPendingKey())) { await pushBudgets(); return; }   // phone has newer changes
    try {
        const res = await authFetch("/api/budgets");
        const r = await res.json();
        if (!r.success) return;
        const months = {};
        (r.budgets || []).forEach(x => {
            const k = `${x.year}-${String(x.month).padStart(2, "0")}`;
            (months[k] = months[k] || {})[x.main_category] = parseFloat(x.amount);
        });
        localStorage.setItem(budgetsKey(), JSON.stringify({ v: 2, months }));
        renderBudgetSettings();
        calcTotal();
    } catch (e) {
        if (e.message !== "SESSION_EXPIRED") console.error("Budget download error:", e);
    }
}

// ----- Settings screen: From (month, year) to To (month, year) -----
function initBudgetMonthSelects() {
    const ids = ["budgetFromMonth", "budgetFromYear", "budgetToMonth", "budgetToYear"];
    const els = ids.map(id => document.getElementById(id));
    if (els.some(e => !e) || els[0].options.length) return;
    const now = new Date(), cy = now.getFullYear();
    const monthOpts = MONTH_NAMES.map((n, i) => `<option value="${String(i + 1).padStart(2, "0")}">${n}</option>`).join("");
    let yearOpts = "";
    for (let y = cy - 4; y <= cy + 3; y++) yearOpts += `<option value="${y}">${y}</option>`;
    [els[0], els[2]].forEach(e => { e.innerHTML = monthOpts; e.value = String(now.getMonth() + 1).padStart(2, "0"); });
    [els[1], els[3]].forEach(e => { e.innerHTML = yearOpts; e.value = String(cy); });
}

function budgetFromKey() { return `${document.getElementById("budgetFromYear").value}-${document.getElementById("budgetFromMonth").value}`; }
function budgetToKey() { return `${document.getElementById("budgetToYear").value}-${document.getElementById("budgetToMonth").value}`; }

window.onBudgetFromChange = function () {
    // keep "To" from being earlier than "From"
    if (budgetToKey() < budgetFromKey()) {
        document.getElementById("budgetToYear").value = document.getElementById("budgetFromYear").value;
        document.getElementById("budgetToMonth").value = document.getElementById("budgetFromMonth").value;
    }
    renderBudgetSettings();
};

window.renderBudgetSettings = function () {
    const box = document.getElementById("budgetSettings");
    if (!box) return;
    initBudgetMonthSelects();
    if (!document.getElementById("budgetFromMonth")) return;
    
    let from = budgetFromKey(), to = budgetToKey();
    if (to < from) to = from;
    const months = monthRange(from, to);
    const b = loadBudgets();
    const mains = Object.keys(heads || {});
    
    const info = document.getElementById("budgetRangeInfo");
    if (info) info.textContent = months.length === 1
        ? `Setting 1 month: ${monthLabel(from)}`
        : `Setting ${months.length} months: ${monthLabel(from)} to ${monthLabel(to)}`;
    
    if (mains.length === 0) {
        box.innerHTML = '<p style="color:#888;">Add main categories first, then set optional limits here.</p>';
        return;
    }
    
    box.innerHTML = mains.map(main => {
        const vals = months.map(k => Number((b[k] || {})[main]) || 0);
        const same = vals.every(v => v === vals[0]);
        const value = same && vals[0] > 0 ? vals[0] : "";
        const ph = same ? "No limit" : "Mixed (unchanged)";
        return `
            <div class="budget-row">
                <label>${escHtml(main)}</label>
                <input type="number" min="0" step="1" inputmode="decimal" data-main="${escHtml(main)}"
                       data-mixed="${same ? 0 : 1}" value="${value}" placeholder="${escHtml(ph)}">
            </div>`;
    }).join("");
};

window.saveBudgetSettings = function () {
    let from = budgetFromKey(), to = budgetToKey();
    if (to < from) to = from;
    const months = monthRange(from, to);
    const b = loadBudgets();
    
    document.querySelectorAll("#budgetSettings input[data-main]").forEach(inp => {
        const main = inp.getAttribute("data-main");
        const val = parseFloat(inp.value) > 0 ? parseFloat(inp.value) : 0;
        if (inp.getAttribute("data-mixed") === "1" && inp.value === "") return;   // different amounts per month: leave as is
        
        months.forEach(k => {
            b[k] = b[k] || {};
            if (val > 0) b[k][main] = val; else delete b[k][main];      // empty = no limit for that month
            if (Object.keys(b[k]).length === 0) delete b[k];
        });
    });
    
    saveBudgets(b);
    showToast(months.length === 1 ? `✅ Budget saved for ${monthLabel(from)}` : `✅ Budget saved for ${months.length} months`);
    renderBudgetSettings();
    calcTotal();
};

// ==================== BALANCE PAGE: MONTH FILTER, MONTHLY SUMMARY, CHART ====================
window.balanceYear = "";        // "" = all years
window.balanceMonthNum = "";    // "" = all months, else "01".."12"
window.balanceMonth = "";       // "YYYY-MM" only when BOTH year and month are chosen (used for budgets)
const _origRenderBalance = window.renderBalance;

window.renderBalance = function (entries) { renderBalancePage(entries); };

// called by the Year / Month dropdowns
window.setBalanceFilter = function () {
    window.balanceYear = (document.getElementById("balanceYear") || {}).value || "";
    window.balanceMonthNum = (document.getElementById("balanceMonthSel") || {}).value || "";
    calcTotal();
};

// called when a row of the Monthly Summary table is tapped ("YYYY-MM")
window.setBalanceMonth = function (value) {
    const p = (value || "").split("-");
    window.balanceYear = p[0] || "";
    window.balanceMonthNum = p[1] || "";
    calcTotal();
};

function renderBalancePage(entries) {
    try {
        const months = [...new Set(entries.map(e => monthKeyOf(e.date)).filter(Boolean))].sort().reverse();
        const years = [...new Set(months.map(k => k.split("-")[0]))];
        if (window.balanceYear && !years.includes(window.balanceYear)) { window.balanceYear = ""; }
        
        const ySel = document.getElementById("balanceYear"), mSel = document.getElementById("balanceMonthSel");
        if (ySel) {
            ySel.innerHTML = '<option value="">All years</option>' + years.map(y => `<option value="${y}">${y}</option>`).join("");
            ySel.value = window.balanceYear;
        }
        if (mSel) {
            mSel.innerHTML = '<option value="">All months</option>' +
                MONTH_NAMES.map((n, i) => `<option value="${String(i + 1).padStart(2, "0")}">${n}</option>`).join("");
            mSel.value = window.balanceMonthNum;
        }
        window.balanceMonth = window.balanceYear && window.balanceMonthNum ? `${window.balanceYear}-${window.balanceMonthNum}` : "";
        
        const f = entries.filter(e => {
            if (!window.balanceYear && !window.balanceMonthNum) return true;
            const k = monthKeyOf(e.date);
            if (!k) return false;
            const [ky, km] = k.split("-");
            return (!window.balanceYear || ky === window.balanceYear) && (!window.balanceMonthNum || km === window.balanceMonthNum);
        });
        
        const income = f.filter(e => e.amount > 0).reduce((a, e) => a + e.amount, 0);
        const expense = Math.abs(f.filter(e => e.amount < 0).reduce((a, e) => a + e.amount, 0));
        const net = income - expense;
        const setText = (id, t) => { const el = document.getElementById(id); if (el) el.innerText = t; };
        setText("totalIncome", `PKR ${formatAmountPlain(income)}`);
        setText("totalExpense", `PKR ${formatAmountPlain(expense)}`);
        setText("netBalance", `${net < 0 ? "-" : ""}PKR ${formatAmountPlain(Math.abs(net))}`);
        const netEl = document.getElementById("netBalance");
        if (netEl) netEl.style.color = net >= 0 ? "#2e7d32" : "#c62828";
        
        if (typeof _origRenderBalance === "function") _origRenderBalance(f);
        renderMonthlySummary(entries, months);
        renderCategoryChart(f);
    } catch (error) {
        console.error("❌ Error in renderBalancePage:", error);
    }
}

function renderMonthlySummary(entries, months) {
    const box = document.getElementById("monthlySummary");
    if (!box) return;
    if (months.length === 0) { box.innerHTML = '<p style="color:#888;">No dated transactions yet.</p>'; return; }
    
    const agg = {};
    entries.forEach(e => {
        const k = monthKeyOf(e.date);
        if (!k) return;
        agg[k] = agg[k] || { inc: 0, exp: 0 };
        if (e.amount > 0) agg[k].inc += e.amount; else agg[k].exp += -e.amount;
    });
    
    box.innerHTML = `
        <div class="monthly-scroll">
        <table class="monthly-table">
            <thead><tr><th>Month</th><th>Income</th><th>Expense</th><th>Net</th></tr></thead>
            <tbody>
            ${months.map(k => {
                const a = agg[k], net = a.inc - a.exp;
                return `<tr class="${k === window.balanceMonth ? "sel" : ""}" onclick="setBalanceMonth('${k}')">
                    <td>${monthLabel(k)}</td>
                    <td class="amount-positive">${fmtMoney(a.inc)}</td>
                    <td class="amount-negative">${fmtMoney(a.exp)}</td>
                    <td class="${net >= 0 ? "amount-positive" : "amount-negative"}">${net < 0 ? "-" : ""}${fmtMoney(net)}</td>
                </tr>`;
            }).join("")}
            </tbody>
        </table>
        </div>
        <small style="color:#888;">Tap a month to filter this page.</small>`;
}

function renderCategoryChart(f) {
    const box = document.getElementById("categoryChart");
    const alertBox = document.getElementById("budgetAlert");
    if (!box) return;
    
    const map = {};
    f.forEach(e => {
        const m = e.main || "(none)";
        map[m] = map[m] || { inc: 0, exp: 0 };
        if (e.amount > 0) map[m].inc += e.amount; else map[m].exp += -e.amount;
    });
    
    const rows = Object.entries(map).filter(([, v]) => v.inc > 0 || v.exp > 0).sort((a, b) => b[1].exp - a[1].exp);
    if (rows.length === 0) {
        box.innerHTML = '<p style="color:#888;">Nothing to show for this period.</p>';
        if (alertBox) alertBox.innerHTML = "";
        return;
    }
    
    const month = window.balanceMonth;
    const maxExp = Math.max(1, ...rows.map(r => r[1].exp));
    const over = [], near = [];
    let anyBudget = false;
    
    box.innerHTML = rows.map(([name, v]) => {
        const budget = month ? getBudgetFor(name, month) : null;
        let width = (v.exp / maxExp) * 100, cls = "bar-normal", budgetLine = "";
        
        if (budget) {
            anyBudget = true;
            const pct = (v.exp / budget) * 100;
            width = Math.min(100, pct);
            cls = pct >= 100 ? "bar-over" : pct >= 80 ? "bar-warn" : "bar-ok";
            if (pct >= 100) over.push(`${name} (${pct.toFixed(0)}%)`); else if (pct >= 80) near.push(`${name} (${pct.toFixed(0)}%)`);
            budgetLine = `<span class="budget-note ${cls}-text">Budget PKR ${fmtMoney(budget)} · ${pct.toFixed(0)}% used · ${pct >= 100 ? "over by PKR " + fmtMoney(v.exp - budget) : "left PKR " + fmtMoney(budget - v.exp)}</span>`;
        }
        
        return `
            <div class="cat-row">
                <div class="cat-head"><span class="cat-name">${escHtml(name)}</span>
                    <span class="amount-negative">${v.exp > 0 ? "-PKR " + fmtMoney(v.exp) : "PKR 0.00"}</span></div>
                <div class="bar"><div class="fill ${cls}" style="width:${width}%"></div></div>
                <div class="cat-sub">${v.inc > 0 ? `<span class="amount-positive">Income: +PKR ${fmtMoney(v.inc)}</span>` : ""}${budgetLine}</div>
            </div>`;
    }).join("");
    
    if (alertBox) {
        let html = "";
        if (over.length) html += `<div class="budget-alert over">🚨 Over budget: ${escHtml(over.join(", "))}</div>`;
        if (near.length) html += `<div class="budget-alert near">⚠️ Close to limit: ${escHtml(near.join(", "))}</div>`;
        if (!month && hasAnyBudget()) {
            html += '<div class="budget-alert info">💡 Choose a year AND a month above to see budget progress.</div>';
        }
        alertBox.innerHTML = html;
    }
}

// ==================== LEDGER: BULK SELECT / DELETE / CHANGE CATEGORY ====================
function selectedLedgerIds() {
    return [...document.querySelectorAll(".bulk-chk:checked")].map(c => c.getAttribute("data-id"));
}

window.updateBulkCount = function () {
    const el = document.getElementById("bulkCount");
    if (el) el.textContent = `${selectedLedgerIds().length} selected`;
};

document.addEventListener("change", e => {
    if (e.target && e.target.classList && e.target.classList.contains("bulk-chk")) updateBulkCount();
});

window.toggleBulkMode = function () {
    const page = document.getElementById("ledger");
    const bar = document.getElementById("bulkBar");
    if (!page) return;
    const on = page.classList.toggle("select-mode");
    if (bar) bar.style.display = on ? "flex" : "none";
    if (!on) document.querySelectorAll(".bulk-chk").forEach(c => { c.checked = false; });
    updateBulkCount();
};

window.bulkSelectAll = function () {
    const all = [...document.querySelectorAll(".bulk-chk")];
    const everyChecked = all.length > 0 && all.every(c => c.checked);
    all.forEach(c => { c.checked = !everyChecked; });
    updateBulkCount();
};

window.bulkDelete = async function () {
    const ids = selectedLedgerIds();
    if (ids.length === 0) { showToast("Select at least one entry"); return; }
    if (!confirm(`Delete ${ids.length} selected entries?`)) return;
    
    const set = new Set(ids);
    const entries = (await allEntriesP()).filter(x => set.has(x.id));
    const snapshots = entries.map(e => JSON.parse(JSON.stringify(e)));
    for (const e of entries) await removeEntryForSync(e);
    
    refreshAfterEntryChange();
    showUndo(`🗑️ ${entries.length} entries deleted`, () => restoreEntries(snapshots));
};

window.bulkChangeCategory = function () {
    const ids = selectedLedgerIds();
    if (ids.length === 0) { showToast("Select at least one entry"); return; }
    window.__bulkIds = ids;
    
    const mains = Object.keys(heads || {});
    const modal = document.createElement("div");
    modal.id = "bulkCatModal";
    modal.className = "app-modal";
    modal.innerHTML = `
        <div class="app-modal-box">
            <h3>📂 Change category</h3>
            <p style="color:#666;font-size:0.9em;margin-bottom:10px;">${ids.length} selected entries will move to:</p>
            <select id="bulkMain" onchange="fillBulkSubs()" style="width:100%;padding:10px;margin-bottom:8px;">
                ${mains.map(m => `<option value="${escHtml(m)}">${escHtml(m)}</option>`).join("")}
            </select>
            <select id="bulkSub" style="width:100%;padding:10px;margin-bottom:12px;"></select>
            <div style="display:flex;gap:10px;">
                <button class="primary-btn" style="flex:1;padding:10px;" onclick="applyBulkCategory()">Apply</button>
                <button class="secondary-btn" style="flex:1;padding:10px;" onclick="closeBulkCat()">Cancel</button>
            </div>
        </div>`;
    document.body.appendChild(modal);
    fillBulkSubs();
    ["bulkMain", "bulkSub"].forEach(id => enhanceSelect(document.getElementById(id)));
};

window.fillBulkSubs = function () {
    const main = (document.getElementById("bulkMain") || {}).value;
    const subSel = document.getElementById("bulkSub");
    if (!subSel) return;
    subSel.innerHTML = (heads[main] || []).map(s => `<option value="${escHtml(s)}">${escHtml(s)}</option>`).join("");
};

window.closeBulkCat = function () {
    const m = document.getElementById("bulkCatModal");
    if (m) m.remove();
};

window.applyBulkCategory = async function () {
    const main = document.getElementById("bulkMain").value;
    const sub = document.getElementById("bulkSub").value;
    if (!main || !sub) { alert("Please choose both a main and a sub category (add a sub category in Settings if empty)."); return; }
    
    const set = new Set(window.__bulkIds || []);
    const entries = await allEntriesP();
    for (const e of entries.filter(x => set.has(x.id))) {
        e.main = main; e.sub = sub;
        e.synced = false;
        e.syncRemarks = e.syncRemarks === "new" ? "new" : "edited";
        await saveEntry(e);
    }
    closeBulkCat();
    loadSaved(); calcTotal(); loadLedger();
    showToast(`✅ ${set.size} entries moved to ${main} › ${sub}`);
};

// ==================== CATEGORY SETTINGS: RENAME / MERGE / SAFE DELETE ====================
async function touchEntry(e) {
    if (e.syncRemarks === "deleted") { await saveEntry(e); return; }   // pending delete: keep as is
    e.synced = false;
    e.syncRemarks = e.syncRemarks === "new" ? "new" : "edited";
    await saveEntry(e);
}

window.renameMainHead = async function (old) {
    const input = prompt(`Rename main category "${old}" to:`, old);
    const nw = (input || "").trim();
    if (!nw || nw === old) return;
    
    if (heads[nw] && !confirm(`"${nw}" already exists.\nMerge "${old}" into "${nw}"? All entries and sub categories will move there.`)) return;
    
    const entries = await allEntriesP();
    let n = 0;
    for (const e of entries.filter(x => x.main === old)) {
        e.main = nw;
        await touchEntry(e);
        if (e.syncRemarks !== "deleted") n++;
    }
    
    heads[nw] = heads[nw] || [];
    (heads[old] || []).forEach(s => { if (!heads[nw].includes(s)) heads[nw].push(s); });
    delete heads[old];
    renameBudgetKey(old, nw);
    
    saveHeads();
    loadSaved(); calcTotal(); loadLedger();
    showToast(`✅ Renamed to "${nw}" (${n} entries updated)`);
};

window.renameSubHead = async function (main, old) {
    const input = prompt(`Rename sub category "${old}" (in ${main}) to:`, old);
    const nw = (input || "").trim();
    if (!nw || nw === old) return;
    
    const exists = (heads[main] || []).includes(nw);
    if (exists && !confirm(`"${nw}" already exists in ${main}.\nMerge "${old}" into it?`)) return;
    
    const entries = await allEntriesP();
    let n = 0;
    for (const e of entries.filter(x => x.main === main && x.sub === old)) {
        e.sub = nw;
        await touchEntry(e);
        if (e.syncRemarks !== "deleted") n++;
    }
    
    heads[main] = (heads[main] || []).filter(s => s !== old);
    if (!exists) heads[main].push(nw);
    
    saveHeads();
    loadSaved(); calcTotal(); loadLedger();
    showToast(`✅ Renamed to "${nw}" (${n} entries updated)`);
};

// Deleting a category that still has entries would silently bring it back, so we block it.
const _deleteMainHead = window.deleteMainHead;
window.deleteMainHead = async function (m) {
    const entries = await allEntriesP();
    const n = entries.filter(e => e.main === m && e.syncRemarks !== "deleted").length;
    if (n > 0) {
        alert(`"${m}" is used by ${n} entries.\n\nUse ✏️ Rename to merge it into another category (type that category's name), or delete those entries first.`);
        return;
    }
    _deleteMainHead(m);
};

const _deleteSubHead = window.deleteSubHead;
window.deleteSubHead = async function (m, s) {
    const entries = await allEntriesP();
    const n = entries.filter(e => e.main === m && e.sub === s && e.syncRemarks !== "deleted").length;
    if (n > 0) {
        alert(`"${s}" is used by ${n} entries.\n\nUse ✏️ Rename to merge it into another sub category, or delete those entries first.`);
        return;
    }
    _deleteSubHead(m, s);
};

// Re-implemented so each category gets a ✏️ rename button (same behaviour otherwise)
window.renderHeads = function () {
    try {
        const mainForSub = document.getElementById("mainForSub");
        const entryMain = document.getElementById("entryMain");
        const headList = document.getElementById("headList");
        
        if (mainForSub) mainForSub.innerHTML = '<option value="">-- Select Main --</option>';
        if (entryMain) entryMain.innerHTML = '<option value="">-- Select Main --</option>';
        if (headList) headList.innerHTML = "";
        
        for (const main in heads) {
            [mainForSub, entryMain].forEach(sel => {
                if (!sel) return;
                const o = document.createElement("option");
                o.value = main; o.textContent = main;
                sel.appendChild(o);
            });
            
            if (headList) {
                const mArg = escHtml(JSON.stringify(main));
                const li = document.createElement("li");
                li.innerHTML = `
                    <div class="category-item">
                        <span class="main-category"><strong>${escHtml(main)}</strong></span>
                        <button onclick="renameMainHead(${mArg})" class="small-btn">✏️ Rename</button>
                        <button onclick="deleteMainHead(${mArg})" class="small-btn danger-btn">🗑️ Delete</button>
                        <ul class="subcategory-list">
                            ${(heads[main] || []).map(sub => {
                                const sArg = escHtml(JSON.stringify(sub));
                                return `
                                <li>
                                    <span>${escHtml(sub)}</span>
                                    <span class="sub-actions">
                                        <button onclick="renameSubHead(${mArg},${sArg})" class="small-btn">✏️</button>
                                        <button onclick="deleteSubHead(${mArg},${sArg})" class="small-btn">❌</button>
                                    </span>
                                </li>`;
                            }).join("")}
                        </ul>
                    </div>`;
                headList.appendChild(li);
            }
        }
    } catch (error) {
        console.error("❌ Error in renderHeads:", error);
    }
};

// ==================== EXPORT LEDGER: EXCEL + PDF ====================
window.exportLedgerExcel = function () {
    const rows = window.lastLedgerRows || [];
    if (rows.length === 0) { showToast("No transactions to export"); return; }
    
    const body = rows.map(e => `<tr>
        <td>${escHtml(exportDate(e.date))}</td><td>${escHtml(e.main)}</td><td>${escHtml(e.sub)}</td>
        <td>${escHtml(e.desc)}</td><td>${e.amount}</td><td>${e.runBal}</td></tr>`).join("");
    
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
        <head><meta charset="UTF-8"></head><body><table border="1">
        <tr><th>Date</th><th>Main Category</th><th>Sub Category</th><th>Description</th><th>Amount</th><th>Running Balance</th></tr>
        ${body}</table></body></html>`;
    
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\uFEFF" + html], { type: "application/vnd.ms-excel" }));
    a.download = `ledger_${new Date().toISOString().split("T")[0]}.xls`;
    document.body.appendChild(a); a.click(); a.remove();
    showToast("📊 Excel file created (open it with Excel / WPS)");
};

window.printLedger = function () {
    document.body.classList.add("printing-ledger");
    setTimeout(() => {
        window.print();
        setTimeout(() => document.body.classList.remove("printing-ledger"), 500);
    }, 100);
};

// ==================== SAFER LOGOUT ====================
const _logout = window.logout;
window.logout = async function () {
    try {
        const pending = await getEntriesNeedingSync();
        const budgetsPending = !!localStorage.getItem(budgetPendingKey());
        if (budgetsPending) await pushBudgets();                       // try to upload budgets first
        const budgetsStillPending = !!localStorage.getItem(budgetPendingKey());
        if (typeof uploadPendingProofs === "function") await uploadPendingProofs();   // try to upload payment proofs first
        const proofsWaiting = typeof pendingProofIds !== "undefined" ? pendingProofIds.size : 0;
        if (pending.length > 0 || budgetsStillPending || proofsWaiting > 0) {
            const go = confirm(
                `⚠️ ${pending.length} entries${budgetsStillPending ? " and your budget changes" : ""}${proofsWaiting > 0 ? ` and ${proofsWaiting} payment proof(s)` : ""} are NOT synced to the cloud yet.\n\n` +
                `Logout DELETES the data stored on this phone, so these entries would be lost.\n\n` +
                `Press Cancel, then tap "Sync TO Cloud" first.\nPress OK only if you really want to logout anyway.`
            );
            if (!go) return;
        }
    } catch (e) { console.error(e); }
    _logout();
};

// ==================== AUTO-SYNC WHEN BACK ONLINE ====================
let autoSyncRunning = false;

async function autoSync() {
    if (autoSyncRunning || !navigator.onLine) return;
    if (typeof authToken === "undefined" || !authToken) return;
    if (typeof sessionExpiredShown !== "undefined" && sessionExpiredShown) return;
    
    try {
        if (localStorage.getItem(budgetPendingKey())) pushBudgets();
        const pending = await getEntriesNeedingSync();
        if (pending.length === 0) return;
        
        autoSyncRunning = true;
        const realAlert = window.alert;
        window.alert = msg => showToast(String(msg).split("\n")[0], 4000);   // no pop-ups for automatic sync
        try {
            await syncWithCloud();
        } finally {
            window.alert = realAlert;
            autoSyncRunning = false;
        }
    } catch (e) {
        autoSyncRunning = false;
        console.error("Auto-sync error:", e);
    }
}

window.addEventListener("online", () => setTimeout(() => { autoSync(); pullBudgets(); }, 2000));
window.addEventListener("load", () => setTimeout(pullBudgets, 3000));

// after a fresh login the app downloads the entries; download the budgets as well
if (typeof window.loadDataFromCloudOnLogin === "function") {
    const _loadCloud = window.loadDataFromCloudOnLogin;
    window.loadDataFromCloudOnLogin = async function (...args) {
        const result = await _loadCloud.apply(this, args);
        try { await pullBudgets(); } catch (e) { console.error(e); }
        return result;
    };
}
window.addEventListener("load", () => setTimeout(autoSync, 8000));

// ==================== BOTTOM NAV, MORE MENU, DARK MODE ====================
window.setActiveNav = function (id) {
    document.querySelectorAll("#mainNav button[data-nav]").forEach(b => {
        const key = b.dataset.nav;
        b.classList.toggle("active", key === id || (key === "more" && (id === "search" || id === "settings")));
    });
    closeMoreMenu();
};

window.toggleMoreMenu = function () {
    const m = document.getElementById("moreMenu");
    if (m) m.style.display = m.style.display === "block" ? "none" : "block";
};

window.closeMoreMenu = function () {
    const m = document.getElementById("moreMenu");
    if (m) m.style.display = "none";
};

function applyTheme(dark) {
    document.body.classList.toggle("dark", dark);
    const label = document.getElementById("themeLabel");
    if (label) label.textContent = dark ? "☀️ Light mode" : "🌙 Dark mode";
}

window.toggleDarkMode = function () {
    const dark = !document.body.classList.contains("dark");
    localStorage.setItem("theme", dark ? "dark" : "light");
    applyTheme(dark);
    closeMoreMenu();
};

document.addEventListener("click", e => {
    const menu = document.getElementById("moreMenu");
    if (!menu || menu.style.display !== "block") return;
    if (!menu.contains(e.target) && !e.target.closest('[data-nav="more"]')) closeMoreMenu();
});

const _showPage = window.showPage;
window.showPage = function (id) {
    _showPage(id);
    setActiveNav(id);
    if (id === "settings") setTimeout(renderBudgetSettings, 50);
    window.scrollTo(0, 0);
};

applyTheme(localStorage.getItem("theme") === "dark");

// ==================== TRANSFER BETWEEN CATEGORIES (creates two normal entries) ====================
// Example: loan of 2,000 from Account > Alfa DGK to Loan > Umer  ->  -2,000 in Account and +2,000 in Loan.
// The two entries are independent (no link/ID between them), so no database change is needed.
function trLastKey() { return `transfer_last_${getCurrentUserId()}`; }

function trOptions(list, selected, placeholder) {
    return `<option value="">${placeholder}</option>` +
        list.map(v => `<option value="${escHtml(v)}"${v === selected ? " selected" : ""}>${escHtml(v)}</option>`).join("");
}

window.trFillSubs = function (side, selectedSub) {
    const main = (document.getElementById(`tr${side}Main`) || {}).value;
    const subSel = document.getElementById(`tr${side}Sub`);
    if (!subSel) return;
    subSel.innerHTML = trOptions(heads[main] || [], selectedSub, "-- Sub category --");
};

window.showTransferDialog = function () {
    if (document.getElementById("transferModal")) return;
    const mains = Object.keys(heads || {});
    if (mains.length === 0) { alert("Add categories first (Settings)."); return; }
    
    let last = {};
    try { last = JSON.parse(localStorage.getItem(trLastKey())) || {}; } catch (e) { /* ignore */ }
    // first time: guess Account -> Loan from the category names
    const guess = re => mains.find(m => re.test(m)) || "";
    const fm = last.fm && heads[last.fm] ? last.fm : guess(/account|bank|cash/i);
    const tm = last.tm && heads[last.tm] ? last.tm : guess(/loan/i);
    
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    
    const modal = document.createElement("div");
    modal.id = "transferModal";
    modal.className = "app-modal";
    modal.innerHTML = `
        <div class="app-modal-box transfer-box">
            <h3>🔁 Transfer / Loan</h3>
            <p class="tr-hint">This adds <strong>two entries</strong> to the temporary list: minus in FROM, plus in TO. Press <strong>Save All</strong> afterwards.</p>
            
            <div class="tr-block tr-from">
                <label>FROM &nbsp;(money goes out, −)</label>
                <select id="trFromMain" onchange="trFillSubs('From')">${trOptions(mains, fm, "-- Main category --")}</select>
                <select id="trFromSub"></select>
            </div>
            
            <button type="button" class="tr-swap" onclick="swapTransfer()">⇅ Swap (for repayment)</button>
            
            <div class="tr-block tr-to">
                <label>TO &nbsp;(money comes in, +)</label>
                <select id="trToMain" onchange="trFillSubs('To')">${trOptions(mains, tm, "-- Main category --")}</select>
                <select id="trToSub"></select>
            </div>
            
            <label class="tr-label">Amount</label>
            <input type="number" id="trAmount" placeholder="e.g. 2000" step="0.01" min="0" inputmode="decimal">
            <label class="tr-label">Date</label>
            <input type="date" id="trDate" value="${todayStr}">
            <label class="tr-label">Extra words (optional)</label>
            <input type="text" id="trDesc" placeholder="Added after the automatic text, e.g. petrol advance">
            
            <div class="tr-buttons">
                <button class="primary-btn" onclick="saveTransfer()">➕ Add both to list</button>
                <button class="secondary-btn" onclick="closeTransfer()">Cancel</button>
            </div>
        </div>`;
    document.body.appendChild(modal);
    trFillSubs("From", last.fs);
    trFillSubs("To", last.ts);
    ["trFromMain", "trFromSub", "trToMain", "trToSub"].forEach(id => enhanceSelect(document.getElementById(id)));
};

window.closeTransfer = function () {
    const m = document.getElementById("transferModal");
    if (m) m.remove();
};

window.swapTransfer = function () {
    const v = id => document.getElementById(id).value;
    const fm = v("trFromMain"), fs = v("trFromSub"), tm = v("trToMain"), ts = v("trToSub");
    document.getElementById("trFromMain").value = tm;
    document.getElementById("trToMain").value = fm;
    trFillSubs("From", ts);
    trFillSubs("To", fs);
};

window.saveTransfer = async function () {
    const v = id => document.getElementById(id).value;
    const fm = v("trFromMain"), fs = v("trFromSub"), tm = v("trToMain"), ts = v("trToSub");
    const amount = Math.abs(parseFloat(v("trAmount")));
    const dateRaw = v("trDate");
    const typed = v("trDesc").trim();
    
    if (!fm || !fs || !tm || !ts) { alert("Please choose main and sub category for both FROM and TO."); return; }
    if (fm === tm && fs === ts) { alert("FROM and TO cannot be the same category."); return; }
    if (!(amount > 0)) { alert("Please enter an amount greater than 0."); return; }
    if (!dateRaw) { alert("Please choose a date."); return; }
    
    const [y, m, d] = dateRaw.split("-");
    const date = `${d}-${m}-${y}`;                         // DD-MM-YYYY, built from the text (no timezone shift)
    
    // Same as "Add to Temporary List": nothing is saved until you press Save All
    // automatic text always stays; your extra words (if any) are added after it
    const extra = typed ? " " + typed : "";
    tempEntries.push({
        date, desc: `Transfer to ${tm} to ${ts}${extra}`, amount: -amount, main: fm, sub: fs,
        synced: false, syncRemarks: "new"
    });
    tempEntries.push({
        date, desc: `Transfer from ${fm} to ${fs}${extra}`, amount: amount, main: tm, sub: ts,
        synced: false, syncRemarks: "new"
    });
    
    localStorage.setItem(trLastKey(), JSON.stringify({ fm, fs, tm, ts }));
    closeTransfer();
    renderTemp();
    showToast(`✅ 2 entries added to the temporary list. Check them, then press Save All.`, 4500);
};

// ==================== UNDO DELETE ====================
let undoTimer = null;

function refreshAfterEntryChange() {
    loadSaved(); calcTotal(); loadLedger(); updateSyncStatus();
}

// Never-synced entries ("new") are removed from the phone at once; synced ones are marked for deletion.
async function removeEntryForSync(e) {
    if (e.syncRemarks === "new" && !e.synced) {
        await window.dbAPI.deleteEntryPermanently(e.id);
        // its photo was never uploaded (photo and entry go together at sync), so just drop the phone copy
        if (typeof proofDelete === "function") { try { await proofDelete(e.id); } catch (err) { /* none */ } }
    } else {
        e.syncRemarks = "deleted";
        await saveEntry(e);
    }
}

// Put entries back. If a sync already removed one meanwhile, it is re-added as "new" so it uploads again.
async function restoreEntries(snapshots) {
    const current = new Map((await allEntriesP()).map(x => [x.id, x]));
    for (const snap of snapshots) {
        // a never-synced entry lost its photo when it was deleted
        if (snap.proof && snap.syncRemarks === "new" && typeof proofGet === "function") {
            const rec = await proofGet(snap.id).catch(() => null);
            if (!rec) snap.proof = "";
        }
        if (!current.has(snap.id)) { snap.synced = false; snap.syncRemarks = "new"; }
        await saveEntry(snap);
    }
    refreshAfterEntryChange();
}

function showUndo(message, undoFn) {
    const old = document.getElementById("undoBar");
    if (old) old.remove();
    clearTimeout(undoTimer);
    
    const bar = document.createElement("div");
    bar.id = "undoBar";
    bar.className = "undo-bar";
    bar.innerHTML = `<span>${escHtml(message)}</span><button type="button">UNDO</button>`;
    bar.querySelector("button").onclick = async () => {
        bar.remove(); clearTimeout(undoTimer);
        try { await undoFn(); showToast("↩️ Restored"); }
        catch (e) { alert("Could not undo: " + e.message); }
    };
    document.body.appendChild(bar);
    undoTimer = setTimeout(() => bar.remove(), 9000);
}

// Single delete: no confirmation question any more - Undo is shown instead
window.deleteSavedEntry = async function (id) {
    const entry = (await allEntriesP()).find(x => x.id === id);
    if (!entry) return;
    const snapshot = JSON.parse(JSON.stringify(entry));
    await removeEntryForSync(entry);
    refreshAfterEntryChange();
    showUndo("🗑️ Entry deleted", () => restoreEntries([snapshot]));
};

// ==================== LEDGER: SHOW MORE ====================
window.showMoreLedger = function () {
    window.ledgerLimit = (window.ledgerLimit || 100) + 200;
    loadLedger();
};

// PDF/print needs every row, not just the first page
window.printLedger = function () {
    window.ledgerLimit = 1000000;
    loadLedger();
    setTimeout(() => {
        document.body.classList.add("printing-ledger");
        window.print();
        setTimeout(() => {
            document.body.classList.remove("printing-ledger");
            window.ledgerLimit = 100;
            loadLedger();
        }, 500);
    }, 700);
};

// ==================== SEARCHABLE DROPDOWNS (type to filter) ====================
// Turns a <select> into a type-ahead box. The real <select> stays in the page (hidden), so all existing
// code that reads/sets select.value or listens to "change" keeps working.
function enhanceSelect(sel) {
    if (!sel || sel.dataset.enhanced) return;
    sel.dataset.enhanced = "1";
    
    const wrap = document.createElement("div");
    wrap.className = "ss-wrap";
    const input = document.createElement("input");
    input.type = "text";
    input.className = "ss-input";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("autocapitalize", "off");
    const arrow = document.createElement("span");
    arrow.className = "ss-arrow";
    arrow.textContent = "▾";
    const list = document.createElement("div");
    list.className = "ss-list";
    
    sel.classList.add("ss-hidden");
    sel.parentNode.insertBefore(wrap, sel.nextSibling);
    wrap.append(input, arrow, list);
    
    let hi = -1, closeTimer = null;
    
    function placeholderText() {
        const first = sel.options[0];
        return first && first.value === "" ? first.text : "Select...";
    }
    function syncDisplay() {
        const o = sel.options[sel.selectedIndex];
        input.value = o && o.value !== "" ? o.text : "";
        input.placeholder = placeholderText();
    }
    function items(query) {
        const q = query.trim().toLowerCase();
        return Array.from(sel.options).filter(o => q ? (o.value !== "" && o.text.toLowerCase().includes(q)) : true);
    }
    function render(query) {
        const q = query.trim().toLowerCase();
        const found = items(query);
        hi = found.length && q ? 0 : -1;
        if (found.length === 0) { list.innerHTML = '<div class="ss-empty">No match</div>'; return; }
        list.innerHTML = found.map((o, i) => {
            let text = escHtml(o.text);
            if (q && o.value !== "") {
                const idx = o.text.toLowerCase().indexOf(q);
                text = escHtml(o.text.slice(0, idx)) + "<b>" + escHtml(o.text.slice(idx, idx + q.length)) + "</b>" + escHtml(o.text.slice(idx + q.length));
            }
            return `<div class="ss-item${o.value === sel.value ? " sel" : ""}${i === hi ? " hi" : ""}${o.value === "" ? " ss-clear" : ""}" data-value="${escHtml(o.value)}">${text}</div>`;
        }).join("");
    }
    function open() { clearTimeout(closeTimer); render(input.value === sel.options[sel.selectedIndex]?.text ? "" : input.value); list.style.display = "block"; }
    function close() { list.style.display = "none"; syncDisplay(); }
    function pick(value) {
        sel.value = value;
        sel.dispatchEvent(new Event("change", { bubbles: true }));
        list.style.display = "none";
        input.blur();
    }
    function move(delta) {
        const nodes = list.querySelectorAll(".ss-item");
        if (!nodes.length) return;
        hi = (hi + delta + nodes.length) % nodes.length;
        nodes.forEach((n, i) => n.classList.toggle("hi", i === hi));
        nodes[hi].scrollIntoView({ block: "nearest" });
    }
    
    input.addEventListener("focus", () => { input.select(); open(); setTimeout(() => wrap.scrollIntoView({ block: "center", behavior: "smooth" }), 250); });
    input.addEventListener("input", () => { render(input.value); list.style.display = "block"; });
    input.addEventListener("blur", () => { closeTimer = setTimeout(close, 200); });
    input.addEventListener("keydown", e => {
        if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
        else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
        else if (e.key === "Escape") { close(); input.blur(); }
        else if (e.key === "Enter") {
            e.preventDefault();
            const node = list.querySelectorAll(".ss-item")[Math.max(hi, 0)];
            if (node) pick(node.getAttribute("data-value"));
        }
    });
    list.addEventListener("click", e => {
        const node = e.target.closest(".ss-item");
        if (node) pick(node.getAttribute("data-value"));
    });
    arrow.addEventListener("click", () => input.focus());
    
    // keep the box in step when other code changes the select
    const valueDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value");
    Object.defineProperty(sel, "value", { configurable: true, get() { return valueDesc.get.call(sel); }, set(v) { valueDesc.set.call(sel, v); syncDisplay(); } });
    const idxDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "selectedIndex");
    Object.defineProperty(sel, "selectedIndex", { configurable: true, get() { return idxDesc.get.call(sel); }, set(v) { idxDesc.set.call(sel, v); syncDisplay(); } });
    new MutationObserver(() => { syncDisplay(); if (list.style.display === "block") render(input.value); }).observe(sel, { childList: true });
    
    syncDisplay();
}

function enhanceAllSelects() {
    ["entryMain", "entrySub", "ledgerMain", "ledgerSub", "searchCategory", "mainForSub"]
        .forEach(id => enhanceSelect(document.getElementById(id)));
}
enhanceAllSelects();

console.log("✅ features.js loaded");

// ==================== DESCRIPTION SUGGESTIONS (type a few letters -> similar old descriptions) ====================
// Light on purpose: the list of old descriptions is built ONCE (when you first touch the field, or after entries changed),
// and each keystroke only filters that small list and shows at most 8 matches.
(function () {
    let cache = null;          // [{ text, lower, count }]
    let dirty = true;
    let building = null;
    let timer = null;

    function buildCache() {
        if (building) return building;
        building = allEntriesP().then(entries => {
            const map = new Map();
            for (const e of entries) {
                const t = (e.desc || "").trim();
                if (t.length < 2 || e.syncRemarks === "deleted") continue;
                const k = t.toLowerCase();
                const o = map.get(k);
                if (o) { o.count++; o.text = t; } else map.set(k, { text: t, lower: k, count: 1 });
            }
            cache = [...map.values()].sort((a, b) => b.count - a.count);
            dirty = false;
            building = null;
        }).catch(() => { building = null; });
        return building;
    }

    function ensureList(input) {
        let dl = document.getElementById("descSuggest");
        if (!dl) {
            dl = document.createElement("datalist");
            dl.id = "descSuggest";
            document.body.appendChild(dl);
        }
        input.setAttribute("list", "descSuggest");
        input.setAttribute("autocomplete", "off");
        return dl;
    }

    function show(input) {
        const dl = ensureList(input);
        const q = input.value.trim().toLowerCase();
        if (!cache || q.length < 2) { dl.innerHTML = ""; return; }
        const starts = [], contains = [];
        for (const c of cache) {
            if (c.lower === q) continue;
            if (c.lower.startsWith(q)) starts.push(c);
            else if (c.lower.includes(q)) contains.push(c);
            if (starts.length >= 8) break;
        }
        const top = starts.concat(contains).slice(0, 8);
        dl.innerHTML = top.map(c => `<option value="${escHtml(c.text)}"></option>`).join("");
    }

    function init() {
        const input = document.getElementById("desc");
        if (!input || input.dataset.suggest) return;
        input.dataset.suggest = "1";
        ensureList(input);
        input.addEventListener("focus", () => { if (dirty || !cache) buildCache(); });
        input.addEventListener("input", () => {
            clearTimeout(timer);
            timer = setTimeout(async () => {
                if (dirty || !cache) await buildCache();
                show(input);
            }, 150);
        });
    }

    // the list is rebuilt next time the field is used after anything that changes entries
    ["saveAll", "syncWithCloud", "loadDataFromCloudOnLogin"].forEach(name => {
        const orig = window[name];
        if (typeof orig !== "function") return;
        window[name] = function () { dirty = true; return orig.apply(this, arguments); };
    });

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
})();


// ==================== RECYCLE BIN (soft delete) ====================
// Deleting an entry only marks it in the cloud (deleted_at). Here you can bring it back or remove it for good.
// Entries deleted before they were ever synced never reach the cloud, so they are not in the bin.
window.showRecycleBin = async function () {
    if (document.getElementById("binModal")) return;
    const modal = document.createElement("div");
    modal.id = "binModal"; modal.className = "app-modal";
    modal.innerHTML = `<div class="app-modal-box bin-box">
        <h3>🗑️ Recycle bin</h3>
        <p class="tr-hint">Deleted entries stay here for 30 days, then are removed for good.</p>
        <div id="binList"><p style="color:#888;">Loading…</p></div>
        <div class="tr-buttons"><button class="secondary-btn" onclick="closeRecycleBin()">Close</button></div>
    </div>`;
    document.body.appendChild(modal);
    await loadRecycleBin();
};

window.closeRecycleBin = function () { const m = document.getElementById("binModal"); if (m) m.remove(); };

let binItems = [];
async function loadRecycleBin() {
    const box = document.getElementById("binList");
    if (!box) return;
    try {
        const res = await authFetch("/api/expenses?bin=1");
        const data = await res.json();
        if (!data.success) throw new Error(data.message || "Could not load");
        binItems = data.expenses || [];
        if (binItems.length === 0) { box.innerHTML = '<p style="color:#888;">The bin is empty.</p>'; return; }
        box.innerHTML = binItems.map((x, i) => {
            const days = Math.max(0, 30 - Math.floor((Date.now() - new Date(x.deleted_at).getTime()) / 86400000));
            return `<div class="bin-item">
                <div class="bin-info"><strong>${escHtml(x.description || "(no description)")}</strong>
                    <span>${escHtml(x.date)} · ${escHtml(x.main_category)} › ${escHtml(x.sub_category)}</span>
                    <span class="${x.amount < 0 ? "amount-negative" : "amount-positive"}">${x.amount < 0 ? "-" : ""}PKR ${formatAmountPlain(Math.abs(x.amount))}${x.proof_key ? " 📎" : ""} · ${days} days left</span></div>
                <div class="bin-actions">
                    <button class="small-btn" onclick="restoreFromBin(${i})">↩️ Restore</button>
                    <button class="small-btn danger-btn" onclick="purgeFromBin(${i})">✖ Forever</button>
                </div></div>`;
        }).join("");
    } catch (e) {
        box.innerHTML = `<p style="color:#c62828;">Could not load the bin (${escHtml(e.message)}). Check your internet and try again.</p>`;
    }
}

window.restoreFromBin = async function (i) {
    const x = binItems[i];
    if (!x) return;
    try {
        const res = await authFetch(`/api/expenses?id=${encodeURIComponent(x.id)}`, { method: "PATCH" });
        const data = await res.json();
        if (!data.success) throw new Error(data.message || "Restore failed");
        // put it back on this phone as an already-synced entry
        await saveEntry({
            id: x.id, date: x.date, desc: x.description, amount: parseFloat(x.amount),
            main: x.main_category, sub: x.sub_category, proof: x.proof_key || "",
            synced: true, syncRemarks: "synced"
        });
        if (x.main_category && !heads[x.main_category]) heads[x.main_category] = [];
        if (x.main_category && x.sub_category && !heads[x.main_category].includes(x.sub_category)) heads[x.main_category].push(x.sub_category);
        showToast("✅ Entry restored");
        refreshAfterEntryChange();
        await loadRecycleBin();
    } catch (e) { alert("Could not restore: " + e.message); }
};

window.purgeFromBin = async function (i) {
    const x = binItems[i];
    if (!x) return;
    if (!confirm(`Delete "${x.description || "this entry"}" for good? It and its payment proof cannot be brought back.`)) return;
    try {
        const res = await authFetch(`/api/expenses?id=${encodeURIComponent(x.id)}&permanent=1`, { method: "DELETE" });
        const data = await res.json();
        if (!data.success) throw new Error(data.message || "Delete failed");
        showToast("Deleted for good");
        await loadRecycleBin();
    } catch (e) { alert("Could not delete: " + e.message); }
};


// ==================== BULK ADD (same amount, same date, many sub categories) ====================
// Example: lend 5,000 to ten people on one day. Main category = Loan, each person = one sub category.
// One entry per ticked sub category is added to the temporary list (nothing is saved until Save All).
function bulkLastKey() { return `bulk_last_${getCurrentUserId()}`; }

window.showBulkDialog = function () {
    if (document.getElementById("bulkModal")) return;
    const mains = Object.keys(heads || {});
    if (mains.length === 0) { alert("Add categories first (Settings)."); return; }
    let last = {}; try { last = JSON.parse(localStorage.getItem(bulkLastKey())) || {}; } catch (e) { /* ignore */ }
    const t = new Date();
    const today = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
    const main = last.main && heads[last.main] ? last.main : (mains.find(m => /loan/i.test(m)) || "");
    
    const modal = document.createElement("div");
    modal.id = "bulkModal"; modal.className = "app-modal";
    modal.innerHTML = `<div class="app-modal-box transfer-box">
        <h3>👥 Bulk add</h3>
        <p class="tr-hint">One entry for each ticked sub category (for example each person), same date, same amount. They go to the temporary list; press <strong>Save All</strong> afterwards.</p>
        <label class="tr-label">Main category</label>
        <select id="bkMain" onchange="bulkFillSubs()">${trOptions(mains, main, "-- Main category --")}</select>
        <label class="tr-label">Sub categories (tick the ones to add)</label>
        <input type="text" id="bkSearch" placeholder="Type to filter…" oninput="bulkFilter()" autocomplete="off">
        <div class="bk-tools">
            <button type="button" class="small-btn" onclick="bulkTickVisible(true)">Tick shown</button>
            <button type="button" class="small-btn" onclick="bulkTickVisible(false)">Untick all</button>
            <span id="bkCount" class="tr-hint"></span>
        </div>
        <div id="bkList" class="bk-list"></div>
        <label class="tr-label">Amount for each (negative = money out)</label>
        <input type="number" id="bkAmount" placeholder="e.g. 5000 or -5000" step="0.01" inputmode="decimal">
        <label class="tr-label">Date</label>
        <input type="date" id="bkDate" value="${today}">
        <label class="tr-label">Description (optional)</label>
        <input type="text" id="bkDesc" placeholder="Empty = main category name">
        <div class="tr-buttons">
            <button class="primary-btn" onclick="saveBulk()">➕ Add to list</button>
            <button class="secondary-btn" onclick="closeBulk()">Cancel</button>
        </div></div>`;
    document.body.appendChild(modal);
    bulkFillSubs();
    enhanceSelect(document.getElementById("bkMain"));
};

window.closeBulk = function () { const m = document.getElementById("bulkModal"); if (m) m.remove(); };

window.bulkFillSubs = function () {
    const m = document.getElementById("bkMain").value;
    const list = document.getElementById("bkList");
    document.getElementById("bkSearch").value = "";
    list.innerHTML = (heads[m] || []).map((s, i) =>
        `<label class="bk-item" data-name="${escHtml(s.toLowerCase())}"><input type="checkbox" value="${escHtml(s)}" onchange="bulkCount()"> ${escHtml(s)}</label>`).join("")
        || '<p class="tr-hint">Choose a main category with sub categories.</p>';
    bulkCount();
};

window.bulkFilter = function () {
    const q = document.getElementById("bkSearch").value.trim().toLowerCase();
    document.querySelectorAll("#bkList .bk-item").forEach(l => { l.style.display = !q || l.dataset.name.includes(q) ? "" : "none"; });
};

window.bulkTickVisible = function (on) {
    document.querySelectorAll("#bkList .bk-item").forEach(l => {
        if (on && l.style.display === "none") return;
        l.querySelector("input").checked = on;
    });
    bulkCount();
};

window.bulkCount = function () {
    const n = document.querySelectorAll("#bkList input:checked").length;
    const el = document.getElementById("bkCount");
    if (el) el.textContent = `${n} selected`;
};

window.saveBulk = function () {
    const main = document.getElementById("bkMain").value;
    const subs = [...document.querySelectorAll("#bkList input:checked")].map(i => i.value);
    const amount = parseFloat(document.getElementById("bkAmount").value);
    const dateRaw = document.getElementById("bkDate").value;
    const typed = document.getElementById("bkDesc").value.trim();
    if (!main) { alert("Choose the main category."); return; }
    if (subs.length === 0) { alert("Tick at least one sub category."); return; }
    if (!amount || isNaN(amount)) { alert("Enter the amount."); return; }
    if (!dateRaw) { alert("Choose a date."); return; }
    
    const [y, m, d] = dateRaw.split("-");
    const date = `${d}-${m}-${y}`;
    subs.forEach(sub => tempEntries.push({ date, desc: typed || main, amount, main, sub, synced: false, syncRemarks: "new" }));
    
    localStorage.setItem(bulkLastKey(), JSON.stringify({ main }));
    closeBulk();
    renderTemp();
    showToast(`✅ ${subs.length} entries added to the temporary list. Check them, then press Save All.`, 4500);
};

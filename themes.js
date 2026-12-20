// themes.js - loaded AFTER proofs.js.
// Adds: 10 Home designs x 8 variants (Auto / Day / Night / 5 colours), 10 Balance graph styles,
// the Appearance dialog, theme saved in the users table (theme_code), and the Quick entry card.
//
// theme_code = "theme-homeVariant-balanceStyle", e.g. "3-12-14"
//   theme 1..10 | home variant 10 Auto, 11 Day, 12 Night, 13 Blue, 14 Green, 15 Rose, 16 Amber, 17 Purple | balance style 10..19
(function () {
    "use strict";

    const DEFAULT_CODE = "1-10-10";
    const LS_CODE = "ad_theme";
    const pendingKey = () => "ad_theme_pending_" + (typeof getCurrentUserId === "function" ? getCurrentUserId() : "");

    // ---------- colour helpers ----------
    const hex = h => { h = h.replace("#", ""); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16)); };
    const mix = (a, b, t) => { const A = hex(a), B = hex(b); return "#" + A.map((v, i) => Math.round(v * (1 - t) + B[i] * t).toString(16).padStart(2, "0")).join(""); };
    const lum = h => { const [r, g, b] = hex(h).map(v => v / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const onCol = h => lum(h) > 0.55 ? "#111111" : "#ffffff";

    // ---------- the 10 designs ----------
    // T(bg, surface, surface2, text, muted, border, accent, [pos, neg, warn])
    const T = (bg, sf, sf2, tx, mu, bd, ac, pos, neg, warn) => ({ bg, sf, sf2, tx, mu, bd, ac, pos: pos || "#059669", neg: neg || "#DC2626", warn: warn || "#D97706" });
    const NP = "#34D399", NN = "#FB7185", NW = "#FBBF24";
    const THEMES = [
        { id: 1, name: "Fintech Card", layout: "card", r: 18, nav: "bar", font: "'Segoe UI',Tahoma,sans-serif",
          day: T("#F3EFFB", "#ffffff", "#F6F3FD", "#241B3D", "#6B5F8A", "#E6DFF5", "#6D28D9"),
          night: T("#120E22", "#1C1633", "#261E45", "#EFEBFF", "#B1A6D6", "#33295A", "#A78BFA", NP, NN, NW) },
        { id: 2, name: "Ledger Gold", layout: "list", r: 10, nav: "bar", font: "'Segoe UI',Tahoma,sans-serif",
          day: T("#F7F4EC", "#ffffff", "#F2EEE2", "#1F1B12", "#6F664F", "#E3DCC8", "#B7791F"),
          night: T("#0F0E0B", "#1A1814", "#14120F", "#F3EEDD", "#A89F86", "#332E22", "#F5B301", NP, NN, NW) },
        { id: 3, name: "Paper Diary", layout: "list", r: 4, nav: "bar", font: "Georgia,'Times New Roman',serif", dashed: true,
          day: T("#F6EFE3", "#FBF6EC", "#F1E8D6", "#2B2118", "#6A5A4A", "#CDBFA8", "#9A2E1F", "#2B6B3F", "#9A2E1F", "#B45309"),
          night: T("#1C1712", "#261F18", "#2E261D", "#EFE4D0", "#AFA088", "#4A3F31", "#E27D60", "#7FC79A", "#F08A72", "#F0B35A") },
        { id: 4, name: "Teal Stripe", layout: "list", deco: "stripe", r: 14, nav: "bar", font: "'Segoe UI',Tahoma,sans-serif",
          day: T("#EAF5F3", "#ffffff", "#F2FAF8", "#0B2B28", "#4B7370", "#CFE5E1", "#0F9D8A"),
          night: T("#071816", "#0E2623", "#0A1E1B", "#DDF5F1", "#86B5AF", "#1B3C38", "#2DD4BF", NP, NN, NW) },
        { id: 5, name: "Mono Ink", layout: "tiles", deco: "ink", r: 0, nav: "bar", font: "'Courier New',ui-monospace,monospace", mono: true,
          day: T("#ffffff", "#ffffff", "#F2F2F2", "#000000", "#444444", "#555555", "#000000", "#000000", "#000000", "#000000"),
          night: T("#000000", "#000000", "#111111", "#ffffff", "#BBBBBB", "#BBBBBB", "#ffffff", "#ffffff", "#ffffff", "#ffffff") },
        { id: 6, name: "Forest Bank", layout: "poster", r: 16, nav: "bar", font: "'Segoe UI',Tahoma,sans-serif",
          day: T("#EEF4EF", "#ffffff", "#F4F8F4", "#10261A", "#4E6B58", "#D3E4D7", "#166534"),
          night: T("#08140D", "#0F2418", "#0B1B12", "#E3F4E8", "#8DB59A", "#1D3A29", "#4ADE80", "#4ADE80", NN, NW) },
        { id: 7, name: "Aurora Glass", layout: "glass", r: 18, nav: "glass", font: "'Segoe UI',Tahoma,sans-serif", glass: true,
          day: T("linear-gradient(160deg,#FED7AA,#FBCFE8 55%,#DDD6FE)", "rgba(255,255,255,.6)", "rgba(255,255,255,.55)", "#4A1230", "#7A3A5A", "rgba(255,255,255,.85)", "#DB2777"),
          night: T("linear-gradient(160deg,#3B0A2E,#6B1245 45%,#1F1147)", "rgba(255,255,255,.12)", "rgba(0,0,0,.25)", "#ffffff", "#F5C2DD", "rgba(255,255,255,.28)", "#F472B6", "#9FF5DD", "#FFB3D1", "#FFE08A") },
        { id: 8, name: "Sunset Pill", layout: "pill", r: 24, nav: "bar", font: "'Segoe UI',Tahoma,sans-serif",
          day: T("#FFF4EC", "#ffffff", "#FFF4EC", "#3A1F14", "#8A6A5A", "#F3DFD2", "#EA580C"),
          night: T("#1E1410", "#2B1D17", "#33231B", "#FBEDE4", "#C9A998", "#3E2B22", "#FF8A4C", NP, NN, NW) },
        { id: 9, name: "Graphite Sheet", layout: "card", deco: "sheet", r: 16, nav: "bar", font: "'Segoe UI',Tahoma,sans-serif",
          day: T("#F4F4F5", "#ffffff", "#EEEEF0", "#18181B", "#63636B", "#DEDEE2", "#3F3F46"),
          night: T("#0C0C0E", "#18181B", "#121214", "#FAFAFA", "#A1A1AA", "#2E2E33", "#A3E635", "#A3E635", NN, NW) },
        { id: 10, name: "Compact Grid", layout: "tiles", r: 10, nav: "bar", font: "'Segoe UI',Tahoma,sans-serif",
          day: T("#F1F5F9", "#ffffff", "#EAF0F6", "#1F2937", "#6B7280", "#D9DEE5", "#2563EB"),
          night: T("#0B1020", "#121A30", "#0E1527", "#E5EAF5", "#94A3C4", "#22304F", "#60A5FA", NP, NN, NW) }
    ];
    const VARIANTS = [
        { id: 10, name: "Auto" }, { id: 11, name: "Day" }, { id: 12, name: "Night" },
        { id: 13, name: "Blue", ac: "#2563EB" }, { id: 14, name: "Green", ac: "#059669" }, { id: 15, name: "Rose", ac: "#E11D48" },
        { id: 16, name: "Amber", ac: "#D97706" }, { id: 17, name: "Purple", ac: "#7C3AED" }
    ];
    const BAL_STYLES = [
        { id: 10, name: "Category bars" }, { id: 11, name: "Donut" }, { id: 12, name: "Columns" }, { id: 13, name: "Area trend" },
        { id: 14, name: "Stacked bar" }, { id: 15, name: "Gauge" }, { id: 16, name: "Heatmap" }, { id: 17, name: "Treemap" },
        { id: 18, name: "Sparklines" }, { id: 19, name: "Net per month" }
    ];

    // ---------- code parse / validate ----------
    function parseCode(code) {
        const m = /^(\d{1,2})-(\d{2})-(\d{2})$/.exec(String(code || ""));
        if (m) {
            const t = +m[1], v = +m[2], b = +m[3];
            if (t >= 1 && t <= 10 && v >= 10 && v <= 17 && b >= 10 && b <= 19) return { t, v, b };
        }
        return { t: 1, v: 10, b: 10 };
    }
    const makeCode = s => `${s.t}-${s.v}-${s.b}`;
    const isValid = c => /^(\d{1,2})-(\d{2})-(\d{2})$/.test(c || "") && makeCode(parseCode(c)) === c.replace(/^0+/, "");

    // ---------- resolve tokens for a state ----------
    const mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    function resolve(state) {
        const th = THEMES[state.t - 1];
        let tok, dark = false;
        if (state.v === 10) { dark = !!(mq && mq.matches); tok = dark ? th.night : th.day; }
        else if (state.v === 11) tok = th.day;
        else if (state.v === 12) { tok = th.night; dark = true; }
        else {
            const ac = VARIANTS[state.v - 10].ac;
            tok = Object.assign({}, th.day, { ac });
            if (th.glass) tok.bg = `linear-gradient(160deg,${mix(ac, "#ffffff", .72)},${mix(ac, "#ffffff", .5)} 60%,${mix(ac, "#E0F2FE", .7)})`;
        }
        return { th, tok, dark };
    }

    // ---------- CSS ----------
    function buildCss() {
        const P = "html body.ad-t ";
        return `
${P}{background:var(--ad-bg) !important;background-attachment:fixed !important;color:var(--ad-tx);font-family:var(--ad-font)}
${P}.page{background:var(--ad-sf) !important;border:1px solid var(--ad-bd);border-radius:var(--ad-r) !important;box-shadow:var(--ad-sh) !important;color:var(--ad-tx)}
${P}.status-box,${P}.entry-form,${P}.list-section,${P}.settings-section,${P}.categories-list,${P}.category-item,${P}.filter-controls,${P}.search-controls,${P}.search-filters,${P}.auth-container,${P}.no-entries,${P}.no-results,${P}.table-container,${P}.category-balance,${P}.more-menu,${P}.app-modal-box,${P}.card,${P}.income-card,${P}.expense-card,${P}.balance-card{background:var(--ad-sf2) !important;border:1px solid var(--ad-bd) !important;border-radius:calc(var(--ad-r) * .7) !important;color:var(--ad-tx) !important;box-shadow:none !important}
${P}h1,${P}h2,${P}h3,${P}h4,${P}#home h2,${P}.recent-entries h3,${P}.list-section h3,${P}.settings-section h3,${P}.auth-container h1,${P}strong,${P}.main-cat-name,${P}.cat-name,${P}.card p{color:var(--ad-tx) !important;border-color:var(--ad-bd) !important}
${P}label,${P}.form-group label,${P}.filter-group label,${P}small,${P}.hint-text,${P}.cat-sub,${P}.card h4{color:var(--ad-mu) !important}
${P}input,${P}select,${P}textarea{background:var(--ad-sf2) !important;color:var(--ad-tx) !important;border:1px solid var(--ad-bd) !important;border-radius:calc(var(--ad-r) * .5) !important}
${P}input::placeholder{color:var(--ad-mu)}
${P}.primary-btn,${P}.qc-save{background:var(--ad-ac) !important;color:var(--ad-on) !important;border:1px solid var(--ad-ac) !important;border-radius:calc(var(--ad-r) * .6) !important;box-shadow:none !important}
${P}.secondary-btn{background:var(--ad-sf2) !important;color:var(--ad-tx) !important;border:1px solid var(--ad-bd) !important;border-radius:calc(var(--ad-r) * .6) !important;box-shadow:none !important}
${P}.fixed-table th{background:var(--ad-ac) !important;color:var(--ad-on) !important}
${P}.fixed-table td,${P}.monthly-table td{background:var(--ad-sf) !important;color:var(--ad-tx) !important;border-color:var(--ad-bd) !important}
${P}.monthly-table th{background:var(--ad-sf2) !important;color:var(--ad-mu) !important;border-color:var(--ad-bd) !important}
${P}.fixed-table tbody tr:nth-child(even) td{background:var(--ad-sf2) !important}
${P}.amount-positive,${P}.positive,${P}.income-card p{color:var(--ad-pos) !important}
${P}.amount-negative,${P}.negative,${P}.expense-card p{color:var(--ad-neg) !important}
${P}.balance-card p,${P}#netBalance{color:var(--ad-ac) !important}
${P}.bar{background:var(--ad-sf2) !important}
${P}.fill.bar-normal,${P}.fill.bar-ok{background:var(--ad-ac) !important}
${P}nav.bottom-nav{background:var(--ad-nav) !important;border-top:1px solid var(--ad-bd);box-shadow:none}
${P}nav.bottom-nav button{color:var(--ad-mu) !important;background:transparent !important}
${P}nav.bottom-nav button.active{color:var(--ad-ac) !important}
${P}nav.bottom-nav button.active .ico{background:var(--ad-acsoft) !important}
${P}nav.bottom-nav .nav-fab .ico{background:var(--ad-ac) !important;border-color:var(--ad-nav) !important}
${P}nav.bottom-nav .nav-fab svg{stroke:var(--ad-on) !important}
${P}nav.bottom-nav .nav-fab{color:var(--ad-ac) !important}
${P}.more-menu button{color:var(--ad-tx) !important;background:transparent !important}
${P}.more-menu button.danger-btn{color:var(--ad-neg) !important}
body.ad-t[data-nav="float"] nav.bottom-nav{left:12px;right:12px;bottom:10px;border-radius:26px !important;border:0;background:var(--ad-tx) !important}
body.ad-t[data-nav="float"] nav.bottom-nav button{color:var(--ad-bg) !important;opacity:.7}
body.ad-t[data-nav="float"] nav.bottom-nav button.active{opacity:1;color:var(--ad-ac) !important}
body.ad-t[data-nav="glass"] nav.bottom-nav{backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}

/* ---- Home: hero ---- */
${P}#home.page{background:transparent !important;border:0;box-shadow:none !important}
${P}.home-hero{background:var(--ad-sf);border:1px solid var(--ad-bd);border-radius:var(--ad-r);padding:16px 18px;margin-bottom:12px;text-align:left}
${P}#home .home-hero h2{font-size:.9rem !important;font-weight:600;margin:0 0 6px;color:var(--ad-mu) !important;word-break:break-all}
${P}#home .home-hero h3{font-size:.8rem;font-weight:600;margin:0;color:var(--ad-mu) !important;border:0}
${P}#home .home-hero h1,${P}#totalBalance{font-size:2rem;font-weight:800;margin:2px 0 8px;color:var(--ad-ac) !important;letter-spacing:-.5px}
${P}.home-hero .status-box{background:transparent !important;border:0 !important;padding:0;margin:0;display:flex;flex-wrap:wrap;gap:4px 14px}
${P}.home-hero .status-box p{font-size:.78rem;margin:0;color:var(--ad-mu)}
body.ad-t[data-layout="card"] .home-hero,body.ad-t[data-layout="pill"] .home-hero{background:linear-gradient(135deg,var(--ad-ac),var(--ad-ac2)) !important;border:0}
body.ad-t[data-layout="card"] #home .home-hero *,body.ad-t[data-layout="pill"] #home .home-hero *{color:var(--ad-on) !important}
body.ad-t[data-layout="pill"] .home-hero{text-align:center}
body.ad-t[data-layout="pill"] .home-hero .status-box{justify-content:center}
body.ad-t[data-layout="poster"] .home-hero{background:var(--ad-ac) !important;border:0;border-radius:0 0 34px 34px;margin:-1.2rem -1.2rem 14px;padding:26px 22px 30px}
body.ad-t[data-layout="poster"] #home .home-hero *{color:var(--ad-on) !important}
body.ad-t[data-layout="glass"] .home-hero{backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
body.ad-t[data-layout="list"] .home-hero{background:transparent !important;border:0;border-bottom:1px solid var(--ad-bd);border-radius:0;padding:6px 2px 12px}
body.ad-t[data-layout="tiles"] .home-hero{background:var(--ad-tx) !important;border:0}
body.ad-t[data-layout="tiles"] #home .home-hero h1{color:var(--ad-bg) !important}
body.ad-t[data-layout="tiles"] #home .home-hero h2,body.ad-t[data-layout="tiles"] #home .home-hero h3,body.ad-t[data-layout="tiles"] #home .home-hero p{color:var(--ad-bg) !important;opacity:.75}
body.ad-t[data-dashed="1"] .home-hero{border:1.5px dashed var(--ad-tx)}

/* ---- Home: action buttons ---- */
${P}#home .quick-actions{display:grid;grid-template-columns:repeat(6,1fr);gap:10px;margin:12px 0}
${P}#home .quick-actions button{grid-column:span 2;margin:0;padding:14px 6px;font-size:.82rem;min-height:56px;transform:none;line-height:1.2}
${P}#home .quick-actions button:nth-child(n+4){grid-column:span 3}
body.ad-t[data-layout="list"] #home .quick-actions{grid-template-columns:1fr}
body.ad-t[data-layout="list"] #home .quick-actions button,body.ad-t[data-layout="list"] #home .quick-actions button:nth-child(n+4){grid-column:auto;text-align:left;padding:14px;font-size:.95rem}
body.ad-t[data-layout="tiles"] #home .quick-actions button:first-child{background:var(--ad-ac) !important;color:var(--ad-on) !important}
body.ad-t[data-layout="pill"] #home .quick-actions button{border-radius:999px !important}
body.ad-t[data-layout="glass"] #home .quick-actions button{backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);background:var(--ad-sf) !important;color:var(--ad-tx) !important}
body.ad-t[data-dashed="1"] #home .quick-actions button{border-style:dashed !important}

/* ---- deco: stripe (Teal Stripe) ---- */
body.ad-t[data-deco="stripe"] #home .home-hero{background:var(--ad-sf) !important;border:1px solid var(--ad-bd) !important;border-left:7px solid var(--ad-ac) !important;border-radius:6px var(--ad-r) var(--ad-r) 6px;padding:16px 18px}
body.ad-t[data-deco="stripe"] #home .quick-card{border-left:7px solid var(--ad-ac);border-radius:6px var(--ad-r) var(--ad-r) 6px}
body.ad-t[data-deco="stripe"] #home .quick-actions button,body.ad-t[data-deco="stripe"] #home .quick-actions button:nth-child(n+4){background:var(--ad-sf) !important;color:var(--ad-tx) !important;border:1px solid var(--ad-bd) !important;border-left:6px solid var(--ad-ac) !important;border-radius:6px var(--ad-r) var(--ad-r) 6px !important}
body.ad-t[data-deco="stripe"] #home .quick-actions button:first-child{background:var(--ad-ac) !important;color:var(--ad-on) !important;border-left-color:var(--ad-tx) !important}

/* ---- deco: ink (Mono Ink): thick black borders, inverse balance block ---- */
body.ad-t[data-deco="ink"] #home .home-hero{border:3px solid var(--ad-tx) !important;border-radius:0 !important;padding:16px 18px}
body.ad-t[data-deco="ink"] #home .home-hero h1{font-family:'Segoe UI',Arial,sans-serif;font-size:2.1rem !important;font-weight:900;letter-spacing:-1px}
body.ad-t[data-deco="ink"] #home .quick-card,body.ad-t[data-deco="ink"] .qc-type button,body.ad-t[data-deco="ink"] .qc-row input{border:2px solid var(--ad-tx) !important;border-radius:0 !important}
body.ad-t[data-deco="ink"] #home .quick-actions{grid-template-columns:1fr 1fr}
body.ad-t[data-deco="ink"] #home .quick-actions button,body.ad-t[data-deco="ink"] #home .quick-actions button:nth-child(n+4){grid-column:span 1;background:var(--ad-sf) !important;color:var(--ad-tx) !important;border:2px solid var(--ad-tx) !important;border-radius:0 !important;text-transform:uppercase;letter-spacing:.5px;font-weight:800}
body.ad-t[data-deco="ink"] #home .quick-actions button:first-child{grid-column:span 2;background:var(--ad-tx) !important;color:var(--ad-bg) !important}
body.ad-t[data-deco="ink"] nav.bottom-nav{border-top:3px solid var(--ad-tx)}
body.ad-t[data-deco="ink"] .qc-save{border:2px solid var(--ad-tx) !important;text-transform:uppercase;letter-spacing:.5px}

/* ---- deco: sheet (Graphite Sheet): flat full-width header, quick card overlaps it ---- */
body.ad-t[data-deco="sheet"] #home .home-hero{background:var(--ad-ac) !important;border:0 !important;border-radius:0 !important;margin:-1.2rem -1.2rem 0 !important;padding:26px 22px 60px !important;text-align:left}
body.ad-t[data-deco="sheet"] #home .quick-card{position:relative;margin:-38px 4px 14px;box-shadow:0 12px 28px rgba(0,0,0,.2)}
body.ad-t[data-deco="sheet"] #home .quick-actions button,body.ad-t[data-deco="sheet"] #home .quick-actions button:nth-child(n+4){background:var(--ad-sf) !important;color:var(--ad-tx) !important;border:1px solid var(--ad-bd) !important;border-radius:var(--ad-r) !important}
body.ad-t[data-deco="sheet"] #home .quick-actions button:first-child{background:var(--ad-tx) !important;color:var(--ad-bg) !important}

/* ---- Quick entry card ---- */
.quick-card{background:var(--ad-sf);border:1px solid var(--ad-bd);border-radius:var(--ad-r);padding:12px;display:flex;flex-direction:column;gap:8px;margin:0 0 12px;text-align:left;color:var(--ad-tx)}
.qc-head{display:flex;justify-content:space-between;align-items:center;font-size:.95rem}
.qc-head span{font-size:.72rem;color:var(--ad-mu)}
.qc-type{display:flex;gap:6px}
.qc-type button{flex:1;height:32px;border-radius:calc(var(--ad-r) * .5);border:1px solid var(--ad-bd);background:var(--ad-sf2);color:var(--ad-mu);font-weight:700;font-size:.8rem;cursor:pointer}
.qc-type button.on{background:var(--ad-acsoft);color:var(--ad-tx);border-color:var(--ad-ac)}
.qc-row{display:flex;gap:8px}
.qc-row input{height:44px;padding:0 12px;font-size:1rem;min-width:0}
.qc-row input:first-child{width:36%;font-weight:700}
.qc-row input:last-child{flex:1}
.qc-save{height:46px;font-weight:800;font-size:.95rem;cursor:pointer}
.qc-foot{display:flex;justify-content:space-between;gap:8px}
.qc-foot button{background:transparent;border:0;color:var(--ad-ac);font-weight:700;font-size:.8rem;cursor:pointer;padding:2px 0}
body.ad-t[data-dashed="1"] .quick-card{border:1.5px dashed var(--ad-tx)}
body.ad-t[data-glass="1"] .quick-card{backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}

/* ---- Balance graph ---- */
.bal-graph{margin-bottom:18px}
body.ad-t[data-bal="10"] .bal-graph{display:none}
body.ad-t:not([data-bal="10"]) #categoryChart{display:none}
.bg-card{background:var(--ad-sf2);border:1px solid var(--ad-bd);border-radius:calc(var(--ad-r) * .7);padding:12px;color:var(--ad-tx)}
.bg-legend{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:.78rem;margin-top:8px;color:var(--ad-tx)}
.bg-legend i{display:inline-block;width:9px;height:9px;border-radius:5px;margin-right:4px}
.bg-cols{display:flex;align-items:flex-end;gap:10px;height:130px;overflow-x:auto}
.bg-col{flex:1;min-width:44px;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end}
.bg-col .pair{display:flex;align-items:flex-end;gap:3px;height:100px;width:100%;justify-content:center}
.bg-col .pair b{width:40%;max-width:22px;border-radius:5px 5px 0 0;display:block}
.bg-col small{font-size:.68rem}
.bg-stack{display:flex;height:22px;border-radius:11px;overflow:hidden}
.bg-heat{display:grid;gap:4px;font-size:.72rem}
.bg-heat div{height:30px;border-radius:7px;display:flex;align-items:center;justify-content:center;font-weight:700}
.bg-tree{display:flex;height:150px;gap:3px;border-radius:10px;overflow:hidden}
.bg-tree>div{padding:8px;font-size:.75rem;color:#fff;display:flex;flex-direction:column;gap:2px;overflow:hidden}
.bg-spark{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--ad-bd);font-size:.8rem}
.bg-empty{color:var(--ad-mu);font-size:.85rem;padding:8px}

/* ---- Appearance dialog ---- */
.adt-ov{position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:5000;display:flex;align-items:flex-end;justify-content:center}
.adt-box{background:var(--ad-solid,#fff);color:var(--ad-tx,#222);width:100%;max-width:560px;max-height:90vh;overflow:auto;border-radius:22px 22px 0 0;padding:16px 16px 20px;font-family:var(--ad-font,inherit)}
.adt-box h3{margin:0 0 4px;font-size:1.1rem}
.adt-box h4{margin:14px 0 8px;font-size:.85rem;color:var(--ad-mu,#666)}
.adt-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}
.adt-th{border:2px solid var(--ad-bd,#ddd);border-radius:12px;padding:8px;cursor:pointer;background:var(--ad-sf2,#f6f6f6);font-size:.8rem;font-weight:700;display:flex;align-items:center;gap:8px;color:inherit;text-align:left}
.adt-th.on{border-color:var(--ad-ac,#4F46E5)}
.adt-sw{display:flex;flex:none}
.adt-sw i{width:14px;height:26px;display:block}
.adt-sw i:first-child{border-radius:7px 0 0 7px}.adt-sw i:last-child{border-radius:0 7px 7px 0}
.adt-chips{display:flex;flex-wrap:wrap;gap:6px}
.adt-chip{border:2px solid var(--ad-bd,#ddd);border-radius:99px;padding:6px 12px;font-size:.8rem;font-weight:700;cursor:pointer;background:var(--ad-sf2,#f6f6f6);color:inherit;display:flex;align-items:center;gap:6px}
.adt-chip.on{border-color:var(--ad-ac,#4F46E5);background:var(--ad-acsoft,#eef)}
.adt-dot{width:12px;height:12px;border-radius:6px;display:inline-block}
.adt-act{display:flex;gap:8px;margin-top:16px}
.adt-act button{flex:1;height:44px;border-radius:12px;border:1px solid var(--ad-bd,#ccc);font-weight:800;cursor:pointer;background:var(--ad-sf2,#eee);color:inherit}
.adt-act button.pri{background:var(--ad-ac,#4F46E5);color:var(--ad-on,#fff);border-color:var(--ad-ac,#4F46E5)}
.adt-code{font-size:.72rem;color:var(--ad-mu,#777);margin-top:8px}
`;
    }

    // ---------- apply ----------
    let current = parseCode(localStorage.getItem(LS_CODE) || DEFAULT_CODE);
    function apply(state) {
        current = state;
        const { th, tok, dark } = resolve(state);
        const root = document.documentElement, set = (k, v) => root.style.setProperty(k, v);
        const solid = h => /^#[0-9a-f]{6}$/i.test(h);
        set("--ad-bg", tok.bg); set("--ad-sf", tok.sf); set("--ad-sf2", tok.sf2); set("--ad-tx", tok.tx); set("--ad-mu", tok.mu);
        set("--ad-bd", tok.bd); set("--ad-ac", tok.ac); set("--ad-on", onCol(tok.ac)); set("--ad-pos", tok.pos); set("--ad-neg", tok.neg); set("--ad-warn", tok.warn);
        set("--ad-ac2", mix(tok.ac, "#000000", .35));
        set("--ad-acsoft", solid(tok.sf) ? mix(tok.ac, tok.sf, .82) : "rgba(120,120,255,.18)");
        set("--ad-nav", solid(tok.sf) ? tok.sf : "rgba(255,255,255,.16)");
        set("--ad-solid", solid(tok.sf) ? tok.sf : (dark ? "#241b4d" : "#ffffff"));
        set("--ad-r", th.r + "px"); set("--ad-font", th.font);
        set("--ad-sh", th.glass ? "0 8px 30px rgba(0,0,0,.15)" : (th.r === 0 ? "none" : "0 4px 14px rgba(0,0,0,.07)"));
        const pal = [tok.ac, mix(tok.ac, "#ffffff", .35), mix(tok.ac, solid(tok.tx) ? tok.tx : "#000000", .45), tok.warn, tok.pos];
        pal.forEach((c, i) => set("--ad-c" + (i + 1), c));
        const b = document.body;
        b.classList.add("ad-t");
        b.classList.toggle("dark", dark);
        b.dataset.layout = th.layout; b.dataset.nav = th.nav; b.dataset.bal = String(state.b);
        b.dataset.deco = th.deco || ""; b.dataset.dashed = th.dashed ? "1" : "0"; b.dataset.mono = th.mono ? "1" : "0"; b.dataset.glass = th.glass ? "1" : "0";
        const lbl = document.getElementById("themeLabel");
        if (lbl) lbl.textContent = dark ? "☀️ Light mode" : "🌙 Dark mode";
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta && solid(tok.bg)) meta.setAttribute("content", tok.bg);
        if (typeof calcTotal === "function" && document.getElementById("balance") && document.getElementById("balance").style.display !== "none") {
            try { calcTotal(); } catch (e) { /* ignore */ }
        }
    }
    if (mq && mq.addEventListener) mq.addEventListener("change", () => { if (current.v === 10) apply(current); });

    const style = document.createElement("style");
    style.id = "adThemeCss";
    style.textContent = buildCss();
    document.head.appendChild(style);

    // legacy "Dark mode" button -> flips Day / Night inside the chosen design
    window.toggleDarkMode = function () {
        const dark = document.body.classList.contains("dark");
        const next = Object.assign({}, current, { v: dark ? 11 : 12 });
        apply(next); persist(makeCode(next));
        if (typeof closeMoreMenu === "function") closeMoreMenu();
    };

    // migrate an old dark-mode choice once
    if (!localStorage.getItem(LS_CODE) && localStorage.getItem("theme") === "dark") localStorage.setItem(LS_CODE, "1-12-10");
    apply(parseCode(localStorage.getItem(LS_CODE) || DEFAULT_CODE));

    // ---------- save / load (users.theme_code) ----------
    function persist(code) {
        try { localStorage.setItem(LS_CODE, code); } catch (e) { /* ignore */ }
        pushTheme(code);
    }
    async function pushTheme(code) {
        if (typeof authToken === "undefined" || !authToken || typeof authFetch !== "function") return;
        try { localStorage.setItem(pendingKey(), "1"); } catch (e) { /* ignore */ }
        if (!navigator.onLine) return;
        try {
            const res = await authFetch("/api/settings", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ theme_code: code }) });
            if (res && res.ok) localStorage.removeItem(pendingKey());
        } catch (e) { /* stays pending, retried on next start */ }
    }
    async function syncTheme() {
        if (typeof authToken === "undefined" || !authToken || typeof authFetch !== "function" || !navigator.onLine) return;
        try {
            if (localStorage.getItem(pendingKey())) { await pushTheme(localStorage.getItem(LS_CODE) || DEFAULT_CODE); return; }
            const res = await authFetch("/api/settings");
            if (!res || !res.ok) return;
            const data = await res.json();
            if (data && data.success && isValid(data.theme_code) && data.theme_code !== makeCode(current)) {
                localStorage.setItem(LS_CODE, data.theme_code);
                apply(parseCode(data.theme_code));
            }
        } catch (e) { /* offline or endpoint not deployed yet: keep the local theme */ }
    }
    const _initApp = window.initApp;
    window.initApp = function () {
        const r = _initApp.apply(this, arguments);
        setTimeout(syncTheme, 400);
        setTimeout(refreshReview, 700);
        return r;
    };

    // ---------- Appearance dialog ----------
    let draft = null, original = null;
    window.showAppearance = function () {
        original = Object.assign({}, current); draft = Object.assign({}, current);
        const ov = document.createElement("div");
        ov.className = "adt-ov"; ov.id = "adtOv";
        ov.addEventListener("click", e => { if (e.target === ov) cancelAppearance(); });
        ov.innerHTML = `<div class="adt-box"><h3>🎨 Appearance</h3>
            <div class="adt-code" id="adtCode"></div>
            <h4>Home design</h4><div class="adt-grid" id="adtThemes"></div>
            <h4>Variant</h4><div class="adt-chips" id="adtVars"></div>
            <h4>Balance graph style</h4><div class="adt-chips" id="adtBal"></div>
            <div class="adt-act"><button onclick="cancelAppearance()">Cancel</button><button class="pri" onclick="saveAppearance()">Save</button></div></div>`;
        document.body.appendChild(ov);
        drawAppearance();
    };
    function drawAppearance() {
        const q = id => document.getElementById(id);
        q("adtThemes").innerHTML = THEMES.map(t => {
            const k = t.day, sw = [k.bg.startsWith("#") ? k.bg : "#C7D2FE", k.sf.startsWith("#") ? k.sf : "#ffffff", k.ac];
            return `<button class="adt-th ${t.id === draft.t ? "on" : ""}" onclick="adtPick('t',${t.id})"><span class="adt-sw">${sw.map(c => `<i style="background:${c}"></i>`).join("")}</span>${t.id}. ${t.name}</button>`;
        }).join("");
        q("adtVars").innerHTML = VARIANTS.map(v => `<button class="adt-chip ${v.id === draft.v ? "on" : ""}" onclick="adtPick('v',${v.id})">${v.ac ? `<span class="adt-dot" style="background:${v.ac}"></span>` : (v.id === 10 ? "◐" : v.id === 11 ? "☀️" : "🌙")}${v.name}</button>`).join("");
        q("adtBal").innerHTML = BAL_STYLES.map(b => `<button class="adt-chip ${b.id === draft.b ? "on" : ""}" onclick="adtPick('b',${b.id})">${b.name}</button>`).join("");
        q("adtCode").textContent = "Theme code: " + makeCode(draft) + "  (Auto follows your phone's day/night setting)";
    }
    window.adtPick = function (k, v) { draft[k] = v; apply(Object.assign({}, draft)); drawAppearance(); };
    window.cancelAppearance = function () { if (original) apply(original); const o = document.getElementById("adtOv"); if (o) o.remove(); };
    window.saveAppearance = function () {
        persist(makeCode(draft));
        const o = document.getElementById("adtOv"); if (o) o.remove();
        if (typeof showToast === "function") showToast("🎨 Theme saved: " + THEMES[draft.t - 1].name, 2500);
    };

    // ---------- Quick entry ----------
    let qType = "exp";
    window.quickType = function (t) {
        qType = t;
        document.getElementById("qcExp").classList.toggle("on", t === "exp");
        document.getElementById("qcInc").classList.toggle("on", t === "inc");
    };
    window.quickEntrySave = async function () {
        const aEl = document.getElementById("qcAmount"), dEl = document.getElementById("qcDesc");
        const a = parseFloat(aEl.value);
        if (isNaN(a) || a <= 0) { aEl.focus(); if (typeof showToast === "function") showToast("Enter the amount", 2000); return; }
        try {
            const now = new Date().toISOString();
            const entry = {
                id: generateEntryId(),
                date: formatDate(new Date()),
                desc: dEl.value.trim() || "Quick entry",
                amount: qType === "exp" ? -a : a,
                main: "Uncategorized", sub: "Uncategorized",
                synced: false, syncRemarks: "new", created_at: now, updated_at: now
            };
            if (!heads["Uncategorized"]) heads["Uncategorized"] = [];
            if (!heads["Uncategorized"].includes("Uncategorized")) heads["Uncategorized"].push("Uncategorized");
            await saveEntry(entry);
            saveUserHeads(); updateAllDropdowns();
            aEl.value = ""; dEl.value = "";
            loadSaved(); calcTotal();
            if (typeof showToast === "function") showToast("✅ Saved as Uncategorized. Fix the category later (Review).", 3000);
            refreshReview();
            aEl.focus();
        } catch (e) {
            console.error("Quick entry error:", e);
            alert("Could not save quick entry: " + e.message);
        }
    };
    window.quickFullForm = function () {
        const a = parseFloat(document.getElementById("qcAmount").value), d = document.getElementById("qcDesc").value.trim();
        showPage("entry");
        setTimeout(() => {
            const amt = document.getElementById("amount"), desc = document.getElementById("desc");
            if (amt && !isNaN(a)) amt.value = qType === "exp" ? -a : a;
            if (desc && d) desc.value = d;
        }, 80);
    };
    function refreshReview() {
        const btn = document.getElementById("qcReview");
        if (!btn || typeof getUserEntries !== "function") return;
        getUserEntries(list => {
            const n = (list || []).filter(e => e.main === "Uncategorized").length;
            btn.style.display = n ? "" : "none";
            btn.textContent = n ? `📌 ${n} to categorize · Review` : "";
        });
    }
    window.quickReview = function () {
        showPage("ledger");
        setTimeout(() => {
            const m = document.getElementById("ledgerMain");
            if (m) { m.value = "Uncategorized"; if (typeof updateLedgerSubheads === "function") updateLedgerSubheads(); }
            if (typeof loadLedger === "function") loadLedger();
        }, 120);
    };
    const _showPage = window.showPage;
    window.showPage = function (id) {
        _showPage.apply(this, arguments);
        if (id === "home") setTimeout(refreshReview, 200);
    };

    // ---------- Balance graph styles ----------
    const col = i => `var(--ad-c${(i % 5) + 1})`;
    const fm = n => (typeof fmtMoney === "function" ? fmtMoney(n) : Number(n).toFixed(0));
    const short = n => n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? Math.round(n / 1e3) + "k" : String(Math.round(n));
    function prep(f) {
        const cm = {}, mm = {};
        f.forEach(e => {
            const c = e.main || "(none)";
            cm[c] = cm[c] || { inc: 0, exp: 0 };
            const k = typeof monthKeyOf === "function" ? monthKeyOf(e.date) : "";
            if (k) { mm[k] = mm[k] || { inc: 0, exp: 0 }; }
            if (e.amount > 0) { cm[c].inc += e.amount; if (k) mm[k].inc += e.amount; } else { cm[c].exp += -e.amount; if (k) mm[k].exp += -e.amount; }
        });
        let cats = Object.entries(cm).filter(([, v]) => v.exp > 0).sort((a, b) => b[1].exp - a[1].exp).map(([n, v]) => ({ n, v: v.exp }));
        if (cats.length > 5) { const rest = cats.slice(4).reduce((a, c) => a + c.v, 0); cats = cats.slice(0, 4).concat([{ n: "Other", v: rest }]); }
        const months = Object.keys(mm).sort().map(k => ({ k, l: typeof monthLabel === "function" ? monthLabel(k) : k, inc: mm[k].inc, exp: mm[k].exp }));
        const inc = f.filter(e => e.amount > 0).reduce((a, e) => a + e.amount, 0);
        const exp = Math.abs(f.filter(e => e.amount < 0).reduce((a, e) => a + e.amount, 0));
        return { cats, months, inc, exp };
    }
    const legend = cats => `<div class="bg-legend">${cats.map((c, i) => `<span><i style="background:${col(i)}"></i>${escHtml(c.n)} ${short(c.v)}</span>`).join("")}</div>`;
    const G = {
        11: d => { // donut
            const tot = d.cats.reduce((a, c) => a + c.v, 0), r = 46, C = 2 * Math.PI * r; let off = 0;
            const rings = d.cats.map((c, i) => { const L = c.v / tot * C; const s = `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${col(i)}" stroke-width="20" stroke-dasharray="${Math.max(L - 2, 0)} ${C - L + 2}" stroke-dashoffset="${-off}"/>`; off += L; return s; }).join("");
            return `<div style="display:flex;align-items:center;gap:14px;justify-content:center"><svg width="130" height="130" viewBox="0 0 120 120"><g transform="rotate(-90 60 60)">${rings}</g><text x="60" y="64" text-anchor="middle" font-size="13" font-weight="800" style="fill:var(--ad-tx)">${short(tot)}</text></svg>${legend(d.cats)}</div>`;
        },
        12: d => { // columns
            const ms = d.months.slice(-6), mx = Math.max(1, ...ms.flatMap(m => [m.inc, m.exp]));
            return `<div class="bg-cols">${ms.map(m => `<div class="bg-col"><div class="pair"><b style="height:${m.inc / mx * 100}%;background:var(--ad-ac)"></b><b style="height:${m.exp / mx * 100}%;background:var(--ad-warn)"></b></div><small>${escHtml(m.l)}</small></div>`).join("")}</div><div class="bg-legend"><span><i style="background:var(--ad-ac)"></i>Income</span><span><i style="background:var(--ad-warn)"></i>Expense</span></div>`;
        },
        13: d => { // area trend
            const ms = d.months.slice(-10); if (ms.length < 2) return G[12](d);
            const W = 300, H = 110, mx = Math.max(1, ...ms.flatMap(m => [m.inc, m.exp]));
            const pts = k => ms.map((m, i) => [6 + i * (W - 12) / (ms.length - 1), H - m[k] / mx * (H - 10) + 4]);
            const path = p => "M" + p.map(q => q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" L");
            const pi = pts("inc"), pe = pts("exp");
            return `<svg viewBox="0 0 ${W} ${H + 8}" width="100%" preserveAspectRatio="none" style="display:block"><path d="${path(pi)} L${W - 6},${H + 4} L6,${H + 4} Z" style="fill:var(--ad-ac);opacity:.18"/><path d="${path(pi)}" fill="none" stroke-width="2.5" stroke-linecap="round" style="stroke:var(--ad-ac)"/><path d="${path(pe)}" fill="none" stroke-width="2.5" stroke-linecap="round" style="stroke:var(--ad-warn)"/></svg><div class="bg-legend"><span><i style="background:var(--ad-ac)"></i>Income</span><span><i style="background:var(--ad-warn)"></i>Expense</span><span>${escHtml(ms[0].l)} to ${escHtml(ms[ms.length - 1].l)}</span></div>`;
        },
        14: d => { // stacked
            const tot = d.cats.reduce((a, c) => a + c.v, 0);
            return `<div class="bg-stack">${d.cats.map((c, i) => `<div style="width:${c.v / tot * 100}%;background:${col(i)}"></div>`).join("")}</div>${legend(d.cats)}`;
        },
        15: d => { // gauge
            const pct = d.inc > 0 ? Math.min(1, d.exp / d.inc) : (d.exp > 0 ? 1 : 0), r = 70, C = Math.PI * r;
            return `<div style="display:flex;justify-content:center"><svg width="220" height="120" viewBox="0 0 220 120"><path d="M40,100 A70,70 0 0 1 180,100" fill="none" stroke-width="16" stroke-linecap="round" style="stroke:var(--ad-sf)"/><path d="M40,100 A70,70 0 0 1 180,100" fill="none" stroke-width="16" stroke-linecap="round" stroke-dasharray="${C * pct} ${C}" style="stroke:var(--ad-ac)"/><text x="110" y="86" text-anchor="middle" font-size="26" font-weight="800" style="fill:var(--ad-tx)">${Math.round(pct * 100)}%</text><text x="110" y="106" text-anchor="middle" font-size="11" style="fill:var(--ad-mu)">of income spent</text></svg></div>`;
        },
        16: d => { // heatmap (category x last 3 months)
            const ms = d.months.slice(-3); if (!ms.length) return "";
            return "";
        },
        17: d => { // treemap
            const tot = d.cats.reduce((a, c) => a + c.v, 0), first = d.cats[0], rest = d.cats.slice(1);
            const rt = rest.reduce((a, c) => a + c.v, 0) || 1;
            return `<div class="bg-tree"><div style="flex:${first.v / tot};background:${col(0)};color:var(--ad-on)"><b>${escHtml(first.n)}</b>${short(first.v)}</div><div style="flex:${rt / tot};display:flex;flex-direction:column;gap:3px;padding:0;background:transparent">${rest.map((c, i) => `<div style="flex:${c.v / rt};background:${col(i + 1)};color:#fff"><b>${escHtml(c.n)}</b>${short(c.v)}</div>`).join("")}</div></div>`;
        },
        19: d => { // net per month
            const ms = d.months.slice(-6), mx = Math.max(1, ...ms.map(m => Math.abs(m.inc - m.exp)));
            return `<div class="bg-cols">${ms.map(m => { const n = m.inc - m.exp; return `<div class="bg-col"><div class="pair"><b style="height:${Math.abs(n) / mx * 100}%;background:${n >= 0 ? "var(--ad-pos)" : "var(--ad-neg)"}"></b></div><small>${escHtml(m.l)}</small></div>`; }).join("")}</div><div class="bg-legend"><span><i style="background:var(--ad-pos)"></i>Saved</span><span><i style="background:var(--ad-neg)"></i>Overspent</span></div>`;
        }
    };
    // heatmap + sparklines need the raw rows, so they get the filtered entries too
    function heat(f, d) {
        const ms = d.months.slice(-3); if (!ms.length || !d.cats.length) return "";
        const keys = ms.map(m => m.k), names = d.cats.map(c => c.n);
        const cell = {};
        f.forEach(e => { if (e.amount >= 0) return; const k = monthKeyOf(e.date); let n = e.main || "(none)"; if (!names.includes(n)) n = "Other"; cell[n + "|" + k] = (cell[n + "|" + k] || 0) + -e.amount; });
        const mx = Math.max(1, ...Object.values(cell));
        return `<div class="bg-heat" style="grid-template-columns:70px repeat(${ms.length},1fr)"><span></span>${ms.map(m => `<span style="text-align:center">${escHtml(m.l)}</span>`).join("")}${names.map(n => `<span style="display:flex;align-items:center;font-weight:600">${escHtml(n)}</span>${keys.map(k => { const v = cell[n + "|" + k] || 0; const o = Math.round(v / mx * 100); return `<div style="background:color-mix(in srgb,var(--ad-ac) ${o}%,var(--ad-sf));color:${o > 55 ? "var(--ad-on)" : "var(--ad-tx)"}">${v ? short(v) : "·"}</div>`; }).join("")}`).join("")}</div>`;
    }
    function spark(f, d) {
        const ms = d.months.slice(-8); const names = d.cats.map(c => c.n);
        if (ms.length < 2) return G[14](d);
        return names.map((n, i) => {
            const vals = ms.map(m => f.filter(e => e.amount < 0 && monthKeyOf(e.date) === m.k && ((e.main || "(none)") === n || (n === "Other" && !names.includes(e.main || "(none)")))).reduce((a, e) => a - e.amount, 0));
            const mx = Math.max(1, ...vals), w = 110, h = 26;
            const p = "M" + vals.map((v, j) => (j * w / (vals.length - 1)).toFixed(1) + "," + (h - v / mx * h).toFixed(1)).join(" L");
            return `<div class="bg-spark"><span style="width:60px;font-weight:600">${escHtml(n)}</span><svg width="${w}" height="${h + 4}"><path d="${p}" fill="none" stroke-width="2" stroke-linecap="round" style="stroke:${col(i)}"/></svg><b>${short(d.cats[i].v)}</b></div>`;
        }).join("");
    }
    function renderBalGraph(f) {
        const box = document.getElementById("balGraph");
        if (!box) return;
        const s = current.b;
        if (s === 10) { box.innerHTML = ""; return; }
        const d = prep(f);
        if (!d.cats.length && s !== 19) { box.innerHTML = '<div class="bg-card bg-empty">Nothing to show for this period.</div>'; return; }
        let html = "";
        try { html = s === 16 ? heat(f, d) : s === 18 ? spark(f, d) : G[s](d); } catch (e) { console.error("Balance graph error:", e); }
        box.innerHTML = `<div class="bg-card">${html || '<div class="bg-empty">Not enough data for this style yet.</div>'}</div>`;
    }
    const _renderCategoryChart = window.renderCategoryChart;
    window.renderCategoryChart = function (f) {
        if (typeof _renderCategoryChart === "function") _renderCategoryChart(f);
        renderBalGraph(f || []);
    };
    window.AD_THEME = { apply, parseCode, THEMES, state: () => current };
})();

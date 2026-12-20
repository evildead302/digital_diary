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
        { id: 1, name: "Card + tiles", layout: "card", r: 18, nav: "bar", font: "'Segoe UI',Tahoma,sans-serif",
          day: T("#F3EFFB", "#ffffff", "#F6F3FD", "#241B3D", "#6B5F8A", "#E6DFF5", "#6D28D9"),
          night: T("#120E22", "#1C1633", "#261E45", "#EFEBFF", "#B1A6D6", "#33295A", "#A78BFA", NP, NN, NW) },
        { id: 2, name: "Balance Hero", layout: "hero", r: 10, nav: "bar", font: "'Segoe UI',Tahoma,sans-serif",
          day: T("#F7F4EC", "#ffffff", "#F2EEE2", "#1F1B12", "#6F664F", "#E3DCC8", "#B7791F"),
          night: T("#0F0E0B", "#1A1814", "#14120F", "#F3EEDD", "#A89F86", "#332E22", "#F5B301", NP, NN, NW) },
        { id: 3, name: "Diary page", layout: "diary", r: 4, nav: "bar", font: "Georgia,'Times New Roman',serif", dashed: true,
          day: T("#F6EFE3", "#FBF6EC", "#F1E8D6", "#2B2118", "#6A5A4A", "#CDBFA8", "#9A2E1F", "#2B6B3F", "#9A2E1F", "#B45309"),
          night: T("#1C1712", "#261F18", "#2E261D", "#EFE4D0", "#AFA088", "#4A3F31", "#E27D60", "#7FC79A", "#F08A72", "#F0B35A") },
        { id: 4, name: "Chat stream", layout: "chat", r: 14, nav: "bar", font: "'Segoe UI',Tahoma,sans-serif",
          day: T("#EAF5F3", "#ffffff", "#F2FAF8", "#0B2B28", "#4B7370", "#CFE5E1", "#0F9D8A"),
          night: T("#071816", "#0E2623", "#0A1E1B", "#DDF5F1", "#86B5AF", "#1B3C38", "#2DD4BF", NP, NN, NW) },
        { id: 5, name: "Receipt", layout: "receipt", r: 0, nav: "bar", font: "'Courier New',ui-monospace,monospace", mono: true,
          day: T("#ffffff", "#ffffff", "#F2F2F2", "#000000", "#444444", "#555555", "#000000", "#000000", "#000000", "#000000"),
          night: T("#000000", "#000000", "#111111", "#ffffff", "#BBBBBB", "#BBBBBB", "#ffffff", "#ffffff", "#ffffff", "#ffffff") },
        { id: 6, name: "Bank app", layout: "bank", r: 16, nav: "bar", font: "'Segoe UI',Tahoma,sans-serif",
          day: T("#EEF4EF", "#ffffff", "#F4F8F4", "#10261A", "#4E6B58", "#D3E4D7", "#166534"),
          night: T("#08140D", "#0F2418", "#0B1B12", "#E3F4E8", "#8DB59A", "#1D3A29", "#4ADE80", "#4ADE80", NN, NW) },
        { id: 7, name: "Glow orb", layout: "orb", r: 18, nav: "glass", font: "'Segoe UI',Tahoma,sans-serif", glass: true,
          day: T("linear-gradient(160deg,#FED7AA,#FBCFE8 55%,#DDD6FE)", "rgba(255,255,255,.6)", "rgba(255,255,255,.55)", "#4A1230", "#7A3A5A", "rgba(255,255,255,.85)", "#DB2777"),
          night: T("linear-gradient(160deg,#3B0A2E,#6B1245 45%,#1F1147)", "rgba(255,255,255,.12)", "rgba(0,0,0,.25)", "#ffffff", "#F5C2DD", "rgba(255,255,255,.28)", "#F472B6", "#9FF5DD", "#FFB3D1", "#FFE08A") },
        { id: 8, name: "Quick entry first", layout: "qfirst", r: 24, nav: "bar", font: "'Segoe UI',Tahoma,sans-serif",
          day: T("#FFF4EC", "#ffffff", "#FFF4EC", "#3A1F14", "#8A6A5A", "#F3DFD2", "#EA580C"),
          night: T("#1E1410", "#2B1D17", "#33231B", "#FBEDE4", "#C9A998", "#3E2B22", "#FF8A4C", NP, NN, NW) },
        { id: 9, name: "Dashboard tiles", layout: "dash", r: 16, nav: "bar", font: "'Segoe UI',Tahoma,sans-serif",
          day: T("#F4F4F5", "#ffffff", "#EEEEF0", "#18181B", "#63636B", "#DEDEE2", "#3F3F46"),
          night: T("#0C0C0E", "#18181B", "#121214", "#FAFAFA", "#A1A1AA", "#2E2E33", "#A3E635", "#A3E635", NN, NW) },
        { id: 10, name: "Timeline", layout: "timeline", r: 10, nav: "bar", font: "'Segoe UI',Tahoma,sans-serif",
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

/* ---- Home (drawn by themes.js, 10 layouts) ---- */
${P}#home.page{background:transparent !important;border:0 !important;box-shadow:none !important}
#homeV{text-align:left;color:var(--ad-tx);padding-bottom:150px}
#homeV button{font-family:inherit}
.hv-box{background:var(--ad-sf);border:1px solid var(--ad-bd);border-radius:var(--ad-r);padding:12px;margin-bottom:11px}
.hv-box>b{font-size:.9rem;display:block;margin-bottom:4px}
.hv-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 0;border-bottom:1px solid var(--ad-bd)}
.hv-row:last-child{border-bottom:0}
.hv-rd{display:flex;flex-direction:column;min-width:0}
.hv-rd b{font-size:.88rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hv-rd small{font-size:.7rem;color:var(--ad-mu)}
.hv-amt{font-weight:800;font-size:.88rem;white-space:nowrap}
.hv-amt.pos{color:var(--ad-pos)}.hv-amt.neg{color:var(--ad-neg)}
.hv-btn{display:flex;align-items:center;justify-content:center;gap:6px;border:1px solid var(--ad-bd);background:var(--ad-sf);color:var(--ad-tx);border-radius:calc(var(--ad-r) * .7);padding:12px 8px;font-weight:700;font-size:.8rem;cursor:pointer;text-align:center}
.hv-btn.pri{background:var(--ad-ac);color:var(--ad-on);border-color:var(--ad-ac)}
.hv-go{flex:none;width:46px;height:44px;border:0;border-radius:calc(var(--ad-r) * .6);background:var(--ad-ac);color:var(--ad-on);display:flex;align-items:center;justify-content:center;cursor:pointer}
.hv-qrow,.hv-line{display:flex;gap:8px}
.hv-qrow input,.hv-line input{height:44px;padding:0 12px;font-size:1rem;min-width:0}
.hv-qrow input:first-child{width:34%;font-weight:700}
.hv-qrow input:nth-child(2),.hv-line input{flex:1;width:auto}
.hv-seg{display:flex;gap:6px;margin-top:8px}
.hv-seg button{flex:1;height:32px;border-radius:calc(var(--ad-r) * .5);border:1px solid var(--ad-bd);background:var(--ad-sf2);color:var(--ad-mu);font-weight:700;font-size:.8rem;cursor:pointer}
.hv-seg button.on{background:var(--ad-acsoft);color:var(--ad-tx);border-color:var(--ad-ac)}
.hv-foot{display:flex;justify-content:space-between;gap:8px;margin-top:6px}
.hv-link{background:transparent;border:0;color:var(--ad-ac);font-weight:700;font-size:.78rem;cursor:pointer;padding:2px 0}
.hv-meta{font-size:.75rem;color:var(--ad-mu)}
.hv-chips{display:flex;gap:6px;overflow-x:auto;padding:2px 0}
.hv-chip{flex:none;border:1px solid var(--ad-bd);background:var(--ad-sf);color:var(--ad-tx);border-radius:99px;padding:7px 13px;font-weight:700;font-size:.78rem;cursor:pointer;display:flex;align-items:center;gap:5px}
.hv-fixed{position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:900;max-width:560px;margin:0 auto}

/* 1 card */
.hv-herocard{border-radius:calc(var(--ad-r) + 6px);padding:18px;background:linear-gradient(135deg,var(--ad-ac),var(--ad-ac2));color:var(--ad-on);margin-bottom:11px}
.hv-herocard small{opacity:.92;font-size:.78rem}
.hv-herocard .big{font-size:1.9rem;font-weight:800;display:block;margin:2px 0 4px;letter-spacing:-.5px}
.hv-herocard span{font-size:.75rem;opacity:.9}
.hv-t3{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:11px}
.hv-t3 .hv-btn{flex-direction:column;height:76px}
.hv-t3 .hv-btn svg{color:var(--ad-ac)}
.hv-t2{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:11px}

/* 2 hero */
.hv-hero2{min-height:calc(100vh - 250px);display:flex;flex-direction:column;padding:14px 6px 0}
.hv-hero2 small{letter-spacing:3px;font-size:.7rem;color:var(--ad-mu)}
.hv-giant{font-size:3.6rem;font-weight:300;line-height:1;margin-top:22px;color:var(--ad-ac);letter-spacing:-3px;word-break:break-all}
.hv-giant span{display:block;font-size:1.4rem;letter-spacing:0;color:var(--ad-mu);margin-top:4px}
.hv-hero2 .hv-meta{margin-top:30px;display:flex;gap:16px}
.hv-hero2 .hv-last{margin-top:auto;font-size:.75rem;color:var(--ad-mu);margin-bottom:8px;padding-top:30px}
.hv-hero2 .hv-line{height:54px;border-radius:27px;border:1px solid var(--ad-bd);background:var(--ad-sf);padding:0 6px 0 8px;align-items:center}
${P}.hv-hero2 .hv-line input{border:0 !important;background:transparent !important}
.hv-hero2 .hv-go{border-radius:50%;width:42px;height:42px}
.hv-dock{position:fixed;left:34px;right:34px;bottom:calc(88px + env(safe-area-inset-bottom));height:56px;border-radius:28px;background:var(--ad-sf);border:1px solid var(--ad-bd);display:flex;justify-content:space-around;align-items:center;z-index:900;max-width:480px;margin:0 auto}
.hv-dock button{background:transparent;border:0;color:var(--ad-mu);width:44px;height:44px;display:flex;align-items:center;justify-content:center;cursor:pointer}
.hv-dock button.pri{color:var(--ad-ac)}

/* 3 diary */
.hv-diary{position:relative;padding:6px 0 0 34px;font-family:var(--ad-font)}
.hv-diary:before{content:"";position:absolute;left:12px;top:-30px;bottom:-400px;border-left:2px solid var(--ad-neg);opacity:.5}
.hv-diary .d{font-size:.75rem;color:var(--ad-mu)}
.hv-diary h2{margin:2px 0 12px;font-size:1.6rem}
.hv-carry{display:flex;justify-content:space-between;border-bottom:3px double var(--ad-tx);padding-bottom:6px;font-style:italic}
.hv-diary .hv-row{padding:11px 2px;font-size:1rem}
.hv-diary .hv-newline{display:flex;gap:4px;padding-right:0;border-bottom:2px solid var(--ad-tx);padding:6px 2px;margin-top:10px;align-items:center}
${P}.hv-diary .hv-newline input{border:0 !important;background:transparent !important;border-radius:0 !important;padding:0 4px;height:36px;font-family:inherit;font-size:1rem}
${P}.hv-diary .hv-newline input:first-child{width:80px;border-right:1px solid var(--ad-bd) !important}
.hv-diary .hv-newline button.hv-go{background:transparent;color:var(--ad-ac);width:30px;height:36px}
.hv-diary .hv-newline input:nth-child(2){flex:1;min-width:0}
.hv-ulinks{display:flex;flex-wrap:wrap;gap:6px 20px;margin-top:20px}
.hv-ulinks button{background:transparent;border:0;color:var(--ad-ac);text-decoration:underline;font-size:.95rem;cursor:pointer;font-family:inherit;padding:0}

/* 4 chat */
.hv-chat{margin:-1.2rem -1.2rem 0}
.hv-chathead{background:var(--ad-ac);color:var(--ad-on);padding:20px 20px 12px}
.hv-chathead small{opacity:.8;font-size:.72rem}
.hv-chathead .big{font-size:1.6rem;font-weight:800;display:block}
.hv-chathead .hv-chips{margin-top:8px}
.hv-chathead .hv-chip{background:rgba(255,255,255,.18);border-color:transparent;color:var(--ad-on)}
.hv-stream{padding:14px 14px 0;display:flex;flex-direction:column;gap:9px}
.hv-hint{align-self:center;font-size:.72rem;color:var(--ad-mu);text-align:center}
.hv-bub{align-self:flex-end;max-width:76%;background:var(--ad-ac);color:var(--ad-on);border-radius:18px 18px 4px 18px;padding:9px 13px;font-size:.9rem}
.hv-bub.inc{background:var(--ad-pos);color:#fff}
.hv-bub small{display:block;font-size:.65rem;opacity:.85;margin-top:2px}
.hv-chatbar{padding:8px 12px;background:var(--ad-bg);border-top:1px solid var(--ad-bd)}
${P}.hv-chatbar .hv-line input{border-radius:23px !important;height:46px;background:var(--ad-sf) !important}
.hv-chatbar .hv-go{border-radius:50%;width:46px;height:46px}

/* 5 receipt */
.hv-rcpt{background:var(--ad-sf);border:3px solid var(--ad-tx);padding:16px 14px;font-family:'Courier New',ui-monospace,monospace;margin-bottom:14px}
.hv-rcpt .c{text-align:center}.hv-rcpt .c b{letter-spacing:2px}
.hv-rcpt .c small{display:block;font-size:.7rem;color:var(--ad-mu)}
.hv-dash{border-top:2px dashed var(--ad-tx);margin:10px 0}
.hv-rl{display:flex;justify-content:space-between;font-size:.85rem;padding:1px 0}
.hv-rl span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:62%}
.hv-rl.tot{font-weight:900;font-size:1.05rem}
${P}.hv-rcpt .hv-qrow input{border:2px solid var(--ad-tx) !important;border-radius:0 !important;height:38px;font-family:inherit}
.hv-rcpt .hv-go{border-radius:0;height:38px;width:auto;padding:0 12px;font-weight:900;border:2px solid var(--ad-tx);background:var(--ad-tx);color:var(--ad-bg);font-family:inherit}
.hv-rcpt .hv-seg button{border:2px solid var(--ad-tx);border-radius:0;height:28px;font-family:inherit}
.hv-rbtn{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.hv-rbtn .hv-btn{border:2px solid var(--ad-tx);border-radius:0;font-family:'Courier New',monospace;font-weight:900;letter-spacing:.5px;background:var(--ad-sf)}
.hv-rbtn .hv-btn.pri{grid-column:span 2;background:var(--ad-tx);color:var(--ad-bg)}

/* 6 bank */
.hv-bank{margin:-1.2rem -1.2rem 0}
.hv-bankhead{background:var(--ad-ac);color:var(--ad-on);padding:22px 22px 54px;border-radius:0 0 36px 36px}
.hv-bankhead .top{display:flex;justify-content:space-between;font-size:.75rem;opacity:.85}
.hv-bankhead small{display:block;margin-top:18px;opacity:.85;font-size:.8rem}
.hv-bankhead .big{font-size:2rem;font-weight:800}
.hv-circ{margin:-34px 16px 0;background:var(--ad-sf);border-radius:22px;padding:14px 8px;display:flex;justify-content:space-around;box-shadow:0 8px 20px rgba(0,0,0,.13);position:relative}
.hv-circ button{background:transparent;border:0;display:flex;flex-direction:column;align-items:center;gap:6px;font-size:.68rem;font-weight:700;color:var(--ad-tx);cursor:pointer}
.hv-circ button span{width:48px;height:48px;border-radius:50%;background:var(--ad-acsoft);color:var(--ad-ac);display:flex;align-items:center;justify-content:center}
.hv-bank .list{padding:14px 20px}
.hv-bank .list>b{font-size:.9rem}
.hv-ini{width:36px;height:36px;border-radius:12px;background:var(--ad-acsoft);color:var(--ad-ac);display:flex;align-items:center;justify-content:center;font-weight:800;flex:none}
.hv-bank .hv-row{justify-content:flex-start}.hv-bank .hv-row .hv-rd{flex:1}
.hv-fab{position:fixed;right:20px;bottom:calc(92px + env(safe-area-inset-bottom));height:52px;border-radius:26px;background:var(--ad-ac);color:var(--ad-on);border:0;padding:0 18px;display:flex;align-items:center;gap:8px;font-weight:800;box-shadow:0 8px 20px rgba(0,0,0,.25);z-index:900;cursor:pointer}
.hv-sheet{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:3000;display:none;align-items:flex-end}
.hv-sheet.open{display:flex}
.hv-sheet>div{background:var(--ad-solid,#fff);color:var(--ad-tx);width:100%;max-width:560px;margin:0 auto;border-radius:22px 22px 0 0;padding:16px 16px calc(20px + env(safe-area-inset-bottom))}
.hv-sheet h3{margin:0 0 10px}

/* 7 orb */
.hv-orbwrap{display:flex;flex-direction:column;align-items:center;gap:14px;padding-top:6px}
.hv-orb{width:230px;height:230px;border-radius:50%;background:var(--ad-sf);border:1px solid var(--ad-bd);display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:0 0 0 10px var(--ad-acsoft),0 0 60px var(--ad-acsoft)}
.hv-orb small{font-size:.75rem;color:var(--ad-mu)}
.hv-orb .big{font-size:1.9rem;font-weight:800;margin:4px 0;color:var(--ad-tx)}
.hv-orb .p{font-size:.72rem;color:var(--ad-ac);margin-top:8px;font-weight:700}
.hv-orbs{display:flex;gap:14px}
.hv-orbs button{background:transparent;border:0;display:flex;flex-direction:column;align-items:center;gap:5px;font-size:.66rem;font-weight:700;color:var(--ad-tx);cursor:pointer}
.hv-orbs button span{width:50px;height:50px;border-radius:50%;background:var(--ad-sf);border:1px solid var(--ad-bd);display:flex;align-items:center;justify-content:center}
.hv-orbwrap .hv-box{width:100%}

/* 8 quick first */
.hv-qf8 .top{display:flex;justify-content:space-between;align-items:center;font-size:.75rem;color:var(--ad-mu);margin-bottom:12px}
.hv-qf8 .top b{font-size:.95rem;color:var(--ad-tx)}
.hv-qf8 .lbl{font-size:.75rem;font-weight:800;color:var(--ad-ac);letter-spacing:1px;margin-bottom:6px}
.hv-bigcard{background:var(--ad-sf);border:1px solid var(--ad-bd);border-radius:calc(var(--ad-r) + 4px);padding:16px;box-shadow:0 6px 22px rgba(0,0,0,.08)}
${P}.hv-bigcard input#qcAmount{width:100% !important;font-size:2.6rem !important;font-weight:800;height:64px !important;border:0 !important;border-bottom:3px solid var(--ad-ac) !important;border-radius:0 !important;background:transparent !important;padding:0 !important}
${P}.hv-bigcard input#qcDesc{margin-top:12px;height:48px !important;width:100%}
.hv-bigcard .hv-seg button{height:44px;font-size:.9rem}
.hv-bigcard .hv-save{width:100%;height:56px;border-radius:calc(var(--ad-r) + 4px);background:var(--ad-ac);color:var(--ad-on);border:0;font-weight:800;font-size:1.05rem;margin-top:12px;cursor:pointer}
.hv-qf8 .links{display:flex;justify-content:space-around;margin:14px 0}

/* 9 dashboard */
.hv-dashgrid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.hv-tile{background:var(--ad-sf);border:1px solid var(--ad-bd);border-radius:calc(var(--ad-r) + 4px);padding:14px;display:flex;flex-direction:column;justify-content:space-between;min-height:96px;color:var(--ad-tx);text-align:left;cursor:pointer}
.hv-tile small{font-size:.72rem;color:var(--ad-mu)}
.hv-tile b{font-size:1.5rem}
.hv-tile.dark{background:var(--ad-tx);color:var(--ad-bg);grid-column:span 2}
.hv-tile.dark small{color:var(--ad-bg);opacity:.7}
.hv-tile.dark b{font-size:1.8rem;color:var(--ad-bg)}
.hv-tile.acc{background:var(--ad-ac);color:var(--ad-on);min-height:130px;border-color:var(--ad-ac)}
.hv-tile.span2{grid-column:span 2;cursor:default}
.hv-tile .mini{display:flex;gap:8px}
.hv-tile .mini button{flex:1;height:34px;border-radius:10px;border:1px solid var(--ad-bd);background:var(--ad-sf2);color:var(--ad-tx);font-weight:700;font-size:.75rem;cursor:pointer}

/* 10 timeline */
.hv-tl{margin:-1.2rem -1.2rem 0}
.hv-tlhead{position:sticky;top:0;z-index:50;background:var(--ad-sf);border-bottom:1px solid var(--ad-bd);padding:14px 16px 8px}
.hv-tlhead .row{display:flex;justify-content:space-between;align-items:center}
.hv-tlhead small{font-size:.7rem;color:var(--ad-mu)}
.hv-tlhead b{font-size:1.2rem}
.hv-pend{background:var(--ad-acsoft);color:var(--ad-ac);border-radius:99px;padding:4px 11px;font-size:.72rem;font-weight:800}
.hv-tlhead .hv-chips{margin-top:8px}
.hv-tlbody{padding:0 14px}
.hv-day{font-size:.7rem;font-weight:800;color:var(--ad-ac);letter-spacing:1px;margin:14px 0 5px}
.hv-tlrow{display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--ad-sf);border:1px solid var(--ad-bd);border-left:4px solid var(--ad-ac);border-radius:12px;padding:9px 12px;margin-bottom:5px}
.hv-tlrow.inc{border-left-color:var(--ad-pos)}
.hv-tlbar{height:50px;border-radius:25px;background:var(--ad-tx);padding:0 6px 0 8px;align-items:center;box-shadow:0 8px 20px rgba(0,0,0,.25)}
${P}.hv-tlbar input{border:0 !important;background:transparent !important;color:var(--ad-bg) !important}
.hv-tlbar input::placeholder{color:var(--ad-bg);opacity:.8}
.hv-tlbar .hv-go{border-radius:50%;width:38px;height:38px}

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
    let homeReady = false;   // set true once the Home renderer below is defined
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
        b.dataset.home = th.layout; b.dataset.nav = th.nav; b.dataset.bal = String(state.b);
        b.dataset.dashed = th.dashed ? "1" : "0"; b.dataset.mono = th.mono ? "1" : "0"; b.dataset.glass = th.glass ? "1" : "0";
        const lbl = document.getElementById("themeLabel");
        if (lbl) lbl.textContent = dark ? "☀️ Light mode" : "🌙 Dark mode";
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta && solid(tok.bg)) meta.setAttribute("content", tok.bg);
        if (homeReady) renderHome();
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

    // ---------- Home data + quick entry ----------
    let qType = "exp";
    const hv = { total: 0, pending: 0, photos: 0, count: 0, uncat: 0, ents: [], deleted: 0 };
    const esc = v => (typeof escHtml === "function" ? escHtml(v) : String(v));
    const num = n => Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 0 });
    const num2 = n => Math.abs(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const MON3 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    function dayLabel(ds) {
        const d = parseDateString(ds), t = new Date();
        const a = new Date(d.getFullYear(), d.getMonth(), d.getDate()), b = new Date(t.getFullYear(), t.getMonth(), t.getDate());
        const diff = Math.round((b - a) / 86400000);
        return diff === 0 ? "Today" : diff === 1 ? "Yesterday" : `${a.getDate()} ${MON3[a.getMonth()]}`;
    }
    const P = {
        plus: '<path d="M12 5v14M5 12h14"/>', ledger: '<path d="M5 3h12a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
        search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>', up: '<path d="M12 19V5M5 12l7-7 7 7"/>', down: '<path d="M12 5v14M5 12l7 7 7-7"/>',
        pin: '<path d="M12 21s-6-5.2-6-10a6 6 0 0 1 12 0c0 4.800-6 10-6 10z"/><circle cx="12" cy="11" r="2"/>'
    };
    const ico = (n, s) => `<svg viewBox="0 0 24 24" width="${s || 20}" height="${s || 20}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${P[n]}</svg>`;
    const ACT = { add: "showPage('entry')", ledger: "showPage('ledger')", search: "quickSearch()", up: "syncWithCloud()", down: "syncFromCloud()" };
    const btn = (k, label, cls) => `<button type="button" class="hv-btn ${cls || ""}" onclick="${ACT[k]}">${k === "add" ? ico("plus", 18) : k === "ledger" ? ico("ledger", 18) : k === "search" ? ico("search", 18) : k === "up" ? ico("up", 18) : ico("down", 18)}${label}</button>`;
    const chip = (k, label) => `<button type="button" class="hv-chip" onclick="${ACT[k]}">${label}</button>`;
    const pendTxt = () => hv.pending > 0 ? `● ${hv.pending} pending sync${hv.photos ? " · " + hv.photos + " photo" + (hv.photos > 1 ? "s" : "") : ""}` : "✓ All synced";
    const row = e => `<div class="hv-row"><span class="hv-rd"><b>${esc(e.desc || "(no description)")}</b><small>${esc(e.main || "")}${e.sub && e.sub !== e.main ? " · " + esc(e.sub) : ""} · ${esc(dayLabel(e.date))}</small></span><span class="hv-amt ${e.amount < 0 ? "neg" : "pos"}">${e.amount < 0 ? "−" : "+"}${num(e.amount)}</span></div>`;
    const seg = () => `<div class="hv-seg"><button type="button" data-qt="exp" class="${qType === "exp" ? "on" : ""}" onclick="quickType('exp')">Expense</button><button type="button" data-qt="inc" class="${qType === "inc" ? "on" : ""}" onclick="quickType('inc')">Income</button></div>`;
    const review = () => hv.uncat ? `<button type="button" class="hv-link" onclick="quickReview()">📌 ${hv.uncat} to categorize · Review</button>` : "<span></span>";
    const qform = () => `<div class="hv-qrow"><input type="number" id="qcAmount" inputmode="decimal" placeholder="Amount" step="any"><input type="text" id="qcDesc" placeholder="What was it for?" maxlength="120" onkeydown="if(event.key==='Enter')quickEntrySave()"><button type="button" class="hv-go" onclick="quickEntrySave()" aria-label="Save quick entry">${ico("plus", 22)}</button></div>${seg()}<div class="hv-foot"><button type="button" class="hv-link" onclick="quickFullForm()">Full form</button>${review()}</div>`;
    const lineForm = ph => `<div class="hv-line"><input type="text" id="qcLine" placeholder="${ph}" maxlength="140" onkeydown="if(event.key==='Enter')quickLineSave()"><button type="button" class="hv-go" onclick="quickLineSave()" aria-label="Save">${ico("up", 20)}</button></div>`;
    const name = () => { const u = document.getElementById("userName"); return u ? u.textContent : ""; };

    const LAYOUTS = {
        card: () => `<div class="hv-herocard"><small>Total balance</small><span class="big">PKR ${hv.total < 0 ? "-" : ""}${num2(hv.total)}</span><span>${pendTxt()} · ${hv.count} entries</span></div>
            <div class="hv-t3">${btn("add", "Add")}${btn("ledger", "Ledger")}${btn("search", "Search")}</div>
            <div class="hv-t2">${btn("up", "Sync to cloud")}${btn("down", "From cloud")}</div>
            <div class="hv-box">${qform()}</div>
            <div class="hv-box"><b>Recent</b>${hv.ents.slice(0, 5).map(row).join("") || '<div class="hv-meta">No entries yet</div>'}</div>`,
        hero: () => `<div class="hv-hero2"><small>TOTAL BALANCE</small><div class="hv-giant">${hv.total < 0 ? "-" : ""}${num(Math.trunc(hv.total))}<span>.${num2(hv.total).split(".")[1]} PKR</span></div>
            <div class="hv-meta"><span>${pendTxt()}</span><span>${hv.count} entries</span></div>
            <div class="hv-last">${hv.ents[0] ? "Last entry · " + esc(hv.ents[0].desc || "") + " " + (hv.ents[0].amount < 0 ? "−" : "+") + num(hv.ents[0].amount) : "No entries yet"}${hv.uncat ? ` · <a onclick="quickReview()" style="color:var(--ad-ac)">${hv.uncat} to categorize</a>` : ""}</div>
            ${lineForm("250 tea  (use + for income)")}</div>
            <div class="hv-dock"><button class="pri" onclick="showPage('entry')" aria-label="Add">${ico("plus", 22)}</button><button onclick="showPage('ledger')" aria-label="Ledger">${ico("ledger", 22)}</button><button onclick="quickSearch()" aria-label="Search">${ico("search", 22)}</button><button onclick="syncWithCloud()" aria-label="Sync up">${ico("up", 22)}</button><button onclick="syncFromCloud()" aria-label="Sync down">${ico("down", 22)}</button></div>`,
        diary: () => `<div class="hv-diary"><div class="d">${new Date().toDateString()}</div><h2>Accounts Diary</h2>
            <div class="hv-carry"><span>Balance carried forward</span><b>${hv.total < 0 ? "-" : ""}${num2(hv.total)}</b></div>
            ${hv.ents.slice(0, 6).map(e => `<div class="hv-row"><span>${esc(e.desc || "(no description)")} <i class="hv-meta">(${esc(e.main || "")})</i></span><span class="hv-amt ${e.amount < 0 ? "neg" : "pos"}">${e.amount < 0 ? "−" : "+"}${num(e.amount)}</span></div>`).join("")}
            <div class="hv-newline"><input type="number" id="qcAmount" inputmode="decimal" placeholder="amount" step="any"><input type="text" id="qcDesc" placeholder="write a new line…" maxlength="120" onkeydown="if(event.key==='Enter')quickEntrySave()"><button type="button" class="hv-go" onclick="quickEntrySave()" aria-label="Save">↵</button></div>
            ${seg()}<div class="hv-foot"><button type="button" class="hv-link" onclick="quickFullForm()">Full form</button>${review()}</div>
            <div class="hv-meta" style="margin-top:8px">${pendTxt()} · ${hv.count} entries</div>
            <div class="hv-ulinks"><button onclick="showPage('entry')">Add entry</button><button onclick="showPage('ledger')">Ledger</button><button onclick="quickSearch()">Search</button><button onclick="syncWithCloud()">Sync up</button><button onclick="syncFromCloud()">Sync down</button></div></div>`,
        chat: () => `<div class="hv-chat"><div class="hv-chathead"><small>Balance · ${pendTxt()}</small><span class="big">PKR ${hv.total < 0 ? "-" : ""}${num2(hv.total)}</span><div class="hv-chips">${chip("add", "＋ Add")}${chip("ledger", "Ledger")}${chip("search", "Search")}${chip("up", "Sync ↑")}${chip("down", "Sync ↓")}</div></div>
            <div class="hv-stream"><div class="hv-hint">Type "250 tea" and send. Use + for income. Sort the category later.${hv.uncat ? ` <a onclick="quickReview()" style="color:var(--ad-ac);font-weight:700">${hv.uncat} to categorize</a>` : ""}</div>
            ${hv.ents.slice(0, 8).reverse().map(e => `<div class="hv-bub ${e.amount > 0 ? "inc" : ""}"><b>${e.amount < 0 ? "−" : "+"}${num(e.amount)}</b> ${esc(e.desc || "")}<small>${esc(e.main || "")} · ${esc(dayLabel(e.date))}</small></div>`).join("")}</div></div>
            <div class="hv-fixed hv-chatbar">${lineForm("amount and description…")}</div>`,
        receipt: () => `<div class="hv-rcpt"><div class="c"><b>ACCOUNTS DIARY</b><small>${new Date().toDateString()} · ${esc(name().split("@")[0])}</small></div><div class="hv-dash"></div>
            ${hv.ents.slice(0, 6).map(e => `<div class="hv-rl"><span>${esc(e.desc || "-")}</span><span>${e.amount < 0 ? "-" : "+"}${num(e.amount)}</span></div>`).join("") || '<div class="hv-rl"><span>NO ENTRIES</span></div>'}
            <div class="hv-dash"></div><div class="hv-rl tot"><span>BALANCE</span><span>${hv.total < 0 ? "-" : ""}${num2(hv.total)}</span></div><div class="hv-rl"><span>${hv.pending} PENDING SYNC</span><span>${hv.count} ENTRIES</span></div><div class="hv-dash"></div>
            <div class="hv-qrow"><input type="number" id="qcAmount" inputmode="decimal" placeholder="AMOUNT" step="any"><input type="text" id="qcDesc" placeholder="FOR" maxlength="120" onkeydown="if(event.key==='Enter')quickEntrySave()"><button type="button" class="hv-go" onclick="quickEntrySave()">SAVE</button></div>${seg()}<div class="hv-foot"><button type="button" class="hv-link" onclick="quickFullForm()">FULL FORM</button>${review()}</div></div>
            <div class="hv-rbtn"><button class="hv-btn pri" onclick="showPage('entry')">[ ADD ENTRY ]</button><button class="hv-btn" onclick="showPage('ledger')">[ LEDGER ]</button><button class="hv-btn" onclick="quickSearch()">[ SEARCH ]</button><button class="hv-btn" onclick="syncWithCloud()">[ SYNC UP ]</button><button class="hv-btn" onclick="syncFromCloud()">[ SYNC DOWN ]</button></div>`,
        bank: () => `<div class="hv-bank"><div class="hv-bankhead"><div class="top"><span>${esc(name())}</span><span>${pendTxt()}</span></div><small>Total balance</small><span class="big">PKR ${hv.total < 0 ? "-" : ""}${num2(hv.total)}</span></div>
            <div class="hv-circ"><button onclick="showPage('entry')"><span>${ico("plus", 22)}</span>Add</button><button onclick="showPage('ledger')"><span>${ico("ledger", 22)}</span>Ledger</button><button onclick="quickSearch()"><span>${ico("search", 22)}</span>Search</button><button onclick="syncWithCloud()"><span>${ico("up", 22)}</span>Sync</button><button onclick="syncFromCloud()"><span>${ico("down", 22)}</span>Restore</button></div>
            <div class="list"><b>Recent</b>${hv.ents.slice(0, 5).map(e => `<div class="hv-row"><span class="hv-ini">${esc((e.desc || "?").charAt(0).toUpperCase())}</span><span class="hv-rd"><b>${esc(e.desc || "(no description)")}</b><small>${esc(dayLabel(e.date))} · ${esc(e.main || "")}</small></span><span class="hv-amt ${e.amount < 0 ? "neg" : "pos"}">${e.amount < 0 ? "−" : "+"}${num(e.amount)}</span></div>`).join("")}</div></div>
            <button type="button" class="hv-fab" onclick="hvSheet(true)">${ico("plus", 20)} Quick entry</button>
            <div class="hv-sheet" id="hvSheet" onclick="if(event.target===this)hvSheet(false)"><div><h3>Quick entry</h3>${qform()}</div></div>`,
        orb: () => `<div class="hv-orbwrap"><div class="hv-meta">${esc(name())}</div><div class="hv-orb"><small>Total balance</small><span class="big">${hv.total < 0 ? "-" : ""}${num(Math.trunc(hv.total))}</span><small>.${num2(hv.total).split(".")[1]} PKR</small><span class="p">${pendTxt()}</span></div>
            <div class="hv-orbs"><button onclick="showPage('entry')"><span>${ico("plus", 22)}</span>Add</button><button onclick="showPage('ledger')"><span>${ico("ledger", 22)}</span>Ledger</button><button onclick="quickSearch()"><span>${ico("search", 22)}</span>Search</button><button onclick="syncWithCloud()"><span>${ico("up", 22)}</span>Sync</button><button onclick="syncFromCloud()"><span>${ico("down", 22)}</span>Restore</button></div>
            <div class="hv-box">${qform()}</div></div>`,
        qfirst: () => `<div class="hv-qf8"><div class="top"><span>Balance</span><b>PKR ${hv.total < 0 ? "-" : ""}${num2(hv.total)}</b></div><div class="lbl">QUICK ENTRY</div>
            <div class="hv-bigcard"><input type="number" id="qcAmount" inputmode="decimal" placeholder="0" step="any"><input type="text" id="qcDesc" placeholder="What was it for?  tea, fuel, lunch…" maxlength="120" onkeydown="if(event.key==='Enter')quickEntrySave()">${seg()}<button type="button" class="hv-save" onclick="quickEntrySave()">Save</button><div class="hv-foot"><button type="button" class="hv-link" onclick="quickFullForm()">Full form</button>${review()}</div></div>
            <div class="links"><button class="hv-link" onclick="showPage('entry')">＋ Add</button><button class="hv-link" onclick="showPage('ledger')">Ledger</button><button class="hv-link" onclick="quickSearch()">Search</button><button class="hv-link" onclick="syncWithCloud()">Sync ↑</button><button class="hv-link" onclick="syncFromCloud()">Sync ↓</button></div>
            <div class="hv-meta" style="margin-bottom:6px">${pendTxt()} · ${hv.count} entries</div><div class="hv-box">${hv.ents.slice(0, 3).map(row).join("")}</div></div>`,
        dash: () => `<div class="hv-dashgrid"><div class="hv-tile dark"><small>Total balance · ${pendTxt()}</small><b>PKR ${hv.total < 0 ? "-" : ""}${num2(hv.total)}</b></div>
            <button type="button" class="hv-tile acc" onclick="showPage('entry')">${ico("plus", 26)}<b style="font-size:1.1rem">Add entry</b><small style="color:inherit;opacity:.8">Full form</small></button>
            <button type="button" class="hv-tile" onclick="${hv.uncat ? "quickReview()" : "showPage('ledger')"}"><small>To categorize</small><b>${hv.uncat}</b><small style="color:var(--ad-ac);font-weight:700">${hv.uncat ? "Review →" : "All sorted"}</small></button>
            <div class="hv-tile"><small>Sync</small><b style="font-size:1rem">${hv.pending} pending</b><div class="mini"><button onclick="syncWithCloud()">${ico("up", 14)} up</button><button onclick="syncFromCloud()">${ico("down", 14)} down</button></div></div>
            <div class="hv-tile"><small>Browse</small><div class="mini" style="flex-direction:column"><button onclick="showPage('ledger')">Ledger</button><button onclick="quickSearch()">Search</button></div></div>
            <div class="hv-tile span2"><small>Quick entry</small>${qform()}</div></div>`,
        timeline: () => {
            let last = "", body = "";
            hv.ents.slice(0, 10).forEach(e => { const d = dayLabel(e.date); if (d !== last) { body += `<div class="hv-day">${esc(d.toUpperCase())}</div>`; last = d; } body += `<div class="hv-tlrow ${e.amount > 0 ? "inc" : ""}"><span class="hv-rd"><b>${esc(e.desc || "(no description)")}</b><small>${esc(e.main || "")}</small></span><span class="hv-amt ${e.amount < 0 ? "neg" : "pos"}">${e.amount < 0 ? "−" : "+"}${num(e.amount)}</span></div>`; });
            return `<div class="hv-tl"><div class="hv-tlhead"><div class="row"><div><small>Balance</small><br><b>PKR ${hv.total < 0 ? "-" : ""}${num2(hv.total)}</b></div><span class="hv-pend">${hv.pending > 0 ? hv.pending + " pending" : "✓ synced"}</span></div><div class="hv-chips">${chip("add", "＋ Add")}${chip("ledger", "Ledger")}${chip("search", "Search")}${chip("up", "Sync ↑")}${chip("down", "Sync ↓")}${hv.uncat ? `<button type="button" class="hv-chip" onclick="quickReview()">📌 ${hv.uncat} to categorize</button>` : ""}</div></div><div class="hv-tlbody">${body || '<div class="hv-meta" style="padding:20px">No entries yet</div>'}</div></div>
            <div class="hv-fixed hv-tlbar hv-line">${'<input type="text" id="qcLine" placeholder="Quick add: 250 tea" maxlength="140" onkeydown="if(event.key===\'Enter\')quickLineSave()"><button type="button" class="hv-go" onclick="quickLineSave()">' + ico("plus", 20) + "</button>"}</div>`;
        }
    };

    function renderHome() {
        const box = document.getElementById("homeV");
        if (!box) return;
        const keep = {}; ["qcAmount", "qcDesc", "qcLine"].forEach(id => { const e = document.getElementById(id); if (e) keep[id] = e.value; });
        const af = document.activeElement && document.activeElement.id;
        const sheetOpen = !!(document.getElementById("hvSheet") && document.getElementById("hvSheet").classList.contains("open"));
        try { box.innerHTML = (LAYOUTS[THEMES[current.t - 1].layout] || LAYOUTS.card)(); } catch (e) { console.error("Home render error:", e); return; }
        Object.keys(keep).forEach(id => { const e = document.getElementById(id); if (e) e.value = keep[id]; });
        if (sheetOpen) { const sh = document.getElementById("hvSheet"); if (sh) sh.classList.add("open"); }
        if (af && keep[af] !== undefined) { const e = document.getElementById(af); if (e) { e.focus(); } }
    }
    homeReady = true;
    renderHome();
    window.hvSheet = function (open) { const s = document.getElementById("hvSheet"); if (s) s.classList.toggle("open", !!open); if (open) setTimeout(() => { const a = document.getElementById("qcAmount"); if (a) a.focus(); }, 80); };

    // keep the Home data in sync with what app.js calculates
    const _loadRecent = window.loadRecentEntries;
    window.loadRecentEntries = function (entries) {
        try {
            const list = (entries || []).slice().sort((a, b) => parseDateString(b.date) - parseDateString(a.date));
            hv.ents = list; hv.count = list.length;
            hv.total = list.reduce((a, e) => a + e.amount, 0);
            hv.uncat = list.filter(e => e.main === "Uncategorized").length;
        } catch (e) { console.error(e); }
        renderHome();
    };
    const _updSync = window.updateSyncStatus;
    window.updateSyncStatus = function (entries) {
        const r = _updSync.apply(this, arguments);
        if (Array.isArray(entries)) {
            hv.pending = entries.filter(e => !e.synced || (e.syncRemarks && e.syncRemarks !== "synced")).length;
            hv.photos = typeof pendingProofIds !== "undefined" ? pendingProofIds.size : 0;
            renderHome();
        }
        return r;
    };

    window.quickType = function (t) {
        qType = t;
        document.querySelectorAll("[data-qt]").forEach(b => b.classList.toggle("on", b.dataset.qt === t));
    };
    async function saveQuick(a, desc, type) {
        try {
            const now = new Date().toISOString();
            const entry = {
                id: generateEntryId(), date: formatDate(new Date()), desc: desc || "Quick entry",
                amount: type === "exp" ? -a : a, main: "Uncategorized", sub: "Uncategorized",
                synced: false, syncRemarks: "new", created_at: now, updated_at: now
            };
            if (!heads["Uncategorized"]) heads["Uncategorized"] = [];
            if (!heads["Uncategorized"].includes("Uncategorized")) heads["Uncategorized"].push("Uncategorized");
            await saveEntry(entry);
            saveUserHeads(); updateAllDropdowns();
            loadSaved(); calcTotal();
            if (typeof showToast === "function") showToast("✅ Saved as Uncategorized. Fix the category later (Review).", 3000);
            return true;
        } catch (e) {
            console.error("Quick entry error:", e);
            alert("Could not save quick entry: " + e.message);
            return false;
        }
    }
    window.quickEntrySave = async function () {
        const aEl = document.getElementById("qcAmount"), dEl = document.getElementById("qcDesc");
        if (!aEl) return;
        const a = parseFloat(aEl.value);
        if (isNaN(a) || a <= 0) { aEl.focus(); if (typeof showToast === "function") showToast("Enter the amount", 2000); return; }
        if (await saveQuick(a, dEl ? dEl.value.trim() : "", qType)) {
            aEl.value = ""; if (dEl) dEl.value = "";
            hvSheet(false); const x = document.getElementById("qcAmount"); if (x) x.focus();
        }
    };
    // one line: "250 tea" = expense, "+5000 salary" = income
    function parseLine(t) {
        const m = /^\s*([+-])?\s*(\d[\d,]*\.?\d*|\.\d+)\s*(.*)$/.exec(t || "");
        if (!m) return null;
        const a = parseFloat(m[2].replace(/,/g, ""));
        if (isNaN(a) || a <= 0) return null;
        return { a, desc: m[3].trim(), type: m[1] === "+" ? "inc" : "exp" };
    }
    window.quickLineSave = async function () {
        const el = document.getElementById("qcLine");
        if (!el) return;
        const p = parseLine(el.value);
        if (!p) { el.focus(); if (typeof showToast === "function") showToast('Type the amount first, e.g. "250 tea"', 2500); return; }
        if (await saveQuick(p.a, p.desc, p.type)) { el.value = ""; el.focus(); }
    };
    window.quickFullForm = function () {
        let a = parseFloat((document.getElementById("qcAmount") || {}).value), d = ((document.getElementById("qcDesc") || {}).value || "").trim(), type = qType;
        const line = document.getElementById("qcLine");
        if (line && line.value) { const p = parseLine(line.value); if (p) { a = p.a; d = p.desc; type = p.type; } }
        hvSheet(false);
        showPage("entry");
        setTimeout(() => {
            const amt = document.getElementById("amount"), desc = document.getElementById("desc");
            if (amt && !isNaN(a)) amt.value = type === "exp" ? -a : a;
            if (desc && d) desc.value = d;
        }, 80);
    };
    window.quickReview = function () {
        hvSheet(false);
        showPage("ledger");
        setTimeout(() => {
            const m = document.getElementById("ledgerMain");
            if (m) { m.value = "Uncategorized"; if (typeof updateLedgerSubheads === "function") updateLedgerSubheads(); }
            if (typeof loadLedger === "function") loadLedger();
        }, 120);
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

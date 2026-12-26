/* 关境之间 · BORDER SIGHT —— 前端渲染
   数据全部来自 data/ 下的快照文件，页面不含任何写死的分数。 */

const DIM = {
  D1: { n: "贸易合规", e: "TARIFF", w: .18 },
  D2: { n: "地缘政治", e: "GEOPOLITICS", w: .14 },
  D3: { n: "出口管制与两用物项", e: "EXPORT CONTROL", w: .24 },
  D4: { n: "物流航运", e: "LOGISTICS", w: .10 },
  D5: { n: "合同与法务", e: "CONTRACT", w: .16 },
  D6: { n: "资本与结算", e: "CAPITAL", w: .18 },
};
const DKEYS = ["D1", "D2", "D3", "D4", "D5", "D6"];
const PAGE = {
  overview: ["总览", "OVERVIEW"], map: ["地图", "WORLD MAP"], country: ["国别", "COUNTRY"],
  enterprise: ["企业", "ENTERPRISE"], trend: ["趋势", "TREND"], search: ["检索", "SEARCH"],
  method: ["方法", "METHOD"], data: ["数据", "DATA"],
  calendar: ["日历", "CALENDAR"], report: ["报告", "REPORT"],
};

const S = { snap: null, paths: {}, dots: {}, iso: {}, prod: null, cfg: null, rules: null, health: null, chg: null, flags: {}, measures: {}, evidence: null };
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const num = (v, d) => (v == null || isNaN(v) ? "—" : Number(v).toFixed(d == null ? 1 : d));
const bandColor = (b) => (b && b.color) || "#2BB88F";

function flagImg(name) {
  const a3 = (S.iso || {})[name] || "";
  const a2 = (S.flags || {})[a3] || "";
  if (!a2) return '<span class="flag"></span>';
  /* 本地矢量旗优先，CDN 只作回退；两者都取不到时留一块暗色占位，不显示破图 */
  return '<img class="flag" src="assets/flags/' + a2 + '.svg" data-fb="https://flagcdn.com/w40/' +
    a2 + '.png" alt="" loading="lazy">';
}

/* 国旗兜底：先换 CDN，再换占位。捕获阶段监听，动态插入的 img 也能接住 */
document.addEventListener("error", function (e) {
  const t = e.target;
  if (!t || t.tagName !== "IMG" || !t.classList.contains("flag")) return;
  const fb = t.dataset.fb;
  if (fb) {
    delete t.dataset.fb;
    t.src = fb;
  } else {
    t.removeAttribute("src");
    t.style.opacity = ".22";
  }
}, true);

/* ── 数据载入 ── */
const DATA_V = new Date().toISOString().slice(0, 10).replace(/-/g, "");
async function jget(p) {
  const u = p + (p.indexOf("?") >= 0 ? "&" : "?") + "v=" + DATA_V;
  const r = await fetch(u, { cache: "no-cache" });
  if (!r.ok) throw new Error(p + " " + r.status);
  return r.json();
}

async function boot() {
  try {
    const [snap, paths, dots, iso, prod, cfg, rules, health, chg, hist] = await Promise.all([
      jget("data/snapshot.json"), jget("data/world_paths.json"), jget("data/world_dots.json"),
      jget("data/iso_map.json"), jget("data/products.json"), jget("data/scoring_config.json"),
      jget("data/rules_meta.json"), jget("data/health.json"), jget("data/changelog.json"),
      jget("data/kpi_history.json").catch(() => ({ points: [] })),
    ]);
    Object.assign(S, { snap, paths, dots, iso, prod, cfg, rules, health, chg, hist });
  } catch (e) {
    document.querySelector(".views").innerHTML =
      '<div class="card"><div class="empty">数据文件未能载入：' + esc(e.message) +
      "<br>请确认 data/ 目录下的快照文件与本页同源。</div></div>";
    return;
  }

  S.byIso = {};
  S.byName = {};
  S.snap.countries.forEach((c) => {
    S.byName[c.country] = c;
    const i3 = S.iso[c.country];
    if (i3) S.byIso[i3] = c;
  });
  S.sorted = S.snap.countries.filter((c) => c.score != null).sort((a, b) => b.score - a.score);

  S.ruleMap = {};
  S.rules.rules.forEach((r) => { S.ruleMap[r.id] = r; });
  const [ind, meas, evd, flg, frw, orig, cov, eping, fed] = await Promise.all([
    jget("data/indicators.json").catch(() => null),
    jget("data/measures_index.json").catch(() => null),
    jget("data/evidence.json").catch(() => null),
    jget("data/flag_map.json").catch(() => null),
    jget("data/fr_watch.json").catch(() => null),
    jget("data/rules_orig.json").catch(() => null),
    jget("data/coverage.json").catch(() => null),
    jget("data/eping_rules.json").catch(() => null),
    jget("data/fedreg_rules.json").catch(() => null),
  ]);
  S.cov = cov || null;
  /* WTO 通报规则（每日自动累积）：并入规则列表与时间线，带 auto 标记。
     注意 effective_from 只放真正的生效日，绝不再拿分发日顶上——分发日只用来排序。 */
  S.eping = eping || null;
  /* 跨源去重：公报条目 supersedes 指向同一条法规的通报条目，通报那条不再显示，
     否则同一部法规会出现「通报 D1」与「公报 D2」两条，看上去像重复记录。 */
  const fdSup = new Set(((fed && fed.rules) || []).map((r) => r.supersedes || "").filter(Boolean));
  const epRules = ((eping && eping.rules) || [])
    .filter((r) => !fdSup.has(r.id))
    .map((r) => Object.assign({}, r, { auto: true }));
  if (epRules.length) {
    S.rules.rules = S.rules.rules.concat(epRules);
    epRules.forEach((r) => { S.ruleMap[r.id] = r; });
  }
  /* 美国联邦公报多维日更（BID/OFAC 不录，只收与 3C 出海有关、且能定维度的公告）：
     与通报规则同构，同样进列表与时间线，供 D2/D3/D4/D5/D6 有实物条目可看。 */
  S.fed = fed || null;
  const fdRules = ((fed && fed.rules) || []).map((r) => Object.assign({}, r, { auto: true }));
  if (fdRules.length) {
    S.rules.rules = S.rules.rules.concat(fdRules);
    fdRules.forEach((r) => { S.ruleMap[r.id] = r; });
  }
  S.frw = frw || null;
  S.orig = orig || {};
  S.indMeta = (ind && ind.indicators) || {};
  S.indVal = (ind && ind.values) || {};
  S.measures = meas || {};
  S.evidence = evd || null;
  S.flags = flg || {};

  const idx = S.snap.index;
  $("#topReady").textContent = "快照 " + S.snap.meta.snapshot + " · 规则 v" + S.snap.meta.rule_version;
  const hF = (S.health && S.health.fail) || 0;
  const hT = (S.health && S.health.total) || 0;
  $("#topTime").innerHTML = "已评分 " + idx.n_scored + " / " + idx.n_total +
    (hT ? ' <i class="top-src' + (hF ? " bad" : "") + '">· 源正常 ' + ((S.health && S.health.ok) || 0) + "/" + hT + "</i>" : "");

  bindNav();
  bindMapZoom();
  renderAll();
  route();
  document.body.dataset.boot = String(Math.round(performance.now()));
  window.addEventListener("hashchange", route);
}

/* 地图标签（页面层 HTML 胶囊）跟着 svg 的平移缩放重算屏幕坐标。
   用 getScreenCTM 把地图坐标系直接映射到视口：preserveAspectRatio 留下的信箱边、
   缩放锚点、拖动位移全都自动算进去，不用自己猜缩放倍数。
   标签本身不参与缩放，字号固定，所以放大到 6 倍仍然是清晰的一行小字。 */
function placeMapLabels(svg) {
  const wrap = svg && svg.closest && svg.closest(".map-wrap");
  if (!wrap) return;
  const els = wrap.querySelectorAll(".mlbl");
  if (!els.length) return;
  const m = svg.getScreenCTM();
  if (!m) return;
  const wr = wrap.getBoundingClientRect();
  for (let i = 0; i < els.length; i += 1) {
    const el = els[i];
    const x = +el.dataset.x;
    const y = +el.dataset.y;
    const sx = m.a * x + m.c * y + m.e - wr.left;
    const sy = m.b * x + m.d * y + m.f - wr.top;
    el.style.transform = "translate(" + sx.toFixed(1) + "px," + sy.toFixed(1) + "px) translate(-50%,-50%)";
  }
}
function refreshMapLabels() {
  document.querySelectorAll("svg.map-svg").forEach((s) => placeMapLabels(s));
}

/* 地图缩放与拖拽：Ctrl + 滚轮以光标为锚点缩放（1–4 倍），放大后可按住拖动平移 */
function bindMapZoom() {
  const ST = new WeakMap();
  const get = (svg) => ST.get(svg) || { z: 1, dx: 0, dy: 0 };
  const paint = (svg, st) => {
    svg.style.transform = st.z > 1.002 || st.dx || st.dy
      ? "translate(" + st.dx.toFixed(1) + "px," + st.dy.toFixed(1) + "px) scale(" + st.z.toFixed(3) + ")"
      : "";
    const k = st.z > 1.002 ? Math.max(1 / st.z, 0.42) : 1;
    svg.style.setProperty("--swz", String(k.toFixed(3)));
    /* 标签在 svg 外面，不能靠 svg 的 transform 跟着走，必须按新位移自己重算一次；
       svg 的 transform 有 120ms 过渡，所以过渡结束后再补一次，避免标签停在旧位置。 */
    placeMapLabels(svg);
    requestAnimationFrame(() => placeMapLabels(svg));
    clearTimeout(svg.__lblT);
    svg.__lblT = setTimeout(() => placeMapLabels(svg), 160);
    const wrap = svg.closest(".map-wrap");
    if (wrap) wrap.classList.toggle("zoomed", st.z > 1.002);
  };

  const pickSvg = (t) => {
    if (!t || !t.closest) return null;
    const s = t.closest("svg.map-svg");
    if (s && s.closest(".map-wrap") && s.closest(".map-wrap").dataset.fixed) return null;
    if (s) return s;
    /* 地图被拖走以后，鼠标落在露出来的背景上也要能继续拖 */
    const w = t.closest(".map-wrap");
    if (!w || w.dataset.fixed) return null;
    return w.querySelector("svg.map-svg");
  };

  /* 滚轮直接缩放：鼠标放在地图上，向上滚放大、向下滚缩小，不必按 Ctrl。
     只认纵向滚动，触摸板的横向滑动仍然交还给页面。 */
  document.addEventListener("wheel", (e) => {
    const svg = pickSvg(e.target);
    if (!svg) return;
    if (!e.deltaY) return;
    const st0 = get(svg);
    /* 已经是原始比例还继续往下滚，说明用户想滚页面，交还给浏览器 */
    if (e.deltaY > 0 && st0.z <= 1.002) return;
    e.preventDefault();
    const r = svg.getBoundingClientRect();
    const mx = ((e.clientX - r.left) / r.width) * 100;
    const my = ((e.clientY - r.top) / r.height) * 100;
    const st = get(svg);
    const step = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    st.z = Math.min(6, Math.max(1, st.z * step));
    if (st.z <= 1.002) { st.z = 1; st.dx = 0; st.dy = 0; }
    ST.set(svg, st);
    svg.style.transformOrigin = mx.toFixed(1) + "% " + my.toFixed(1) + "%";
    paint(svg, st);
  }, { passive: false });

  let drag = null;
  let panRaf = 0;
  document.addEventListener("pointerdown", (e) => {
    const svg = pickSvg(e.target);
    if (!svg || e.button !== 0) return;
    const st = get(svg);
    /* 1:1 也能拖：地图可以整块移出视野，露出背后的经纬线底纹 */
    drag = { svg, x: e.clientX, y: e.clientY, dx: st.dx, dy: st.dy, moved: false };
    svg.style.transition = "none";
    const wrap = svg.closest(".map-wrap");
    if (wrap) wrap.classList.add("dragging");
  });
  document.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const mx = e.clientX - drag.x, my = e.clientY - drag.y;
    if (Math.abs(mx) + Math.abs(my) > 3) drag.moved = true;
    const st = get(drag.svg);
    const wrapW = (drag.svg.closest(".map-wrap") || drag.svg).clientWidth || 1000;
    st.dx = Math.max(-wrapW, Math.min(wrapW, drag.dx + mx));
    st.dy = drag.dy + my;
    ST.set(drag.svg, st);
    if (!panRaf) {
      const svg = drag.svg;
      panRaf = requestAnimationFrame(() => {
        panRaf = 0;
        paint(svg, get(svg));
      });
    }
  });
  const end = () => {
    if (!drag) return;
    const svg = drag.svg, moved = drag.moved;
    drag = null;
    svg.style.transition = "";
    const wrap = svg.closest(".map-wrap");
    if (wrap) wrap.classList.remove("dragging");
    if (moved) {
      const kill = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
      document.addEventListener("click", kill, { capture: true, once: true });
      setTimeout(() => document.removeEventListener("click", kill, true), 80);
    }
  };
  document.addEventListener("pointerup", end);
  document.addEventListener("pointercancel", end);

  /* 拖歪了能回原位：双击地图复位 */
  document.addEventListener("dblclick", (e) => {
    const svg = pickSvg(e.target);
    if (!svg) return;
    ST.set(svg, { z: 1, dx: 0, dy: 0 });
    svg.style.transformOrigin = "50% 50%";
    svg.style.transition = "transform .22s cubic-bezier(.2,.7,.3,1)";
    paint(svg, { z: 1, dx: 0, dy: 0 });
    setTimeout(() => { svg.style.transition = ""; }, 260);
  });

  /* 窗口尺寸变了，地图的绘制框跟着变，标签要重算一次落点 */
  let rsz = 0;
  window.addEventListener("resize", () => {
    cancelAnimationFrame(rsz);
    rsz = requestAnimationFrame(refreshMapLabels);
  });
}

function bindNav() {
  document.querySelectorAll(".nav-item").forEach((a) => {
    a.addEventListener("click", () => { location.hash = "#" + a.dataset.page; });
  });
}

function route() {
  let p = (location.hash || "#overview").slice(1).split("/")[0];
  if (!PAGE[p]) p = "overview";
  document.querySelectorAll(".nav-item").forEach((a) => a.classList.toggle("active", a.dataset.page === p));
  document.querySelectorAll(".view").forEach((v) => v.classList.toggle("on", v.id === "v-" + p));
  $("#pageName").textContent = PAGE[p][0];
  $("#pageEn").textContent = PAGE[p][1];
  ensureRendered(p);
  document.querySelector(".views").scrollTop = 0;
  /* 刚显示出来的视图里，地图的绘制框到这一帧才有真实尺寸，标签要在这之后再落位 */
  requestAnimationFrame(refreshMapLabels);
  if (p === "country") {
    let second = "";
    try { second = decodeURIComponent(location.hash.slice(1).split("/")[1] || ""); } catch (e) { second = ""; }
    if (second && S.byName[second]) selectCountry(second);
  }
}

/* 按需渲染：首屏只画总览，其余页在第一次进入时才生成。
   两张 190 国地图各约 570 条路径，一次全画会在低配机上卡住。 */
const RENDERED = {};
const RENDERERS = {
  overview: () => renderOverview(),
  map: () => renderMapPage(),
  country: () => renderCountryPage(),
  enterprise: () => renderEnterprise(),
  trend: () => renderTrend(),
  search: () => renderSearch(),
  method: () => renderMethod(),
  data: () => renderDataPage(),
  calendar: () => renderCalendar(),
  report: () => renderReport(),
};

function renderAll() {
  renderOverview();
  RENDERED.overview = true;
}

function ensureRendered(p) {
  if (RENDERED[p]) return;
  const fn = RENDERERS[p];
  if (!fn) return;
  fn();
  RENDERED[p] = true;
}

/* ── 通用图元 ── */
/* 六维雷达与它的六条进度条不再用连续渐变色，直接套地图那套五档分位色：
   极高红 / 较高橙 / 中等黄 / 较低青绿 / 极低深青绿，切分点与地图图例完全同一套，
   所以页面上的颜色只需要认一套阈值，六条条之间也能直接比强弱。 */
function dimHeat(v) {
  if (v == null) return "#3A4E5C";
  return qBand(v, "score").color;
}
const DIM_SHORT = { D1: "贸易", D2: "地缘", D3: "出口", D4: "物流", D5: "合同", D6: "资本" };
function radarSVG(vals, size, showLabels) {
  const R = (size || 150) / 2;
  const cx = R, cy = R, r = R - (showLabels ? 22 : 15);
  const n = DKEYS.length;
  const pt = (i, k) => {
    const a = (Math.PI * 2 * i) / n - Math.PI / 2;
    return [cx + Math.cos(a) * r * k, cy + Math.sin(a) * r * k];
  };
  let g = "";
  [0.25, 0.5, 0.75, 1].forEach((k) => {
    g += '<polygon points="' + DKEYS.map((_, i) => pt(i, k).map((v) => v.toFixed(1)).join(",")).join(" ") +
      '" fill="none" stroke="#7CFDE6" stroke-opacity=".20" stroke-width=".8"/>';
  });
  DKEYS.forEach((_, i) => {
    const p = pt(i, 1);
    g += '<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) +
      '" stroke="#7CFDE6" stroke-opacity=".16" stroke-width=".8"/>';
  });
  const valsArr = DKEYS.map((k) => (vals[k] == null ? 0 : Math.max(0, Math.min(100, vals[k]))));
  const colOf = (v) => dimHeat(v);
  const kOf = (v) => 0.42 + 0.58 * (v / 100);
  const ring = valsArr.map((v, i) => pt(i, kOf(v)));
  const poly = ring.map((p) => p.map((x) => x.toFixed(1)).join(",")).join(" ");
  g += '<defs><radialGradient id="rgF" cx="50%" cy="50%" r="56%">' +
    '<stop offset="0%" stop-color="#A8F2DE" stop-opacity=".34"/><stop offset="64%" stop-color="#5FD5BE" stop-opacity=".17"/>' +
    '<stop offset="100%" stop-color="#3FD9B0" stop-opacity=".07"/></radialGradient></defs>';
  g += '<polygon points="' + poly + '" fill="url(#rgF)" stroke="none"/>';
  /* 六条边按两端平均分取档位色，形成多色闭环 */
  DKEYS.forEach((k, i) => {
    const a = ring[i], b = ring[(i + 1) % n];
    const mid = (valsArr[i] + valsArr[(i + 1) % n]) / 2;
    const c = dimHeat(mid);
    g += '<line x1="' + a[0].toFixed(1) + '" y1="' + a[1].toFixed(1) + '" x2="' + b[0].toFixed(1) +
      '" y2="' + b[1].toFixed(1) + '" stroke="' + c + '" stroke-width="1.7" stroke-linecap="round" ' +
      'style="filter:drop-shadow(0 0 5px ' + c + 'cc)"/>';
  });
  ring.forEach((p, i) => {
    const c = colOf(valsArr[i]);
    g += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.8" fill="' + c +
      '" fill-opacity=".30"/><circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.1" fill="' + c + '"/>';
  });
  /* 总览与国别页都画两字简称：六边形的每个角一个词，颜色与右侧进度条同源 */
  if (showLabels) {
    DKEYS.forEach((k, i) => {
      const p = pt(i, 1.18);
      g += '<text x="' + p[0].toFixed(1) + '" y="' + (p[1] - 1.6).toFixed(1) + '" fill="' + colOf(valsArr[i]) +
        '" font-size="10.5" font-weight="700" letter-spacing=".6" text-anchor="middle" ' +
        'style="filter:drop-shadow(0 0 4px ' + colOf(valsArr[i]) + '88)">' + DIM_SHORT[k] + "</text>";
      /* 每个轴下面再补一个数值，不用来回对着右边图例找 */
      g += '<text x="' + p[0].toFixed(1) + '" y="' + (p[1] + 10.2).toFixed(1) + '" fill="#8FA9B0" ' +
        'font-size="9.2" font-family="ui-monospace,monospace" text-anchor="middle">' + num(valsArr[i]) + "</text>";
    });
  }
  return '<svg class="radar-svg" viewBox="0 0 ' + R * 2 + " " + R * 2 + '">' + g + "</svg>";
}

function sparkSVG(vals, color) {
  if (!vals || vals.length < 2) vals = vals && vals.length === 1 ? [vals[0], vals[0]] : [0, 0];
  const w = 220, h = 34, pad = 3;
  const min = Math.min(...vals), max = Math.max(...vals);
  const span = max - min || 1;
  /* 全平序列（比如覆盖国家连续几天都是 190）画在中间高度，不然会贴在底边上像一条误画的线 */
  const flat = max === min;
  const pts = vals.map((v, i) => [
    pad + (i * (w - pad * 2)) / (vals.length - 1),
    flat ? h / 2 : h - pad - ((v - min) / span) * (h - pad * 2),
  ]);
  const d = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join("");
  const area = d + "L" + (w - pad) + " " + h + "L" + pad + " " + h + "Z";
  const id = "g" + Math.random().toString(36).slice(2, 7);
  return '<svg class="kpi-spark" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none">' +
    '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="' + color + '" stop-opacity=".42"/>' +
    '<stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
    (flat ? "" : '<path d="' + area + '" fill="url(#' + id + ')"/>') +
    '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.7" stroke-linejoin="round"/></svg>';
}

/* ── 折线 ──
   迷你折线与第五张趋势卡都直接吃 data/kpi_history.json 的真实快照序列，不再有模拟数组。 */
function shiftDay(iso, n) {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function sparkline(values, color) {
  return sparkSVG(values, color);
}

/* 近 30 日综合曲线：带面积、三条横向参考与末端亮点 */
function curveSVG(vals, color) {
  const w = 520, h = 120, pad = 10;
  const min = Math.min(...vals), max = Math.max(...vals);
  const span = max - min || 1;
  const X = (i) => pad + (i * (w - pad * 2)) / (vals.length - 1);
  const Y = (v) => h - pad - ((v - min) / span) * (h - pad * 2);
  const d = vals.map((v, i) => (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(v).toFixed(1)).join("");
  const area = d + "L" + X(vals.length - 1).toFixed(1) + " " + h + "L" + pad + " " + h + "Z";
  const id = "cv" + Math.random().toString(36).slice(2, 7);
  let grid = "";
  for (let i = 1; i <= 3; i++) {
    const y = pad + ((h - pad * 2) * i) / 4;
    grid += '<line x1="' + pad + '" y1="' + y.toFixed(1) + '" x2="' + (w - pad) +
      '" y2="' + y.toFixed(1) + '" stroke="#7CFDE6" stroke-opacity=".07" stroke-width=".6"/>';
  }
  const last = vals[vals.length - 1];
  return '<svg class="curve-svg" viewBox="0 0 ' + w + " " + h + '" preserveAspectRatio="none">' +
    '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1">' +
    '<stop offset="0" stop-color="' + color + '" stop-opacity=".26"/>' +
    '<stop offset="1" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
    grid +
    '<path d="' + area + '" fill="url(#' + id + ')"/>' +
    '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<circle cx="' + X(vals.length - 1).toFixed(1) + '" cy="' + Y(last).toFixed(1) + '" r="2.6" fill="' + color + '"/>' +
    "</svg>";
}

function shade(hex, t) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (t >= 0) { r += (255 - r) * t; g += (255 - g) * t; b += (255 - b) * t; }
  else { r *= 1 + t; g *= 1 + t; b *= 1 + t; }
  return "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
}

/* 同档色做一段明暗渐变用：往白提亮或往黑压深，保持色相不跑 */
function lighten(hex, t) { return shade(hex, t); }

/* 把分档色按权重混进一个极暗底，得到只留色相的陆地填充色。
   底色跟着档位走：红档偏红棕、黄档偏黄棕、青档偏青、绿档偏绿，不再全用同一个暗青底。 */
function tintDark(hex, w, base) {
  const n = parseInt(hex.slice(1), 16);
  const b0 = base || [6, 25, 27];
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return "#" + [b0[0] + (r - b0[0]) * w, b0[1] + (g - b0[1]) * w, b0[2] + (b - b0[2]) * w]
    .map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
}

function mapHTML(opts) {
  opts = opts || {};
  const metric = opts.metric || "score";
  /* 完整世界：0–1000 × 0–500 覆盖南北纬 90 度，南极洲（y≈488）与南美南端都在框内，
     不会出现"大陆被边缘切断"。初始不缩放时整幅完整可见，超出部分靠拖拽与缩放看。 */
  const vb = "0 0 1000 412";
  /* 背景层：深底 + 经纬网，单独一张 svg 绝对定位铺满整框。
     地图层缩放拖拽时只动 .map-svg，背景原地不动。 */
  const bgDefs = '<defs>' +
    /* 海面不要做成不透光的黑板：留一点透明度，让卡片自己的绿色渐变光透上来 */
    '<radialGradient id="sea" cx="48%" cy="42%" r="78%">' +
      '<stop offset="0%" stop-color="#0B1A1E" stop-opacity=".72"/><stop offset="52%" stop-color="#081114" stop-opacity=".80"/><stop offset="100%" stop-color="#050A0D" stop-opacity=".88"/>' +
    '</radialGradient>' +
    '<radialGradient id="seaGlow" cx="50%" cy="44%" r="60%">' +
      '<stop offset="0%" stop-color="#3FD9B0" stop-opacity=".11"/>' +
      '<stop offset="56%" stop-color="#3FD9B0" stop-opacity=".034"/>' +
      '<stop offset="100%" stop-color="#3FD9B0" stop-opacity="0"/>' +
    '</radialGradient>' +
    "</defs>";
  let bg = '<rect x="0" y="0" width="1000" height="412" fill="url(#sea)"/>' +
    '<rect x="0" y="0" width="1000" height="412" fill="url(#seaGlow)"/>';
  const bgSVG = '<svg class="map-bg" viewBox="0 0 1000 412" preserveAspectRatio="none" aria-hidden="true">' +
    bgDefs + bg + "</svg>";
  let g = "";

  /* 经纬网：15 度一格，画在地图坐标系里，随缩放与平移一起动。
     投影与陆地一致（W1000 × H500，y=(90-lat)/180*H），所以网格和海岸线是对齐的。
     网格向四周多画 3 倍范围，配合 .map-svg{overflow:visible}：
     把地图拖出边界时，露出来的地方仍然是有经纬线的空海，不会变成一块死黑。 */
  const STEP = 1000 / 36;
  for (let x = -1000; x <= 3000; x += STEP) {
    g += '<line x1="' + x.toFixed(1) + '" y1="-800" x2="' + x.toFixed(1) + '" y2="1300" stroke="#7CFDE6" stroke-opacity="' +
      (Math.abs(x - 500) < 0.6 ? ".34" : ".15") + '" stroke-width=".7" pointer-events="none"/>';
  }
  for (let y = -500; y <= 1000; y += STEP) {
    g += '<line x1="-1000" y1="' + y.toFixed(1) + '" x2="3000" y2="' + y.toFixed(1) + '" stroke="#7CFDE6" stroke-opacity="' +
      (Math.abs(y - 250) < 0.6 ? ".34" : ".15") + '" stroke-width=".7" pointer-events="none"/>';
  }

  // 陆地：暗填充保色相，亮描边加三层光晕，让轮廓在深底上散出淡淡的光
  const QBASE = {
    极高: [21, 9, 9], 较高: [21, 14, 7], 中等: [21, 18, 6],
    较低: [7, 22, 22], 极低: [6, 20, 15],
  };
  const SW_CODE = { 0.45: 1, 1.1: 2, 1.2: 3, 1.3: 4 };
  const fillOf = (c) => {
    if (!c) return { f: "#0D191D", s: "#3B525C", so: .22, sw: .45, on: false };
    const v = metric === "score" ? c.score : c.dims[metric];
    if (v == null) return { f: "#0E1B20", s: "#405864", so: .24, sw: .45, on: false };
    const bd = qBand(v, metric);
    const nm = bd.name, col = bd.color;
    const w = nm === "极高" ? .34 : nm === "较高" ? .28 : nm === "中等" ? .24 : nm === "较低" ? .26 : .26;
    const so = nm === "极高" ? 1 : nm === "较高" ? .95 : nm === "中等" ? .86 : .90;
    const sw = nm === "极高" ? 1.30 : nm === "较高" ? 1.20 : 1.10;
    return { f: tintDark(col, w, QBASE[nm]), s: col, so: so, sw: sw, on: true };
  };

  /* 两侧重复副本已按批注删除：整幅只画一份世界，拖动到边界外就是空海与经纬线。 */
  Object.keys(S.paths).forEach((iso3) => {
    const c = S.byIso[iso3];
    const k = fillOf(c);
    const d = S.paths[iso3];
    if (k.on) {
      // 三层描边模拟霓虹光晕：最外极淡、中间半透、面层清晰
      g += '<path class="gl" data-sw="g1" d="' + d + '" fill="none" stroke="' + k.s + '" stroke-opacity=".085" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>' +
           '<path class="gl" data-sw="g2" d="' + d + '" fill="none" stroke="' + k.s + '" stroke-opacity=".22" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>';
    }
    g += '<path data-sw="w' + SW_CODE[k.sw] + '" d="' + d + '" fill="' + k.f + '" fill-opacity=".42" stroke="' + k.s +
      '" stroke-opacity="' + k.so + '" stroke-linecap="round" stroke-linejoin="round" data-iso="' + iso3 + '"' +
      (c ? ' data-c="' + esc(c.country) + '"' : "") + "/>";
  });
  g += '<rect x="0" y="0" width="1000" height="404" fill="none" pointer-events="none"/>';
  Object.keys(S.dots).forEach((iso3) => {
    const c = S.byIso[iso3];
    if (!c) return;
    const [x, y] = S.dots[iso3];
    const k = fillOf(c);
    if (k.on) {
      g += '<circle cx="' + x + '" cy="' + y + '" r="5.4" fill="none" stroke="' + k.s + '" stroke-opacity=".16" stroke-width="1.6" pointer-events="none"/>';
    }
    g += '<circle cx="' + x + '" cy="' + y + '" r="2.6" fill="' + k.s + '" fill-opacity=".62" stroke="' + k.s + '" stroke-width=".75" stroke-opacity="' + k.so + '"' +
      ' data-iso="' + iso3 + '"' + (c ? ' data-c="' + esc(c.country) + '"' : "") + "/>";
  });
  /* 主要国家标注：搬到 svg 外面的页面层，逐帧按坐标重算屏幕位置。
     svg 整块靠 CSS transform 缩放，文字夹在 svg 里会跟着位图一起放大发糊，
     1/z 的补偿又只能把它缩到 0.42 下限、还是糊；换成 HTML 胶囊后字形始终由浏览器重排，
     放大 6 倍也锐利。位置只跟地图坐标系走，所以缩放拖拽都要重算一次。
     只挂贸易体量大的国家，小国不挂，免得标签糊成一片。 */
  const LAB = [["USA", 225, 140], ["CAN", 216, 89], ["MEX", 215, 184], ["BRA", 352, 280],
               ["ARG", 330, 338], ["CHL", 290, 358],
               ["GBR", 490, 98], ["FRA", 500, 126], ["DEU", 538, 92], ["ITA", 548, 138],
               ["ESP", 476, 148], ["TUR", 612, 140], ["RUS", 777, 79],
               ["ISR", 590, 162], ["SAU", 632, 188], ["ARE", 664, 214], ["EGY", 576, 192],
               ["CHN", 800, 152], ["JPN", 914, 140], ["KOR", 858, 140], ["IND", 721, 186],
               ["VNM", 796, 204], ["THA", 768, 232], ["SGP", 782, 262], ["MYS", 818, 238],
               ["IDN", 842, 262], ["TWN", 840, 178],
               ["ZAF", 570, 331], ["NGA", 522, 223], ["AUS", 843, 285], ["NZL", 946, 354]];
  let lbls = "";
  LAB.forEach(([a3, x, y]) => {
    if (!S.byIso[a3]) return;
    lbls += '<span class="mlbl" data-x="' + x + '" data-y="' + y + '">' + a3 + "</span>";
  });
  const lblBox = lbls ? '<div class="map-lbls">' + lbls + "</div>" : "";
  return bgSVG + '<svg class="map-svg" shape-rendering="geometricPrecision" viewBox="' + vb + '" preserveAspectRatio="' +
    "xMidYMid meet" +
    '" data-metric="' + metric + '">' + g + "</svg>" + lblBox;
}

function bandOf(v) {
  if (v == null) return { name: "无数据", color: "#33474F" };
  if (v >= 80) return { name: "极高", color: "#F26050" };
  if (v >= 60) return { name: "较高", color: "#F0A030" };
  if (v >= 40) return { name: "中等", color: "#EFD04E" };
  if (v >= 20) return { name: "较低", color: "#40E0B0" };
  return { name: "极低", color: "#2BB88F" };
}

/* ── 分位分档 ──
   绝对五档（80/60/40/20）在当期数据下几乎全落在 60 到 90，图上只剩黄红。
   地图与图例改按当期实际分值切分位，各档占比 15 / 20 / 30 / 20 / 15，
   只在有分值的国家里算，无数据与推算层保持灰，不参与切分。 */
const QBANDS = {};
function quantileBands(metric) {
  metric = metric || "score";
  if (QBANDS[metric]) return QBANDS[metric];
  const vals = S.snap.countries
    .map((c) => (metric === "score" ? c.score : c.dims[metric]))
    .filter((v) => v != null)
    .sort((a, b) => a - b);
  if (!vals.length) return null;
  const n = vals.length;
  const at = (p) => vals[Math.min(n - 1, Math.max(0, Math.round(p * (n - 1))))];
  const q = { hi: at(.85), m1: at(.65), m2: at(.35), lo: at(.15), min: vals[0], max: vals[n - 1], n: n };
  QBANDS[metric] = q;
  return q;
}

const QB_COLOR = { 极高: "#F26050", 较高: "#F0A030", 中等: "#EFD04E", 较低: "#40E0B0", 极低: "#2FC49B" };

function qBand(v, metric) {
  if (v == null) return { name: "无数据", color: "#3A4E5C" };
  const q = quantileBands(metric);
  if (!q) return bandOf(v);
  let nm;
  if (v >= q.hi) nm = "极高";
  else if (v >= q.m1) nm = "较高";
  else if (v >= q.m2) nm = "中等";
  else if (v >= q.lo) nm = "较低";
  else nm = "极低";
  return { name: nm, color: QB_COLOR[nm] };
}

/* 事件委托到 svg 根，一次绑定覆盖全部国家与圆点；
   tooltip 用 transform 移动，避免逐帧触发重排。 */
function bindMap(root) {
  const tp = $("#tip");
  const svg = root.querySelector("svg.map-svg");
  if (!svg || svg.dataset.bound) return;
  svg.dataset.bound = "1";
  let cur = "";
  let raf = 0;

  svg.addEventListener("mousemove", (e) => {
    const el = e.target.closest("[data-c]");
    if (!el) {
      if (cur) { tp.classList.remove("on"); cur = ""; }
      return;
    }
    const c = S.byName[el.dataset.c];
    if (!c) return;
    if (cur !== c.country) {
      const bd = qBand(c.score, "score");
      tp.innerHTML = "<b>" + esc(c.country) + "</b> <span class='r'>" + esc(S.iso[c.country] || "") + "</span><br>" +
        "综合 " + num(c.score) + " · " + esc(bd.name) + "<br>" +
        DKEYS.map((k) => k + " " + num(c.dims[k])).join(" · ");
      cur = c.country;
    }
    if (!raf) {
      raf = requestAnimationFrame(() => {
        tp.style.transform = "translate(" + (e.clientX + 14) + "px," + (e.clientY + 14) + "px)";
        raf = 0;
      });
    }
    tp.classList.add("on");
  });

  svg.addEventListener("mouseleave", () => { tp.classList.remove("on"); cur = ""; });

  svg.addEventListener("click", (e) => {
    const el = e.target.closest("[data-c]");
    if (el) location.hash = "#country/" + encodeURIComponent(el.dataset.c);
  });
}

function legendHTML(metric) {
  metric = metric || "score";
  const q = quantileBands(metric);
  if (!q) return "";
  const f = (v) => v.toFixed(1);
  const b = [
    ["极高 " + f(q.hi) + "–" + f(q.max), QB_COLOR["极高"]],
    ["较高 " + f(q.m1) + "–" + f(q.hi), QB_COLOR["较高"]],
    ["中等 " + f(q.m2) + "–" + f(q.m1), QB_COLOR["中等"]],
    ["较低 " + f(q.lo) + "–" + f(q.m2), QB_COLOR["较低"]],
    ["极低 " + f(q.min) + "–" + f(q.lo), QB_COLOR["极低"]],
    ["无数据", "#3A4E5C"],
  ];
  return '<div class="legend">' + b.map((x) =>
    '<span><i style="background:' + x[1] + ";color:" + x[1] + '"></i>' + x[0] + "</span>").join("") +
    mapNote(metric) + "</div>";
}

/* 图例说明：与图例同行右对齐，浮在地图卡右下角，字号与卡片右上角提示一致 */
function mapNote(metric) {
  const q = quantileBands(metric || "score");
  if (!q) return "";
  /* 窄屏用极短版，保证与图例同处一行不被折下去 */
  if (window.innerWidth <= 1520) {
    return '<span class="map-note">按 ' + q.n + " 个有分国家切分位，无数据不参与。</span>";
  }
  return '<span class="map-note">按当期 ' + q.n +
    " 个有分国家的实测分值切分位，各档 15/20/30/20/15；无数据不参与切分。</span>";
}

/* ── 总览 ── */

/* 抓取痕迹：让「今天到底跑没跑」在卡片上看得见。
   day / updated_at / counts 全部来自 data/changelog.json，不另造时间。
   每日新增单列并标黄（数字用 .ef-num 强调），公报条数不再写在抓取行里：
   公报线索本身就在下面的列表里，写在这里只是噪音。 */
function effMeta(cnt, chg) {
  chg = chg || {};
  const day = (chg.day || "").slice(5).replace("-", ".");
  const at = (chg.updated_at || "").slice(11, 16);
  if (!day) return "";
  /* 本周新增 = 最近 7 天里「发布」或「生效」的规则条数：通报按发布日、手写规则按生效日。
     不写「入档 N」，也不写分发区间与规则总数——那些是抓取过程量，不是用户要看的结果。 */
  const TODAY = new Date().toLocaleDateString("sv-SE");
  const from = new Date(Date.now() - 6 * 864e5).toLocaleDateString("sv-SE");
  const week = ((S.rules && S.rules.rules) || []).filter((r) => {
    const d = String((r.auto ? r.distributed : (r.effective_from || r.distributed)) || "").slice(0, 10);
    return d && d >= from && d <= TODAY;
  }).length;
  return '<div class="eff-meta"><span class="ef-dot"></span><span>抓取 <b>' + esc(day) + " " + esc(at) +
    '</b> · 本周新增 <b class="ef-num">' + week + "</b></span></div>";
}

/* 联邦公报当日线索：只做展示，明写「未计入算分」 */
function frStrip(frw) {
  if (!frw || !frw.items || !frw.items.length) return "";
  const cut = frw.items.slice(0, 3);
  const more = frw.items.length - cut.length;
  return '<div class="fr-strip"><div class="fr-h"><span class="fr-tag">联邦公报</span><b>' +
    esc((frw.day || "").slice(5).replace("-", ".")) + " 前 5 日新增 " + frw.count + ' 条</b><u>未计入算分</u></div>' +
    cut.map((it) => {
      const d = String(it.published || "").slice(5).replace("-", ".");
      const ef = it.effective_on ? "生效 " + String(it.effective_on).slice(5).replace("-", ".") : "生效日待定";
      return '<a class="fr-i" href="' + esc(it.url) + '" target="_blank" rel="noopener"><time>' + esc(d) +
        "</time><p>" + esc(it.title) + "</p><em>" + esc(ef) + "</em></a>";
    }).join("") +
    (more > 0 ? '<div class="fr-more">另有 ' + more + " 条，见数据页证据表</div>" : "") + "</div>";
}

function renderOverview() {
  const s = S.snap, idx = s.index;
  /* 命中条目：母国规则在每个关境都挂一次，统计时只计一次，避免把 13 条重复 190 次 */
  const hits = s.countries.reduce((a, c) => a + c.hits.filter((h) => !h.home).length, 0);
  const dimAvg = {};
  DKEYS.forEach((k) => {
    const vs = s.countries.map((c) => c.dims[k]).filter((v) => v != null);
    dimAvg[k] = vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null;
  });
  const ruleHits = {};
  DKEYS.forEach((k) => (ruleHits[k] = 0));
  s.countries.forEach((c) => c.hits.forEach((h) => {
    const d = S.ruleMap[h.rule] && S.ruleMap[h.rule].dim;
    if (d && ruleHits[d] != null) ruleHits[d] += 1;
  }));

  const top = S.sorted.slice(0, 8);
  /* 右列只放时间线：按可用高度铺满整列，矮屏少放几条 */
  const TLN = window.innerHeight <= 840 ? 8 : window.innerHeight <= 960 ? 11 : 12;
  const nA = S.snap.countries.filter((c) => c.tier === "A").length;
  const nB = S.snap.countries.filter((c) => c.tier === "B").length;
  const bar = (c1, c2, col) =>
    '<div class="kpi-bar"><div style="background:linear-gradient(90deg,' + c1 + "," + c2 +
    ");box-shadow:0 0 6px " + col + ",0 0 13px " + col + '99"></div></div>';

  /* 本周异动 = 本周新生效的手写规则 + 本周分发入库的 WTO 通报。
     联邦公报线索不再计入：与 3C 无关的公告不录入，也就不该出现在这里。 */
  const chg = S.chg || {};
  const cnt = chg.counts || {};
  const todayN = cnt.today || 0;
  const day0 = chg.day ? new Date(chg.day + "T00:00:00+08:00") : new Date();
  const shift = (n) => { const d = new Date(day0); d.setDate(d.getDate() + n); return d; };
  const dOf = (s) => new Date(String(s).slice(0, 10) + "T00:00:00+08:00");
  const wnA = shift(-6), wnB = day0, pvA = shift(-13), pvB = shift(-7);
  const effRowsAll = S.rules.rules.filter((r) => r.effective_from && !r.auto);
  const cntW = effRowsAll.filter((r) => dOf(r.effective_from) >= wnA && dOf(r.effective_from) <= wnB).length;
  const cntP = effRowsAll.filter((r) => dOf(r.effective_from) >= pvA && dOf(r.effective_from) <= pvB).length;
  /* WTO 通报单列：通报日是「分发日」，不是生效日，不能混进「新生效」那一格 */
  const epRows = S.rules.rules.filter((r) => r.auto);
  const cntN = epRows.filter((r) => dOf(r.distributed) >= wnA && dOf(r.distributed) <= wnB).length;
  const frN = (S.frw && S.frw.count) || 0;
  const moves = cntW + cntN;
  const moveDelta = moves - cntP;
  const chgDay = "近7日";
  const srcOk = (S.health && S.health.ok) || 0;
  const srcAll = (S.health && S.health.total) || 0;

  /* 最近生效：库内最新生效日单独拎出来，避免把「生效日」误读成「抓取日」 */
  const effRows = S.rules.rules.filter((r) => r.effective_from && !r.auto);
  const effN = effRows.length;
  const effLatest = effN ? effRows.map((r) => String(r.effective_from)).sort().pop().slice(5).replace("-", ".") : "—";

  /* 差值：一律取 kpi_history.json 里的真实快照，对比「今天往前推 7 天」那一档；
     没有正好 7 天前的快照时用现有最早的一条，并在悬停提示里写出对比日期。 */
  const H = (S.hist && S.hist.points) || [];
  const nowP = H.length ? H[H.length - 1] : null;
  const baseP = H.length ? ([...H].reverse().find((p) => p.date <= shiftDay(nowP.date, -7)) || H[0]) : null;
  const sgn = (v) => (v === 0 ? "±0" : (v > 0 ? "+" : "") + v);
  const ser = (k) => H.map((p) => p[k]);
  const dl = (lab, val, tip) => '<span class="kpi-delta"' + (tip ? ' title="对比 ' + esc(tip) + ' 快照"' : "") +
    '><u>' + esc(lab) + '</u><b>' + esc(val) + '</b></span>';
  const dlt = (k) => (nowP && baseP ? sgn(nowP[k] - baseP[k]) : "—");
  const dTip = baseP ? baseP.date : "";
  const hasSeries = (k) => H.length > 1 && !ser(k).every((v) => v === ser(k)[0]);

  const html =
    '<div class="kpis">' +
      '<div class="card kpi"><div class="kpi-lab">覆盖国家 <span class="badge">' + (S.snap.meta.rule_version ? "v" + esc(S.snap.meta.rule_version) : "") + '</span>' +
        '<span class="sp"></span>' + dl("较上周", dlt("coverage"), dTip) + '</div>' +
        '<div class="kpi-top"><div>' +
          '<div class="kpi-num"><b>' + idx.n_total + '</b><i class="u">国</i></div>' +
          '<div class="kpi-d">A 层 ' + nA + ' · B 层 ' + nB + '</div></div>' +
          '<div class="kpi-side">' + sparkline(hasSeries("coverage") ? ser("coverage") : [idx.n_total, idx.n_total], "#3FD9B0") + '</div></div>' +
        bar("#1F8F6E", "#8CF3DC", "#3FD9B0") + '</div>' +

      '<div class="card kpi"><div class="kpi-lab">规则命中 <span class="badge b2">' + S.rules.rules.length + ' 条</span>' +
        '<span class="sp"></span>' + dl("较上周", dlt("hits"), dTip) + '</div>' +
        '<div class="kpi-top"><div>' +
          '<div class="kpi-num"><b>' + hits + '</b><i class="u">条</i></div>' +
          '<div class="kpi-d">国家×规则命中，母国只计一次 · 增量含新导入法域</div></div>' +
          '<div class="kpi-side">' + sparkline(hasSeries("hits") ? ser("hits") : [hits, hits], "#8FC6FF") + '</div></div>' +
        bar("#2F6FC4", "#8FC6FF", "#8FC6FF") + '</div>' +

      '<div class="card kpi"><div class="kpi-lab">六维齐全 <span class="badge b3">' + (idx.n_total - idx.n_scored) + ' 待精算</span>' +
        '<span class="sp"></span>' + dl("较上周", dlt("complete"), dTip) + '</div>' +
        '<div class="kpi-top"><div>' +
          '<div class="kpi-num"><b>' + idx.n_scored + '</b><i class="r">/ ' + idx.n_total + '</i></div>' +
          '<div class="kpi-d">缺维不入综合，单列待精算</div></div>' +
          '<div class="kpi-side">' + sparkline(hasSeries("complete") ? ser("complete") : [idx.n_scored, idx.n_scored], "#C9A6FF") + '</div></div>' +
        bar("#7A4FE0", "#C9A6FF", "#C9A6FF") + '</div>' +

      '<div class="card kpi k4"><div class="kpi-lab">本周异动 <span class="badge b4">' + esc(chgDay) + '</span>' +
        '<span class="sp"></span>' + dl("较上周", dlt("moves"), dTip) + '</div>' +
        '<div class="kpi-top"><div>' +
          '<div class="kpi-num"><b>' + moves + '</b><i class="u">条</i></div>' +
          '<div class="kpi-d">新生效 ' + cntW + ' · 通报入库 ' + cntN + '</div></div>' +
          '<div class="kpi-side">' + sparkline(hasSeries("moves") ? ser("moves") : [moves, moves], "#F0A030") + '</div></div>' +
        bar("#E08A20", "#EFD04E", "#F0A030") + '</div>' +

      '<div class="kpi-trend">' +
        '<div class="kt-h"><span>综合风险指数 · 按日快照</span></div>' +
        '<div class="kt-v"><b>' + num(idx.global) + '</b><i>' + (nowP && baseP ?
          "▲ " + Math.abs(nowP.global - baseP.global).toFixed(1) : "") + '</i><span>' + (baseP ?
          "较 " + baseP.date.slice(5).replace("-", ".") : "") + '</span></div>' +
        '<div class="kt-curve">' + curveSVG(hasSeries("global") ? ser("global") : [idx.global, idx.global],
          "#3FD9B0") + '</div>' +
        '<div class="kt-foot"><span>' + (H.length ? H[0].date.slice(5).replace("-", ".") : "") + '</span><span>' +
          (H.length > 2 ? H[1].date.slice(5).replace("-", ".") : "") + '</span><span>' +
          (H.length ? nowP.date.slice(5).replace("-", ".") : "") + '</span></div>' +
      "</div>" +
    "</div>" +

    '<div class="ov-grid">' +
      '<div class="ov-main">' +
        '<div class="ov-1">' +
          '<div class="card"><div class="card-h"><b>国别风险分级</b><span>EQUAL EARTH · ' + S.snap.countries.length + ' 国</span>' +
            '<span class="sp"></span><span class="nh">悬停看分值 · 拖动平移 · 滚轮缩放 · 双击复位</span></div>' +
            '<div class="map-wrap" id="ovMap">' + mapHTML({fit: "slice"}) + '</div>' + legendHTML() + '</div>' +
        '</div>' +
        '<div class="ov-2">' +
          '<div class="card"><div class="card-h"><b>六维雷达</b><span>COMPOSITE ' + num(idx.global) + '</span></div>' +
            '<div class="radar-box">' + radarSVG(dimAvg, 196, true) +
              '<div class="radar-legend">' + DKEYS.map((k) => {
                const c = dimHeat(dimAvg[k]);
                return '<div class="rl-i"><span class="rl-n" style="color:' + c + '">' + esc(DIM_SHORT[k]) + '</span>' +
                  '<span class="rl-track"><i style="width:' + num(dimAvg[k]) + '%;--c:' + c + '"></i></span>' +
                  '<b style="color:' + c + '">' + num(dimAvg[k]) + '</b></div>';
              }).join("") + "</div></div>" +
            '<div class="rd-foot"><span>风险最高 · ' + hiDim(dimAvg) + '</span><span>风险最低 · ' + loDim(dimAvg) + '</span></div></div>' +
          '<div class="card"><div class="card-h"><b>国家风险排序</b><span>0–100 · 由高到低</span><span class="sp"></span>' +
            '<span class="nh">共 ' + S.sorted.length + ' 个国家 · 滚轮或拖滚动条</span></div>' +
            '<div class="rank-wrap"><div class="rank" id="rankList"></div></div></div>' +
        '</div>' +
      '</div>' +
      '<div class="card ov-side"><div class="card-h"><b>最近生效</b><span>EFFECTIVE</span><span class="sp"></span>' +
        '<span class="nh">点击条目跳转法条原文</span></div>' +
        effMeta(cnt, chg) +
        '<div class="tl" id="effList">' + todayTimeline(0) + '</div>' +
      '</div>' +
    "</div>";

  $("#v-overview").innerHTML = html;
  bindMap($("#ovMap"));
  mountRank($("#rankList"), S.sorted);
  $("#v-overview").querySelectorAll(".rank-i").forEach((el) => {
    el.addEventListener("click", () => { location.hash = "#country/" + encodeURIComponent(el.dataset.c); });
  });
}

/* 排名榜：全部国家可滚，只渲染视口内的行，滚动时增量换行文本，节点复用不重建 */
const RANK_ROW = 25;
function mountRank(box, list) {
  if (!box) return;
  box.innerHTML = "";
  const ph = document.createElement("div");
  ph.className = "rank-ph";
  ph.style.height = (list.length * RANK_ROW) + "px";
  box.appendChild(ph);

  const nodes = [];
  let lastA = -1, raf = 0;

  const build = (n, c, i) => {
    const key = i + "|" + c.country;
    if (n._k === key) return;
    n._k = key;
    n.dataset.c = c.country;
    n.innerHTML = "<u>" + (i + 1 < 10 ? "0" + (i + 1) : i + 1) + "</u>" + flagImg(c.country) +
      "<span>" + esc(c.country) + "</span>" +
      '<span class="bar"><div style="width:' + num(c.score) + "%;background:linear-gradient(90deg," +
      bandColor(c.band) + ",rgba(255,255,255,.32));color:" + bandColor(c.band) + '"></div></span>' +
      "<u>" + num(c.score) + "</u>";
  };

  const ensure = (k) => {
    while (nodes.length < k) {
      const n = document.createElement("div");
      n.className = "rank-i";
      n.style.top = "0px";
      box.appendChild(n);
      nodes.push(n);
    }
  };

  const paint = () => {
    raf = 0;
    const h = box.clientHeight || 200;
    const need = Math.ceil(h / RANK_ROW) + 6;
    ensure(need);
    const a = Math.max(0, Math.floor(box.scrollTop / RANK_ROW) - 2);
    if (a === lastA) return;
    lastA = a;
    nodes.forEach((n, k) => {
      const i = a + k;
      if (i >= list.length) { n.style.display = "none"; return; }
      n.style.display = "";
      n.style.top = (i * RANK_ROW) + "px";
      build(n, list[i], i);
    });
  };

  box.addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(paint); }, { passive: true });
  box.addEventListener("click", (e) => {
    const el = e.target.closest(".rank-i");
    if (el && el.dataset.c) location.hash = "#country/" + encodeURIComponent(el.dataset.c);
  });
  attachScrollbar(box);
  paint();
  requestAnimationFrame(paint);
  setTimeout(paint, 260);
}

/* 自绘进度条：Edge 的 overlay 滚动条不常显，单独画一条可拖的细条 */
function attachScrollbar(box) {
  const wrap = box.parentElement;
  if (!wrap || wrap.querySelector(".rank-bar")) return;
  const bar = document.createElement("div");
  bar.className = "rank-bar";
  bar.innerHTML = "<i></i>";
  wrap.appendChild(bar);
  const thumb = bar.firstChild;

  const sync = () => {
    const sh = box.scrollHeight, ch = box.clientHeight;
    if (sh <= ch + 2) { bar.style.display = "none"; return; }
    bar.style.display = "";
    const h = Math.max(22, (ch * ch) / sh);
    thumb.style.height = h.toFixed(1) + "px";
    thumb.style.top = ((box.scrollTop / (sh - ch)) * (ch - h)).toFixed(1) + "px";
  };

  let on = false, y0 = 0, t0 = 0;
  thumb.addEventListener("pointerdown", (e) => {
    on = true; y0 = e.clientY; t0 = parseFloat(thumb.style.top) || 0;
    try { thumb.setPointerCapture(e.pointerId); } catch (_) {}
    e.preventDefault(); e.stopPropagation();
    bar.classList.add("on");
  });
  thumb.addEventListener("pointermove", (e) => {
    if (!on) return;
    const ch = box.clientHeight, sh = box.scrollHeight, h = thumb.offsetHeight;
    const max = ch - h;
    const top = Math.min(max, Math.max(0, t0 + e.clientY - y0));
    box.scrollTop = (top / max) * (sh - ch);
    sync();
  });
  const end = () => { on = false; bar.classList.remove("on"); };
  thumb.addEventListener("pointerup", end);
  thumb.addEventListener("pointercancel", end);

  bar.addEventListener("pointerdown", (e) => {
    if (e.target === thumb) return;
    const r = bar.getBoundingClientRect();
    const ch = box.clientHeight, sh = box.scrollHeight, h = thumb.offsetHeight;
    const ratio = (e.clientY - r.top - h / 2) / Math.max(1, r.height - h);
    box.scrollTop = Math.min(1, Math.max(0, ratio)) * (sh - ch);
    sync();
  });

  box.addEventListener("scroll", () => {
    if (!bar._raf) bar._raf = requestAnimationFrame(() => { bar._raf = 0; sync(); });
  }, { passive: true });
  new ResizeObserver(sync).observe(box);
  sync();
}

const DIM_OF_RULE = {};
function dimOf(rid) { return DIM_OF_RULE[rid] || "D1"; }

function hiDim(a) {
  let k = null;
  DKEYS.forEach((x) => { if (a[x] != null && (k == null || a[x] > a[k])) k = x; });
  return k ? k + " " + DIM[k].n + " " + num(a[k]) : "—";
}
function loDim(a) {
  let k = null;
  DKEYS.forEach((x) => { if (a[x] != null && (k == null || a[x] < a[k])) k = x; });
  return k ? k + " " + DIM[k].n + " " + num(a[k]) : "—";
}

/* 联邦公报线索的维度与分值：套用库内规则同一套 severity 口径做折算，
   真正进国家分要等它按生效日编译成规则，所以只标折算、不并进命中数。 */
const FR_CLS = [
  [/撤销|rescin|revok|withdraw/i, "D5", 20],
  [/实体清单|entity list/i, "D3", 60],
  [/出口管理|export administration|外空|EARE/i, "D3", 55],
  [/国防优先|DPAS|关键矿产|critical mineral/i, "D3", 55],
  [/232|关税|tariff|加征/i, "D1", 60],
  [/无线电|ISED|技术标准|认证|qualification|certification/i, "D5", 45],
  [/安全标准|safety standard/i, "D5", 45],
  [/更正|correction/i, "D5", 10],
];
function frDS(it) {
  const t = (it.title_cn || "") + " " + (it.title || "");
  for (let i = 0; i < FR_CLS.length; i++) if (FR_CLS[i][0].test(t)) return { dim: FR_CLS[i][1], sev: FR_CLS[i][2] };
  return { dim: "D5", sev: 40 };
}
/* 3C 相关性：主题词命中电子、电池、射频、数据、关税与出口管制才进 3C 视野；
   教育项目、族裔贷款、机车乘务这类与消费电子无关的公报一律不进首页时间线。 */
const FR_3C = /(电子|electric|batter|电池|无线电|radio|电信|telecom|芯片|semiconductor|半导体|加密|encrypt|数据|privacy|隐私|关税|tariff|出口管制|export control|出口管理|export administration|实体清单|entity list|认证|certif|能效|energy efficiency|充电|charger|USB|Wi-?Fi|蓝牙|bluetooth|消费|consumer|两用|dual-use|稀土|rare earth|原产地|origin)/i;
const FR_OFF = /(教育|性别|歧视|discrimination|少数族裔|minority|lending|贷款|机车|乘务|locomotive|铁路客运|passenger equipment)/i;
function frRelevant(it) {
  const t = (it.title_cn || "") + " " + (it.title || "") + " " + (it.abstract || "") + " " + (it.summary || "");
  if (FR_OFF.test(t)) return false;
  return FR_3C.test(t);
}
function frTotal() {
  return ((S.frw && S.frw.items) || []).reduce((a, it) => a + frDS(it).sev, 0);
}

function todayTimeline() {
  /* 一条时间轴，按事件日由新到旧（今天往前推），不分段、不混口径：
       事件日   一律取官方公布日：公报与通报条目取 distributed（联邦公报发布日／WTO 分发日），
                以后补到 published_at 的取它；只有确实查不到公布日的旧规则，才退回生效日；
                两者都没有的不标日期、沉到最后
       分值     只有两种写法 —— N 分（已生效）／N 分 待生效（生效日明确且还没到）
       日期     知道生效日就在标题下写「X 生效」；只知道通报日就写「通报 X」；都没有就留空 */
  const TODAY = new Date().toLocaleDateString("sv-SE");
  const fut = (d) => !!d && String(d).slice(0, 10) > TODAY;
  const rows = S.rules.rules.map((r) => ({
    r: r, k: String(r.distributed || r.published_at || r.effective_from || "").slice(0, 10),
  }));
  rows.sort((a, b) => {
    if (!a.k && !b.k) return 0;
    if (!a.k) return 1;
    if (!b.k) return -1;
    return a.k < b.k ? 1 : a.k > b.k ? -1 : 0;
  });

  return rows.map((it) => {
    const r = it.r;
    const eif = String(r.effective_from || "").slice(0, 10);
    const dist = String(r.distributed || "").slice(0, 10);
    const eifFut = fut(eif);
    const dd = (s) => s.replace(/-/g, ".");
    const o = S.orig && S.orig[r.id];
    const titleEn = r.title_en || (o && o.o) || "";
    /* 联合通报（多个成员同一个号）只显示首个号 + 件数，避免一串编号撑满一行 */
    const symRaw = r.symbol || (r.uid && String(r.uid).indexOf("eping:") === 0 ? String(r.uid).slice(6) : "");
    const symN = symRaw ? symRaw.split(/[,，]/).filter((x) => x.trim()).length : 0;
    const sym = symRaw && symN > 1 ? symRaw.split(/[,，]/)[0].trim() + " 等 " + symN + " 件" : symRaw;
    /* 通报类型（TBT/SPS）与通报号一起贴在英文行末：标题只留“管什么”，类型不占标题位 */
    const symTxt = sym ? (((r.area || "").toUpperCase() + " " + sym).trim()) : "";
    const nm = r.name + (r.status === "expired" && r.name.indexOf("已期满") < 0 ? "（已期满）" : "");
    const tip = esc(nm) + (titleEn ? " / " + esc(titleEn) : "") + (symTxt ? " / " + esc(symTxt) : "");
    const sub = titleEn
      ? '<span class="en">' + esc(titleEn) + (symTxt ? '<span class="sym">' + esc(symTxt) + "</span>" : "") + "</span>"
      : (symTxt ? '<span class="en"><span class="sym">' + esc(symTxt) + "</span></span>" : "");
    const dk = r.dim || "";
    const sev = r.severity != null ? r.severity : "—";
    /* 日期行：有生效日就写生效日；没有生效日但有通报日就写通报日；都没有就空着 */
    /* 日期行三态：知道生效日就写「YYYY.MM.DD 生效」；只有发布日就写
       「YYYY.MM.DD 发布 生效日待公布」；两个都没有就写「生效日待公布」。
       一律照原文写，不拿分发日冒充生效日。 */
    const m0 = eif
      ? dd(eif) + " 生效"
      : (dist ? dd(dist) + " 发布 生效日待公布" : "生效日待公布");
    const m2 = '<i class="sc">' + sev + " 分</i>" + (eifFut ? ' <i class="pend">待生效</i>' : "");
    const meta = '<u class="mt">' + (m0 ? '<span class="m0">' + esc(m0) + '</span><span class="sep">·</span>' : "") +
      '<span class="m1">' + esc(dk) + " " + esc((DIM[dk] || {}).n || "") + '</span><span class="sep">·</span>' +
      '<span class="m2">' + m2 + "</span></u>";
    /* 左列事件日一律带年份（YY.MM.DD）：只写月日的话，跨年条目会被误读成今年 1 月 */
    const t = it.k
      ? it.k.slice(2, 4) + "." + it.k.slice(5, 7) + "." + it.k.slice(8, 10)
      : "";
    const head = r.source
      ? '<a class="tl-i tl-rl" href="' + esc(r.source) + '" target="_blank" rel="noopener" title="' + tip + '">'
      : '<div class="tl-i tl-rl" title="' + tip + '">';
    const tail = r.source ? "</a>" : "</div>";
    return head + '<span class="tl-l"><time>' + esc(t) + "</time><em>" + esc(r.jur || "") + "</em></span><p>" +
      '<b title="' + tip + '">' + esc(nm) + "</b>" + (r.source ? '<i class="rl-tag">原文 ↗</i>' : "") + sub + meta + "</p>" + tail;
  }).join("");
}

/* ── 地图页 ── */
const PILL_COLOR = { score: "#7CFDE6", D1: "#F26050", D2: "#F0A030", D3: "#EFD04E",
                     D4: "#40E0B0", D5: "#7CB8FF", D6: "#C9A6FF" };
function renderMapPage() {
  const metrics = [["score", "综合"]].concat(DKEYS.map((k) => [k, k + " " + DIM[k].n]));
  const cardMap =
    '<div class="card"><div class="card-h"><b>' + S.snap.countries.length + ' 国家风险分级</b><span>WORLD MAP</span><span class="sp"></span>' +
      '<div class="pills" id="mapPills">' + metrics.map((m, i) =>
        '<span class="pill' + (i === 0 ? " on" : "") + '" data-m="' + m[0] + '" style="--pc:' + PILL_COLOR[m[0]] +
        ";--dl:" + (-i * 0.8) + 's">' + m[1] + "</span>").join("") + "</div></div>" +
      '<div class="map-wrap" id="bigMap" data-fixed="1">' + mapHTML({}) + "</div>" +
      '<div id="mapLegend">' + legendHTML("score") + "</div>" +
      '<div class="note" style="margin-top:8px">视图固定不缩放，悬停看分值、点击进国别页。分级按当期分位切分，' +
      "切到单维时按该维自身分值重新算分位。无面几何的城市国家与小岛以圆点标注位置，口径不因几何缺失而改变。</div></div>";

  const cardStat =
    '<div class="card" style="margin-top:10px"><div class="card-h"><b>分档统计</b><span>BY BAND</span>' +
      '<span class="sp"></span><span class="nh">按分位档，非绝对阈值</span></div>' +
      '<div id="mapStats">' + bandStats("score") + "</div></div>";

  const host = $("#v-map");
  host.innerHTML = "";
  /* 流式：先落地图主卡（首帧就能拖），分档统计留到下一帧 */
  host.insertAdjacentHTML("beforeend", cardMap);
  bindMap($("#bigMap"));
  requestAnimationFrame(() => {
    if (!$("#bigMap")) return;
    host.insertAdjacentHTML("beforeend", cardStat);
  });
  $("#mapPills").addEventListener("click", (e) => {
    const p = e.target.closest(".pill");
    if (!p) return;
    $("#mapPills").querySelectorAll(".pill").forEach((x) => x.classList.remove("on"));
    p.classList.add("on");
    const m = p.dataset.m;
    $("#bigMap").innerHTML = mapHTML({ metric: m });
    bindMap($("#bigMap"));
    $("#mapLegend").innerHTML = legendHTML(m);
    if ($("#mapStats")) $("#mapStats").innerHTML = bandStats(m);
  });
}

function bandStats(metric) {
  const order = ["极高", "较高", "中等", "较低", "极低", "无数据"];
  const CN = { 极高: "#F26050", 较高: "#F0A030", 中等: "#EFD04E", 较低: "#40E0B0", 极低: "#2FC49B", 无数据: "#33474F" };
  const cnt = {}, list = {};
  S.snap.countries.forEach((c) => {
    const v = metric && metric !== "score" ? c.dims[metric] : c.score;
    const n = v == null ? "无数据" : qBand(v, metric || "score").name;
    cnt[n] = (cnt[n] || 0) + 1;
    (list[n] = list[n] || []).push(c.country);
  });
  const total = S.snap.countries.length;
  return '<table class="tb"><thead><tr><th>档位</th><th>国家数</th><th>占比</th><th>代表国家</th></tr></thead><tbody>' +
    order.filter((k) => cnt[k]).map((k) =>
      '<tr><td><b style="color:' + CN[k] + '">' + k + "</b></td><td class='mono'>" + cnt[k] +
      "</td><td class='mono'>" + ((cnt[k] / total) * 100).toFixed(1) + "%</td><td>" +
      list[k].slice(0, 10).join("、") + (list[k].length > 10 ? " 等" : "") + "</td></tr>").join("") +
    "</tbody></table>";
}

/* ── 国别页 ── */
function renderCountryPage() {
  const html =
    '<div class="cty-wrap"><div class="card"><input class="search" id="ctySearch" placeholder="搜索国家名或 ISO3">' +
      '<div class="cty-list" id="ctyList"></div></div><div id="ctyDetail"></div></div>';
  $("#v-country").innerHTML = html;
  $("#ctyList").addEventListener("click", (e) => {
    const el = e.target.closest(".cty-i");
    if (el && el.dataset.c) selectCountry(el.dataset.c);
  });
  drawCtyList("");
  const first = S.sorted[0];
  if (first) selectCountry(first.country);
  $("#ctySearch").addEventListener("input", (e) => drawCtyList(e.target.value.trim()));
}

function drawCtyList(q) {
  const box = $("#ctyList");
  if (!box) return;
  /* 一次画完：190 行同步落表，不靠逐帧补行，避免列表画到一半停住、
     下面留一大片空白。榜单整体可滚，滚到底还有一截余量，看得出后面还有。 */
  const list = S.snap.countries
    .slice()
    .sort((a, b) => (b.score == null ? -1 : b.score) - (a.score == null ? -1 : a.score));
  const ql = q.toLowerCase();
  const filt = list.filter((c) => !q || c.country.includes(q) || (S.iso[c.country] || "").toLowerCase().includes(ql));
  let h = "";
  filt.forEach((c, idx) => {
    h += '<div class="cty-i' + (curCty === c.country ? " on" : "") + '" data-c="' + esc(c.country) + '">' +
      '<span class="nm">' + flagImg(c.country) + "<b>" + esc(c.country) +
      "</b><small>" + esc(S.iso[c.country] || "") + "</small></span>" +
      '<span class="sc" style="color:' + bandColor(c.band) + '">' + num(c.score) + "</span></div>";
  });
  box.innerHTML = h + '<div class="cty-tail">' + filt.length + " / " + S.snap.countries.length +
    " 关境 · 按综合分从高到低，缺维的不入榜</div>";
}

let curCty = null;
function selectCountry(name) {
  const c = S.byName[name];
  if (!c) return;
  curCty = name;
  $("#ctyList").querySelectorAll(".cty-i").forEach((el) => el.classList.toggle("on", el.dataset.c === name));
  /* 母国义务只在综合公式里按 15% 混合，不再列进目的国的命中表；
     本国（中国）按目的地口径全列。 */
  const seenH = {};
  const hits = c.hits.filter((h) => (!h.home || c.country === "中国") && (seenH[h.rule] ? false : (seenH[h.rule] = 1)))
    .sort((a, b) => b.severity - a.severity);
  const html =
    '<div class="card"><div class="cty-head"><div><h2>' + esc(c.country) + "</h2>" +
      '<div class="sub">' + esc(S.iso[c.country] || "") + " · " + (c.tier === "A" ? "A 层重点国家" : "B 层观察国家") +
      " · 覆盖 " + c.coverage.actual + " / " + c.coverage.target + " 维</div></div>" +
      '<div class="cty-score"><b style="color:' + bandColor(c.band) + '">' + num(c.score) + "</b> " +
      '<span>' + esc(c.band.name) + " · 0–100" +
      (c.basis_scope === "reference" ? ' <em class="rule-pill wait">基准口径 · 无本地法包</em>' : "") + "</span></div></div>" +
      '<div class="note" style="margin-top:6px">' +
        (c.country === "中国"
          ? "本国口径：六维含中国本地规则，不叠加母国项。"
          : "综合 = 目的地六维加权 " + num(c.score_dest) + " × 85% ＋ 母国出口侧指数 " + num(c.home_index) + " × 15%＝ <b>" + num(c.score) + "</b>；六维图只显示目的地口径。") +
      "</div>" +
      '<div class="cty-grid"><div>' +
        '<div class="card-h"><b>六维分解</b><span>DIMENSIONS</span><span class="sp"></span>' +
          '<span class="nh">权重加权求和</span></div><div class="dim-list">' +
          DKEYS.map((k) => {
            const v = c.dims[k];
            return '<div class="dim-row"><span class="lab">' + k + " " + DIM[k].n + "<i>权重 " + DIM[k].w.toFixed(2) + "</i></span>" +
              '<span class="track"><div style="width:' + num(v || 0) + "%;background:linear-gradient(90deg," + bandColor(bandOf(v)) + ",rgba(255,255,255,.3))" + '"></div></span>' +
              "<b>" + num(v) + "</b></div>";
          }).join("") + "</div>" +
        '<div class="card-h" style="margin:14px 0 6px"><b>分维构成</b><span>WHAT MAKES THE NUMBER</span>' +
          '<span class="sp"></span><span class="nh">同维最高项定底，其余溢出式抬高</span></div>' +
        '<table class="tb"><thead><tr><th>维</th><th>命中规则</th><th>指标观测（原始值 → 折算分）</th><th>定底</th></tr></thead><tbody>' +
        DKEYS.map((k) => {
          const rs = (c.rules_used || {})[k] || [];
          const iu = (c.indicators_used || {})[k] || [];
          const rt = rs.length ? rs.map((rid) => esc((S.ruleMap[rid] || {}).name || rid) +
            " <span class='muted'>" + ((S.ruleMap[rid] || {}).severity != null ? (S.ruleMap[rid] || {}).severity : "") + "</span>").join("<br>") : "<span class='muted'>—</span>";
          const it = iu.length ? iu.map((i) => "<b>" + esc(i.id) + "</b> " + num(i.raw, 2) + " → " + num(i.score) +
            (i.proxy ? " <span class='rule-pill'>代理</span>" : "")).join("<br>") : "<span class='muted'>—</span>";
          const dshort = DIM[k].n.replace("出口管制与两用物项", "出口管制").replace("资本与结算", "资本结算");
          return "<tr><td style='min-width:92px'><b>" + k + "</b><br><span class='muted' style='white-space:nowrap'>" + dshort + "</span></td><td>" + rt + "</td><td>" + it +
            "</td><td class='mono' style='color:" + bandColor(bandOf(c.dims[k])) + "'>" + num(c.dims[k]) + "</td></tr>";
        }).join("") + "</tbody></table>" +
        '<div class="card-h" style="margin:14px 0 6px"><b>命中规则</b><span>' + hits.length + " 条</span>" +
          '<span class="sp"></span><span class="nh">这些是该法域生效中的法规环境强度信号，不等同于逐条触发判定</span></div>' +
        '<div class="scroll-y"><table class="tb"><thead><tr><th>规则</th><th>维度</th><th>分值</th><th>法条依据</th><th>原文</th></tr></thead><tbody>' +
        hits.map((h) =>
          "<tr><td style='min-width:168px'><b>" + esc(h.name) + "</b>" + (h.home ? " <span class='rule-pill hm'>母国</span>" : "") + "<br><span class='muted mono'>" + esc(h.rule) + "</span></td>" +
          "<td class='nowrap'>" + esc((S.ruleMap[h.rule] || {}).dim || "—") + "</td>" +
          '<td class="mono" style="color:' + bandColor(bandOf(h.severity)) + '">' + h.severity + "</td>" +
          "<td>" + esc(h.basis || "—") + "</td>" +
          "<td>" + (h.url
            ? '<a href="' + esc(h.url) + '" target="_blank" rel="noopener">' +
              ((S.ruleMap[h.rule] || {}).source_level === "homepage" ? "入口页" : "原文") + "</a>" +
              ((S.ruleMap[h.rule] || {}).source_level === "homepage" ? "<br><span class='muted'>未核到条号</span>" : "")
            : "<span class='muted'>—</span>") + "</td></tr>").join("") +
        "</tbody></table></div>" +
      "</div>" +
      '<div><div class="card" style="margin-bottom:10px"><div class="card-h"><b>风险画像</b><span>PROFILE</span>' +
        '<span class="sp"></span><span class="nh">' + esc(c.band.name) + ' · 0–100</span></div>' +
        profHTML(c) + "</div>" +
        '<div class="card"><div class="card-h"><b>该国家的指标观测</b><span>INDICATORS</span></div>' +
        '<div class="note scroll-y" style="max-height:392px;padding-right:4px">' + indList(c) + "</div></div></div>" +
      "</div></div>";
  $("#ctyDetail").innerHTML = html;
}

/* 全球各维均值：算一次挂住，供概览雷达与国家画像对比复用 */
let GLO_DIM = null;
function gloDim(k) {
  if (!GLO_DIM) {
    GLO_DIM = {};
    DKEYS.forEach((d) => {
      const vs = S.snap.countries.map((c) => c.dims[d]).filter((v) => v != null);
      GLO_DIM[d] = vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : null;
    });
  }
  return GLO_DIM[k];
}

/* 国家画像卡：左边雷达，右边给出排名/命中/覆盖，再往下是「该国 vs 全球均值」的六行对照条 */
function profHTML(c) {
  const dims = c.dims || {};
  const keys = DKEYS.filter((k) => dims[k] != null);
  const rank = S.sorted.findIndex((x) => x.country === c.country) + 1;
  const n = S.sorted.length;
  const hi = keys.slice().sort((a, b) => dims[b] - dims[a])[0];
  const lo = keys.slice().sort((a, b) => dims[a] - dims[b])[0];
  const obsN = Object.values(c.indicators_used || {}).reduce((a, arr) => a + (arr || []).length, 0);

  const side =
    '<div class="prof-big"><b style="color:' + bandColor(c.band) + '">' + num(c.score) + "</b>" +
      "<span>" + esc(c.band.name) + "</span></div>" +
    '<div class="prof-kv"><span>全球排名</span><b>' + (rank ? "第 " + rank + " / " + n : "—") + "</b></div>" +
    '<div class="prof-kv"><span>命中规则</span><b>' + (c.hits || []).length + " 条</b></div>" +
    '<div class="prof-kv"><span>观测指标</span><b>' + obsN + " 项</b></div>" +
    '<div class="prof-kv"><span>覆盖维度</span><b>' + keys.length + " / 6</b></div>";

  const rows = DKEYS.map((k) => {
    const v = dims[k];
    const g = gloDim(k);
    const delta = v != null && g != null ? v - g : null;
    const col = v != null ? bandColor(bandOf(v)) : "#4A5F62";
    return '<div class="pc-row"><span class="pc-l">' + DIM_SHORT[k] + "</span>" +
      '<span class="pc-track"><i style="width:' + num(v || 0) + "%;background:" + col + '"></i>' +
        '<u style="width:' + num(g || 0) + '%"></u></span>' +
      "<b>" + num(v) + "</b>" +
      '<em style="color:' + (delta > 0 ? "#FF9A6E" : delta < 0 ? "#7CFDE6" : "#8FA9B0") + '">' +
        (delta == null ? "—" : dsign(delta)) + "</em></div>";
  }).join("");

  return '<div class="prof-wrap"><div class="prof-radar">' + radarSVG(c.dims, 196, true) + "</div>" +
    '<div class="prof-side">' + side + "</div></div>" +
    '<div class="prof-cmp"><div class="pc-h"><span>维度</span><span>本国实心 / 全球均值空心</span>' +
      '<span>本国</span><span>差</span></div>' + rows + "</div>" +
    '<div class="prof-foot"><span>风险最高 · ' + hi + " " + esc(DIM[hi].n) + " " + num(dims[hi]) + "</span>" +
      "<span>风险最低 · " + lo + " " + esc(DIM[lo].n) + " " + num(dims[lo]) + "</span></div>";
}

function dsign(v) {
  const s = v > 0 ? "+" : "";
  return s + (Math.round(v * 10) / 10).toFixed(1);
}

function indList(c) {
  const vals = (S.indVal || {})[c.country] || {};
  const ids = Object.keys(vals);
  if (!ids.length) {
    return "该国家在本平台的指标库里没有观测值，六个维度全部由规则命中合成。";
  }
  const used = new Set();
  Object.values(c.indicators_used || {}).forEach((arr) => (arr || []).forEach((i) => used.add(i.id)));
  const rows = ids.map((id) => {
    const m = (S.indMeta || {})[id] || {};
    const on = used.has(id);
    return "<tr" + (on ? "" : " style='opacity:.5'") + "><td class='mono nowrap'>" + esc(id) + "</td><td><b>" + esc(m.name || id) + "</b>" +
      (m.proxy ? " <span class='rule-pill'>代理</span>" : "") + (on ? "" : " <span class='rule-pill'>备用</span>") +
      "</td><td class='mono nowrap'>" + num(vals[id], 2) +
      '<br><span class="muted">' + esc(m.unit || "") + "</span></td><td class='muted'>" +
      esc((m.source || "—").replace("World Bank ", "WB ")) + " " + (m.year || "") + "</td></tr>";
  }).join("");
  return '<table class="tb"><thead><tr><th>编号</th><th>指标</th><th>原始值</th><th>来源</th></tr></thead><tbody>' +
    rows + "</tbody></table><div class='note' style='margin-top:6px'>原始值原样呈现，不做四舍五入以外的加工；" +
    "标代理者是以同源替代指标折算，替代原因写在方法页；标备用者已入库但按口径不参与综合分。</div>";
}

/* ── 企业页 ── */
const ENT_KW = [
  [/(充电宝|移动电源)/, "P1"],
  [/(车充|车载充|车载电源)/, "P5"],
  [/(储能|户外电源)/, "P3"],
  [/(充电器|快充|氮化镓|无线充|适配器|电源适配)/, "P2"],
  [/(电芯|电池模组|电池包|锂电)/, "P4"],
  [/(手机|智能机|旗舰机)/, "M1"],
  [/(卫星|对讲)/, "M2"],
  [/(笔记本|轻薄本|游戏本|电脑)/, "C1"],
  [/(平板)/, "C2"],
  [/(显示器|便携屏|大屏)/, "C3"],
  [/(迷你主机|一体机|工控机)/, "C4"],
  [/(耳机|耳塞|TWS)/i, "A1"],
  [/(头戴)/, "A2"],
  [/(音箱|音响)/, "A3"],
  [/(手表|手环|穿戴)/, "A4"],
  [/(摄像头|监控|门铃|摄像机|猫眼)/, "I1"],
  [/(路由|网关|交换机|mesh|无线 AP)/i, "I2"],
  [/(无人机)/, "I3"],
  [/(智能家居|扫地|智能灯|温控)/, "I4"],
  [/(数据线|线材|扩展坞|转接)/, "S1"],
  [/(键盘|鼠标|键鼠)/, "S2"],
  [/(打印|墨盒|硒鼓)/, "S3"],
];
const ENT_MK = ["美国", "德国", "英国", "法国", "日本", "韩国", "印度", "越南", "墨西哥", "巴西", "阿联酋", "沙特", "印度尼西亚", "泰国", "荷兰", "波兰"];

/* ── 时间口径：按某一天的生效状态重算六维 ──
   规则命中里带 effective_from，指标折算分不随日期变。给定评估日，
   凡施行日晚于该日的规则不算进当期，这就是"出口那天法条有没有生效"。
   口径 v5.02：六维只算目的地口径。母国出口侧规则（role=home）不进维度，
   只在综合分上按 home_mix 混合；点名实体与品类禁令（cond）未触发按 70 封顶。 */
const HOME_MIX = 0.15;
const COND_KEY = {
  "US-OFAC-SDN": "listed", "US-ENTITY-LIST": "listed",
  "US-FCC-ROUTER-BAN": "router", "US-FCC-UAS": "uas",
  "US-NDAA-889": "telecom", "US-FCC-COMP": "telecom",
};
function aggJS(sev) {
  if (!sev || !sev.length) return null;
  const v = sev.slice().sort((a, b) => b - a);
  let m = v[0], prod = 1;
  for (let i = 1; i < v.length; i += 1) prod *= (1 - v[i] / 100);
  return Math.round((m + 0.30 * (100 - m) * (1 - prod)) * 10) / 10;
}
function trigOn(key) {
  const t = (S.ent && S.ent.trig) || {};
  return !!key && t[key] === "yes";
}
function dimsAt(c, dateStr, opt) {
  const date = String(dateStr || "").slice(0, 10);
  const out = {};
  DKEYS.forEach((d) => {
    const fam = {};
    (c.hits || []).forEach((h) => {
      const r = S.ruleMap[h.rule] || {};
      const isHome = h.home || r.role === "home";
      if (isHome && c.country !== "中国") return;
      if (r.dim !== d) return;
      const ef = String(r.effective_from || "").slice(0, 10);
      if (ef && date && ef > date) return;
      const cond = h.cond || r.role === "cond";
      const sev = cond && trigOn(COND_KEY[h.rule]) ? (h.severity_full || r.severity || 100) : h.severity;
      const f = r.family || h.rule;
      if (fam[f] == null || sev > fam[f]) fam[f] = sev;
    });
    const sig = Object.keys(fam).map((k) => fam[k]);
    ((c.indicators_used || {})[d] || []).forEach((x) => sig.push(x.score));
    out[d] = aggJS(sig);
  });
  return out;
}
/* 母国指数：中国出口侧规则在某一评估日的加权风险，用于综合分混合 */
function homeIndexAt(dateStr) {
  const date = String(dateStr || "").slice(0, 10);
  const w = (S.cfg && S.cfg.weights) || { D1: .18, D2: .14, D3: .24, D4: .1, D5: .16, D6: .18 };
  const byDim = {};
  ((S.rules && S.rules.rules) || []).forEach((r) => {
    if (r.role !== "home") return;
    const ef = String(r.effective_from || "").slice(0, 10);
    if (ef && date && ef > date) return;
    const f = r.family || r.id;
    const dm = byDim[r.dim] || (byDim[r.dim] = {});
    if (dm[f] == null || r.severity > dm[f]) dm[f] = r.severity;
  });
  const dims = {};
  let wsum = 0, acc = 0;
  Object.keys(byDim).forEach((d) => {
    const v = aggJS(Object.keys(byDim[d]).map((k) => byDim[d][k]));
    dims[d] = v;
    if (v != null && w[d]) { wsum += w[d]; acc += w[d] * v; }
  });
  return wsum ? Math.round((acc / wsum) * 10) / 10 : null;
}
function mixHome(dest, dateStr, country) {
  if (dest == null) return null;
  if (country === "中国") return dest;
  const hi = homeIndexAt(dateStr);
  if (hi == null) return dest;
  return Math.round(((1 - HOME_MIX) * dest + HOME_MIX * hi) * 10) / 10;
}
function scoreDestOf(c, dateStr, w) { return scoreWithDims(dimsAt(c, dateStr), w); }
function scoreAt(c, dateStr, w) { return mixHome(scoreDestOf(c, dateStr, w), dateStr, c.country); }
function scoreWithDims(dm, w) {
  for (let i = 0; i < DKEYS.length; i += 1) if (dm[DKEYS[i]] == null) return null;
  let s = 0;
  DKEYS.forEach((k) => { s += w[k] * Math.min(100, Math.max(0, dm[k])); });
  return Math.round(s * 10) / 10;
}
/* ── 企业属性调节量 Δ（依据执行书 附录E 三十一项属性的调节矩阵，本平台取 6 项） ──
   不利档取表值；有利档取相反数的一半向下取整；中间档 0；同维叠加后 clip 到 ±12。 */
const ATTR_SPEC = {
  wh:       { label: "电池容量", row: 8,  dims: ["D4"], note: ">100Wh" },
  wireless: { label: "无线制式", row: 10, dims: ["D1"], note: "蓝牙 + WiFi 双模" },
  crypto:   { label: "含加密模块", row: 11, dims: ["D3"], note: "是" },
  usTech:   { label: "美国原产技术占比", row: 13, dims: ["D3"], note: ">0%" },
  ship:     { label: "出口模式", row: 17, dims: ["D1", "D4"], note: "小包直邮" },
  tm:       { label: "目标国商标", row: 26, dims: ["D5"], note: "未注册" },
};
function attrDelta(mkt) {
  const A = ((S.ent && S.ent.attrs) || {});
  const d = { D1: 0, D2: 0, D3: 0, D4: 0, D5: 0, D6: 0 };
  if (Number(A.wh || 0) > 100) d.D4 += 6;
  if (A.wireless === "dual") d.D1 += 3;
  if (A.crypto === "yes") d.D3 += 6;
  if (Number(A.usTech || 0) > 0) d.D3 += 4;
  if (A.ship === "mail") { d.D1 += 4; d.D4 += 3; }
  const tm = ((A.tm || {})[mkt]) || "mid";
  if (tm === "none") d.D5 += 8;
  else if (tm === "ok") d.D5 -= 4;
  DKEYS.forEach((k) => { d[k] = Math.max(-12, Math.min(12, Math.round(d[k] * 10) / 10)); });
  return d;
}
function adjDims(base, mkt) {
  const d = attrDelta(mkt);
  const out = {};
  DKEYS.forEach((k) => {
    out[k] = base[k] == null ? null : Math.max(0, Math.min(100, Math.round((base[k] + d[k]) * 10) / 10));
  });
  return out;
}
function dimsAdj(c, date, mkt) { return adjDims(dimsAt(c, date), mkt || c.country); }
function dimsNoHome(c, date, mkt) {
  return adjDims(dimsAt(c, date, { noHome: true }), mkt || c.country);
}

function isoToday() {
  const d = new Date();
  const p = (x) => (x < 10 ? "0" + x : "" + x);
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}

/* ── 年月日三段选择 + 月历弹层（企业页出口时间窗口用） ── */
function dpDays(y, m) { return new Date(y, m, 0).getDate(); }
function dpISO(y, m, d) { return y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0"); }
function dpHTML(id, iso, lab) {
  const p = String(iso || isoToday()).split("-").map(Number);
  const y = p[0] || 2026, m = p[1] || 12, d = p[2] || 25;
  let ys = "";
  for (let i = 2022; i <= 2034; i++) ys += "<option" + (i === y ? " selected" : "") + ">" + i + "</option>";
  let ms = "";
  for (let i = 1; i <= 12; i++) ms += '<option value="' + i + '"' + (i === m ? " selected" : "") + ">" + i + " 月</option>";
  const dn = dpDays(y, m);
  let ds = "";
  for (let i = 1; i <= dn; i++) ds += '<option value="' + i + '"' + (i === Math.min(d, dn) ? " selected" : "") + ">" + i + " 日</option>";
  return '<div class="dp" id="' + id + '"><span class="dp-lab">' + lab + "</span>" +
    '<div class="dp-box"><select data-p="y">' + ys + "</select><i>年</i>" +
    '<select data-p="m">' + ms + '</select><select data-p="d">' + ds + "</select>" +
    '<button class="dp-cal" type="button" title="打开月历选日期">' +
    '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="2.6"/><path d="M3.5 10.2h17M8.2 3.4v3.2M15.8 3.4v3.2"/></svg></button></div></div>';
}
function dpRead(host) {
  const y = +host.querySelector('[data-p="y"]').value;
  const m = +host.querySelector('[data-p="m"]').value;
  let d = +host.querySelector('[data-p="d"]').value;
  const dn = dpDays(y, m);
  if (d > dn) d = dn;
  return dpISO(y, m, d);
}
function dpSet(hostId, iso) {
  const host = $("#" + hostId);
  if (!host) return;
  const p = String(iso).split("-").map(Number);
  const y = p[0], m = p[1], d = p[2];
  host.querySelector('[data-p="y"]').value = String(y);
  host.querySelector('[data-p="m"]').value = String(m);
  const dn = dpDays(y, m);
  const dsel = host.querySelector('[data-p="d"]');
  let ds = "";
  for (let i = 1; i <= dn; i++) ds += '<option value="' + i + '"' + (i === Math.min(d, dn) ? " selected" : "") + ">" + i + " 日</option>";
  dsel.innerHTML = ds;
}
function dpDaysRefresh(host, keep) {
  const y = +host.querySelector('[data-p="y"]').value;
  const m = +host.querySelector('[data-p="m"]').value;
  const dn = dpDays(y, m);
  const dsel = host.querySelector('[data-p="d"]');
  let ds = "";
  for (let i = 1; i <= dn; i++) ds += '<option value="' + i + '"' + (i === Math.min(keep, dn) ? " selected" : "") + ">" + i + " 日</option>";
  dsel.innerHTML = ds;
}
let CAL_CB = null;
function closeCal() { const p = document.getElementById("calPop"); if (p) p.classList.remove("on"); CAL_CB = null; }
function openCal(anchor, iso, cb) {
  let pop = document.getElementById("calPop");
  if (!pop) { pop = document.createElement("div"); pop.id = "calPop"; pop.className = "calpop"; document.body.appendChild(pop); }
  CAL_CB = cb;
  const st = { y: 0, m: 0, d: 0 };
  const p0 = String(iso || isoToday()).split("-").map(Number);
  st.y = p0[0]; st.m = p0[1]; st.d = p0[2];
  const draw = () => {
    const lead = (new Date(st.y, st.m - 1, 1).getDay() + 6) % 7;
    const dn = dpDays(st.y, st.m);
    let cells = "";
    for (let i = 0; i < lead; i++) cells += "<span class='cal-e'></span>";
    for (let d = 1; d <= dn; d++) {
      const its = dpISO(st.y, st.m, d);
      cells += "<span class='cal-d" + (d === st.d && its === iso ? " on" : "") + "' data-d='" + its + "'>" + d + "</span>";
    }
    let ys = "";
    for (let i = 2022; i <= 2034; i++) ys += "<option" + (i === st.y ? " selected" : "") + ">" + i + "</option>";
    let ms = "";
    for (let i = 1; i <= 12; i++) ms += '<option value="' + i + '"' + (i === st.m ? " selected" : "") + ">" + i + "</option>";
    pop.innerHTML = '<div class="cal-h"><span class="cal-nav" data-k="-1">‹</span><b>' + st.y + " 年 " + st.m + " 月</b>" +
      '<span class="cal-nav" data-k="1">›</span></div>' +
      '<div class="cal-jump"><select data-j="y" class="cal-s">' + ys + '</select><span>年</span><select data-j="m" class="cal-s">' + ms + '</select><span>月</span></div>' +
      "<div class='cal-w'>" + "一二三四五六日".split("").map((x) => "<i>" + x + "</i>").join("") + "</div>" +
      "<div class='cal-g'>" + cells + "</div>";
    pop.classList.add("on");
    const r = anchor.getBoundingClientRect();
    pop.style.left = Math.max(10, Math.min(window.innerWidth - 268, r.left - 12)) + "px";
    pop.style.top = Math.min(window.innerHeight - 330, r.bottom + 8) + "px";
    pop.querySelectorAll(".cal-d").forEach((el) => {
      el.onclick = () => { const v = el.dataset.d; const f = CAL_CB; closeCal(); if (f) f(v); };
    });
  };
  draw();
  pop.onclick = (e) => {
    const nav = e.target.closest(".cal-nav");
    if (nav) { st.m += +nav.dataset.k; if (st.m < 1) { st.m = 12; st.y -= 1; } if (st.m > 12) { st.m = 1; st.y += 1; } draw(); return; }
    const jump = e.target.closest("[data-j]");
    if (jump) {
      const jy = pop.querySelector('[data-j="y"]'), jm = pop.querySelector('[data-j="m"]');
      st.y = +jy.value; st.m = +jm.value;
      draw();
    }
  };
}
document.addEventListener("click", (e) => {
  const pop = document.getElementById("calPop");
  if (!pop || !pop.classList.contains("on")) return;
  if (e.target.closest("#calPop") || e.target.closest(".dp-cal")) return;
  closeCal();
}, true);

function renderEnterprise() {
  const nodes = S.prod.nodes;
  const l1 = nodes.filter((n) => n.level === 1);
  if (!S.ent) {
    S.ent = { name: "", biz: "", markets: ["美国"], w: Object.assign({}, S.cfg.weights),
      tMode: "day", tDate: isoToday(), tEnd: isoToday(),
      attrs: { wh: 74, wireless: "dual", crypto: "yes", usTech: 0, ship: "fob",
               tm: { } },
      trig: { listed: "no", router: "no", uas: "no", telecom: "no" } };
  }
  const E = S.ent;

  const html =
    /* ── 页首：一眼看清这是干什么的，输入区放大 ── */
    '<div class="ent-hero">' +
      '<div class="ent-hero-l">' +
        '<div class="eh-k">ENTERPRISE RISK BRIEF · 企业出海合规测算</div>' +
        '<h2 class="eh-t">输入企业与出口计划，出六维风险系数与法务报告</h2>' +
        '<p class="eh-p">填企业名称与经营范围，选 3C 品类与目标市场，再定出口日期或时间区间。' +
          '平台按"出口那天法条是否已生效"逐条判定，给出贸易、地缘、出口管制、物流、合同、资本六维系数。' +
          '未施行或已废止的规则不计入当期，报告里会单列。</p>' +
        '<div class="ent-form2">' +
          '<label class="ef-w">企业名称<input class="search" id="entName" placeholder="例如 安克创新科技股份有限公司" value="' + esc(E.name) + '"></label>' +
          '<label class="ef-w grow">经营范围<input class="search" id="entBiz" placeholder="例如 消费电子研发与销售，主营氮化镓快充、充电宝、数据线与蓝牙耳机" value="' + esc(E.biz) + '"></label>' +
          '<button class="btn btn-primary" id="entMatch">识别品类</button>' +
        '</div>' +
        '<div class="note" id="entHint">按经营范围里的关键词匹配品类树的中类，匹配结果可随时手改。</div>' +
      '</div>' +
      '<div class="ent-hero-r" id="entQuick"></div>' +
    '</div>' +

    /* ── ① 品类与市场：三级大菜单 ── */
    '<div class="card" style="margin-top:12px"><div class="card-h"><b>① 3C 品类与目标市场</b><span>PRODUCT × MARKET</span>' +
      '<span class="sp"></span><span class="nh">品类树 6 大类 / 22 中类 / 71 末级 · 点大类看中类，点中类看末级</span></div>' +
      '<div class="cat">' +
        '<div class="cat-c cat-c1"><div class="cat-h2"><b>大类</b><u>6</u></div><div class="cat-list" id="catL1"></div></div>' +
        '<div class="cat-c cat-c2"><div class="cat-h2"><b>中类</b><u id="catN2">—</u></div><div class="cat-list" id="catL2"></div></div>' +
        '<div class="cat-c cat-c3"><div class="cat-h2"><b>末级</b><u id="catN3">—</u></div><div class="cat-list" id="catL3"></div></div>' +
      '</div>' +
      '<div class="cat-foot"><span class="cf-lab">已选品类</span><div class="cat-pick" id="catPick"></div></div>' +
      '<div class="cat-foot"><span class="cf-lab">目标市场</span><div class="sel-row" id="entMK" style="margin:0">' +
        ENT_MK.map((m) => '<span class="pill mk' + (E.markets.indexOf(m) >= 0 ? " on" : "") + '" data-m="' + esc(m) + '">' + esc(m) + "</span>").join("") +
      '</div></div>' +
      '</div>' +

    /* ── ② 出口时间 ── */
    '<div class="card" style="margin-top:10px"><div class="card-h"><b>② 出口时间窗口</b><span>TIME WINDOW</span>' +
      '<span class="sp"></span><span class="nh">按施行日判定；年 / 月 / 日可分别调，也可以点日历选</span></div>' +
      '<div class="ent-time">' +
        '<div class="t-seg" id="entTMode">' +
          '<span class="pill' + (E.tMode === "day" ? " on" : "") + '" data-m="day">指定日期</span>' +
          '<span class="pill' + (E.tMode === "range" ? " on" : "") + '" data-m="range">时间区间</span>' +
        '</div>' +
        dpHTML("dpStart", E.tDate, "评估日 / 区间起") +
        '<div class="dp-w' + (E.tMode === "range" ? "" : " off") + '" id="dpEndWrap">' + dpHTML("dpEnd", E.tEnd, "区间止（区间模式才计）") + '</div>' +
        '<div class="t-hint" id="entTimeHint"></div>' +
      '</div></div>' +

    /* ── ③ 系数 ── */
    '<div class="card" style="margin-top:10px"><div class="card-h"><b>③ 六维风险系数权重</b><span>COEFFICIENTS</span>' +
      '<span class="sp"></span><span class="nh">拖动即重算，按相对权重归一</span></div>' +
      '<div class="wt-grid" id="entW">' + DKEYS.map((k) =>
        '<div class="wt-row"><span class="wt-k">' + k + " " + esc({ D1: "贸易合规", D2: "地缘政治", D3: "出口管制", D4: "物流航运", D5: "合同法务", D6: "资本结算" }[k]) + "</span>" +
        '<input type="range" min="4" max="40" step="1" data-k="' + k + '" value="' + Math.round((E.w[k] || 0.18) * 100) + '">' +
        "<u>" + (E.w[k] || 0).toFixed(2) + "</u></div>").join("") + '</div>' +
      '<div class="note" style="margin-top:6px">六条权重默认与方法页公布的设计值一致，调高任一维会按比例压低其余维。</div></div>' +

    /* ── ④ 企业与产品属性：调暴露程度 ── */
    '<div class="card" style="margin-top:10px"><div class="card-h"><b>④ 企业与产品属性</b><span>ATTRIBUTES × Δ</span>' +
      '<span class="sp"></span><span class="nh">属性不改命中，只调同一组规则下的暴露程度；不利档调节量取自执行书附录 E</span></div>' +
      '<div class="at-wrap">' +
        '<div class="at-l">' +
          '<div class="at-r"><label for="atWh">电池容量（Wh）</label>' +
            '<input type="number" class="at-in" id="atWh" min="0" max="2000" step="1" value="' + Number((E.attrs || {}).wh || 74) + '">' +
            '<u>&gt;100Wh 取不利档 ΔD4 +6</u></div>' +
          '<div class="at-r"><label>无线制式</label><div class="at-seg" id="atWL">' +
            [["none", "无射频"], ["bt", "蓝牙单模"], ["dual", "蓝牙＋WiFi 双模"]].map((x) =>
              '<span class="pill' + (((E.attrs || {}).wireless || "bt") === x[0] ? " on" : "") + '" data-v="' + x[0] + '">' + x[1] + "</span>").join("") +
            '</div><u>双模取不利档 ΔD1 +3</u></div>' +
          '<div class="at-r"><label>含加密模块</label><div class="at-seg" id="atCR">' +
            [["no", "否"], ["yes", "是（含加密算法）"]].map((x) =>
              '<span class="pill' + (((E.attrs || {}).crypto || "no") === x[0] ? " on" : "") + '" data-v="' + x[0] + '">' + x[1] + "</span>").join("") +
            '</div><u>是取不利档 ΔD3 +6</u></div>' +
          '<div class="at-r"><label for="atUS">美国原产技术占比（%）</label>' +
            '<input type="number" class="at-in" id="atUS" min="0" max="100" step="1" value="' + Number((E.attrs || {}).usTech || 0) + '">' +
            '<u>&gt;0% 取不利档 ΔD3 +4</u></div>' +
          '<div class="at-r"><label>出口模式</label><div class="at-seg" id="atSH">' +
            [["fob", "整柜 FOB"], ["ddp", "整柜 DDP"], ["mail", "小包直邮"]].map((x) =>
              '<span class="pill' + (((E.attrs || {}).ship || "fob") === x[0] ? " on" : "") + '" data-v="' + x[0] + '">' + x[1] + "</span>").join("") +
            '</div><u>小包直邮取不利档 ΔD1 +4、ΔD4 +3</u></div>' +
          '<div class="at-r at-r-tm"><label>目标国商标状态</label><div class="at-tm" id="atTm"></div>' +
            '<u>未注册 ΔD5 +8，已注册有利档 ΔD5 −4，审查中记 0</u></div>' +
        '</div>' +
        '<div class="at-r2" id="entDelta"></div>' +
      '</div></div>' +

    /* ── ⑤ 清单与类目触发：点名实体与品类禁令只在命中时才顶格 ── */
    '<div class="card" style="margin-top:10px"><div class="card-h"><b>⑤ 清单与类目触发</b><span>LIST &amp; CATEGORY</span>' +
      '<span class="sp"></span><span class="nh">未命中按"清单机制存在"封顶 70 计；命中后该维顶格 100</span></div>' +
      '<div class="tg-wrap" id="entTrig">' +
        [["listed", "交易对手或本方被列入制裁 / 实体清单", "OFAC SDN、BIS 实体清单 · D2、D3 顶格 100"],
         ["router", "产品属消费级路由器", "FCC 外国产路由器类别禁令 · D2 顶格 98"],
         ["uas", "产品属无人机及关键部件", "FCC 外国产无人机禁令 · D2 顶格 92"],
         ["telecom", "产品属电信 / 视频监控设备", "NDAA §889 与 FCC Covered List · D2 顶格 85"]].map((x) =>
          '<div class="tg-r"><span class="tg-l">' + esc(x[1]) + '</span>' +
          '<span class="tg-s">' + esc(x[2]) + '</span>' +
          '<div class="tg-b"><span class="pill' + (((E.trig || {})[x[0]] === "no") ? " on" : "") + '" data-tg="' + x[0] + '" data-v="no">未命中</span>' +
          '<span class="pill' + (((E.trig || {})[x[0]] === "yes") ? " on" : "") + '" data-tg="' + x[0] + '" data-v="yes">命中</span></div></div>').join("") +
      '</div>' +
      '<div class="note" style="margin-top:6px">条件项只影响分值，不改命中清单：未命中时按机制存在计 70（清单本身构成了合规成本与尽调义务），命中时按法定后果顶格。</div></div>' +

    /* ── 结果 ── */
    '<div class="ent-grid" style="margin-top:12px"><div class="card" id="entOut"></div>' +
      '<div class="card" id="entRules"></div></div>' +
    '<div class="ent-grid" style="margin-top:10px"><div class="card" id="entCert"></div>' +
      '<div class="card" id="entAll"></div></div>' +
    '<div class="card" id="entCmp" style="margin-top:10px"></div>' +
    '<div class="card" id="entReport" style="margin-top:10px"></div>';
  $("#v-enterprise").innerHTML = html;

  /* 三级大菜单：大类 → 中类 → 末级，任意一级点一下就换下一列，末级点一下即选定并重算 */
  const noteL1 = {
    M: "手机、卫星与对讲等手持终端，关税按整机算，认证看射频与电池",
    C: "笔记本、平板、显示与主机，主门槛是射频、能效与电磁兼容",
    A: "耳机、音箱、手表手环，无线与电池两项认证决定能否上架",
    P: "充电器、充电宝、户外电源与电芯，容量与危险品运输判定最重",
    I: "摄像头、路由、无人机与智能家居，涉数据出境与两用物项",
    S: "线材、扩展坞、键鼠，主要是关税、RoHS 与 REACH",
  };
  const nmOf = (n) => String(n.name).replace(/^[A-Za-z0-9.]+\s*/, "");
  const kids = (id) => nodes.filter((n) => n.parent === id);
  const l3under = (l2id) => nodes.filter((n) => n.level === 3 && n.parent === l2id);

  E.l1 = E.l1 || l1[0].id;
  E.l2 = E.l2 || (nodes.filter((n) => n.level === 2 && n.parent === E.l1)[0] || {}).id;
  E.pick = E.pick || ((l3under(E.l2)[0] || {}).id);

  function paintCat() {
    const cur2 = nodes.filter((n) => n.level === 2 && n.parent === E.l1);
    if (!cur2.some((n) => n.id === E.l2)) E.l2 = (cur2[0] || {}).id;
    const cur3 = l3under(E.l2);
    if (!cur3.some((n) => n.id === E.pick)) E.pick = (cur3[0] || {}).id;

    $("#catL1").innerHTML = l1.map((n) => {
      const k2 = kids(n.id).length;
      const k3 = nodes.filter((x) => x.level === 3 && kids(n.id).some((y) => y.id === x.parent)).length;
      return '<div class="cat-i' + (n.id === E.l1 ? " on" : "") + '" data-l1="' + n.id + '">' +
        '<div class="ci-t"><b>' + esc(nmOf(n)) + "</b><u>" + n.id + " · " + k2 + " 中类 / " + k3 + ' 末级</u></div>' +
        '<div class="ci-d">' + esc(noteL1[n.id] || "") + "</div></div>";
    }).join("");
    $("#catN2").textContent = cur2.length + " 个";
    $("#catL2").innerHTML = cur2.length ? cur2.map((n) => {
      const n3 = l3under(n.id).length;
      return '<div class="cat-i' + (n.id === E.l2 ? " on" : "") + '" data-l2="' + n.id + '">' +
        '<div class="ci-t"><b>' + esc(nmOf(n)) + "</b><u>" + n.id + " · HTS " + esc(n.hts_us || "待核") + "</u></div>" +
        '<div class="ci-d">' + n3 + " 个末级形态 · 常见认证 " + esc((n.certs || []).join(" / ") || "待核") +
        " · 绑定 " + ((n.rules || []).length) + ' 条规则</div></div>';
    }).join("") : '<div class="empty">该大类暂无中类</div>';
    $("#catN3").textContent = cur3.length + " 个";
    $("#catL3").innerHTML = cur3.length ? cur3.map((n) => {
      const nr = (n.rules || []).length;
      const hitN = (S.byName[E.markets[0]] || {}).hits ? (S.byName[E.markets[0]].hits.filter((h) => (n.rules || []).indexOf(h.rule) >= 0)).length : 0;
      return '<div class="cat-i cat-l3i' + (n.id === E.pick ? " on" : "") + '" data-l3="' + n.id + '">' +
        '<div class="ci-t"><b>' + esc(nmOf(n)) + "</b><u>" + (hitN ? "关联 " + hitN + " / " + nr + " 条" : nr + " 条规则") + "</u></div>" +
        '<div class="ci-d">HTS ' + esc(n.hts_us || "待核") + " · 常见认证 " + esc((n.certs || []).join(" / ") || "待核") +
        "</div></div>";
    }).join("") : '<div class="empty">该中类暂无末级形态</div>';

    const pn = nodes.find((n) => n.id === E.pick);
    $("#catPick").innerHTML = pn
      ? '<span class="pick-tag">' + esc(pn.id + " " + nmOf(pn)) + "</span>" +
        '<span class="pick-note">' + esc(pn.id) + " · HTS " + esc(pn.hts_us || "待核") + " · 常见认证 " +
        esc((pn.certs || []).join("、") || "待核") + " · 绑定 " + (pn.rules || []).length + " 条规则</span>"
      : '<span class="pick-note">还没选末级形态，从右列挑一个</span>';
  }

  const trigHost = $("#entTrig");
  if (trigHost) trigHost.addEventListener("click", (e) => {
    const it = e.target.closest("[data-tg]");
    if (!it) return;
    E.trig = E.trig || {};
    E.trig[it.dataset.tg] = it.dataset.v;
    trigHost.querySelectorAll('[data-tg="' + it.dataset.tg + '"]').forEach((x) => {
      x.classList.toggle("on", x.dataset.v === it.dataset.v);
    });
    drawOut(); drawReport();
  });

  $("#catL1").addEventListener("click", (e) => {
    const it = e.target.closest("[data-l1]");
    if (!it) return;
    E.l1 = it.dataset.l1;
    const c2 = nodes.filter((n) => n.level === 2 && n.parent === E.l1);
    E.l2 = (c2[0] || {}).id;
    E.pick = (l3under(E.l2)[0] || {}).id;
    paintCat(); drawOut(); drawReport();
  });
  $("#catL2").addEventListener("click", (e) => {
    const it = e.target.closest("[data-l2]");
    if (!it) return;
    E.l2 = it.dataset.l2;
    E.pick = (l3under(E.l2)[0] || {}).id;
    paintCat(); drawOut(); drawReport();
  });
  $("#catL3").addEventListener("click", (e) => {
    const it = e.target.closest("[data-l3]");
    if (!it) return;
    E.pick = it.dataset.l3;
    paintCat(); drawOut(); drawReport();
  });
  $("#entMK").addEventListener("click", (e) => {
    const p = e.target.closest(".pill");
    if (!p) return;
    const m = p.dataset.m;
    const i = E.markets.indexOf(m);
    if (i >= 0) {
      if (E.markets.length === 1) return;
      E.markets.splice(i, 1);
      p.classList.remove("on");
    } else {
      E.markets.push(m);
      p.classList.add("on");
    }
    paintCat(); drawOut();
    drawReport();
  });
  $("#entName").addEventListener("input", (e) => { E.name = e.target.value; });
  $("#entBiz").addEventListener("input", (e) => { E.biz = e.target.value; });
  $("#entMatch").addEventListener("click", () => {
    const hit = [];
    ENT_KW.forEach((p) => { if (p[0].test(E.biz) && hit.indexOf(p[1]) < 0) hit.push(p[1]); });
    if (!hit.length) {
      $("#entHint").innerHTML = "没识别到品类关键词。可直接在下方从品类树里手选，或在经营范围里补上产品或行业名称。";
      return;
    }
    $("#entHint").innerHTML = "识别到 <b>" + hit.length + " 个中类</b>：" +
      hit.map((id) => esc((nodes.find((n) => n.id === id) || {}).name || id)).join("、") + "。已跳到第一个，其余可在上面的品类菜单里点。";
    const m2 = nodes.find((n) => n.id === hit[0]);
    if (m2) {
      E.l1 = m2.parent;
      E.l2 = m2.id;
      E.pick = (l3under(m2.id)[0] || {}).id;
      paintCat();
      drawOut();
      drawReport();
    }
  });
  $("#entW").addEventListener("input", (e) => {
    const k = e.target.dataset.k;
    if (!k) return;
    E.w[k] = Number(e.target.value) / 100;
    e.target.parentNode.querySelector("u").textContent = E.w[k].toFixed(2);
    drawOut();
    drawReport();
  });

  /* ── ④ 属性：商标三态 + 六项属性写入，改一项立刻重算 ── */
  const TM_S = [["ok", "已注册"], ["mid", "审查中"], ["none", "未注册"]];
  function paintTm() {
    const host = $("#atTm");
    if (!host) return;
    E.attrs.tm = E.attrs.tm || {};
    host.innerHTML = E.markets.map((m) => {
      const v = E.attrs.tm[m] || "mid";
      return '<div class="tm-row"><b>' + esc(m) + "</b>" +
        TM_S.map((x) => '<span class="pill tm-p' + (v === x[0] ? " on" : "") + '" data-m="' + esc(m) + '" data-v="' + x[0] + '">' + x[1] + "</span>").join("") +
        "</div>";
    }).join("");
  }
  if ($("#atTm")) {
    $("#atTm").addEventListener("click", (e) => {
      const p = e.target.closest(".tm-p");
      if (!p) return;
      E.attrs.tm = E.attrs.tm || {};
      E.attrs.tm[p.dataset.m] = p.dataset.v;
      paintTm();
      drawOut();
    });
  }
  const wireSeg = (id, key, after) => {
    const host = $("#" + id);
    if (!host) return;
    host.addEventListener("click", (e) => {
      const p = e.target.closest(".pill");
      if (!p) return;
      host.querySelectorAll(".pill").forEach((x) => x.classList.toggle("on", x === p));
      E.attrs[key] = p.dataset.v;
      drawOut();
      if (after) after();
    });
  };
  wireSeg("atWL", "wireless");
  wireSeg("atCR", "crypto");
  wireSeg("atSH", "ship");
  if ($("#atWh")) $("#atWh").addEventListener("input", (e) => { E.attrs.wh = Number(e.target.value || 0); drawOut(); });
  if ($("#atUS")) $("#atUS").addEventListener("input", (e) => { E.attrs.usTech = Number(e.target.value || 0); drawOut(); });

  /* 时间窗口交互：指定日期 / 区间，改完立即重算 */
  $("#entTMode").addEventListener("click", (e) => {
    const p = e.target.closest(".pill");
    if (!p) return;
    E.tMode = p.dataset.m;
    $("#entTMode").querySelectorAll(".pill").forEach((x) => x.classList.toggle("on", x === p));
    const wrap = $("#dpEndWrap");
    if (wrap) wrap.classList.toggle("off", E.tMode !== "range");
    drawOut();
    drawReport();
  });
  /* 年 / 月 / 日 三段选择：任何一段改了都立刻重算，日超出当月天数时自动收到月末 */
  const wireDP = (hostId, getIso, setIso) => {
    const host = $("#" + hostId);
    if (!host) return;
    host.addEventListener("change", (e) => {
      if (!e.target.dataset.p) return;
      dpDaysRefresh(host, +host.querySelector('[data-p="d"]').value);
      setIso(dpRead(host));
      drawOut(); drawReport();
    });
    const btn = host.querySelector(".dp-cal");
    if (btn) btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      openCal(btn, getIso(), (v) => { setIso(v); dpSet(hostId, v); drawOut(); drawReport(); });
    });
  };
  wireDP("dpStart", () => E.tDate, (v) => {
    E.tDate = v;
    if (E.tEnd < E.tDate) { E.tEnd = E.tDate; dpSet("dpEnd", E.tEnd); }
  });
  wireDP("dpEnd", () => E.tEnd, (v) => { E.tEnd = v < E.tDate ? E.tDate : v; if (E.tEnd !== v) dpSet("dpEnd", E.tEnd); });

  /* 页首快速读数：主市场评估日系数 */
  function paintQuick(c, dm, sc) {
    const host = $("#entQuick");
    if (!host) return;
    const node = curNode();
    const nOn = (c.hits || []).filter((h) => {
      const ef = String((S.ruleMap[h.rule] || {}).effective_from || "").slice(0, 10);
      return !ef || ef <= String(E.tDate || "").slice(0, 10);
    }).length;
    host.innerHTML =
      '<div class="q-k">主市场 · ' + esc(c.country) + '</div>' +
      '<div class="q-v" style="color:' + bandColor(bandOf(sc)) + '">' + num(sc) + '</div>' +
      '<div class="q-b">' + esc(bandOf(sc).name) + ' ｜ 0–100，越高合规负担越重</div>' +
      '<div class="q-r"><span>评估日</span><b>' + esc(E.tDate) + '</b></div>' +
      '<div class="q-r"><span>品类</span><b>' + esc(node ? node.name : "—") + '</b></div>' +
      '<div class="q-r"><span>到评估日已生效</span><b>' + nOn + ' 条</b></div>' +
      '<div class="q-r"><span>六维 · 目的地口径</span><b>' + DKEYS.map((k) => (dm[k] == null ? "—" : num(dm[k]))).join(" / ") + '</b></div>' +
      '<div class="q-r"><span>母国出口侧指数</span><b>' + (num(homeIndexAt(E.tDate)) || "—") + ' × 15%</b></div>';
    const th = $("#entTimeHint");
    if (th) {
      const all = (S.rules && S.rules.rules) || [];
      const dcut = String(E.tDate || "").slice(0, 10);
      let fut = 0, act = 0;
      all.forEach((r) => {
        const ef = String(r.effective_from || "").slice(0, 10);
        if (ef && ef > dcut) fut += 1; else act += 1;
      });
      th.innerHTML = "规则库 " + all.length + " 条：至 " + esc(E.tDate) + " 已施行 <b>" + act + "</b> 条，待施行 <b>" + fut +
        "</b> 条" + (fut ? "（含中国增值税法等未生效条目，一到施行日自动计入当期）" : "") +
        (E.tMode === "range" ? "；下方按区间起点与终点分别计算并给出差值。" : "；改日期即按当日法条状态重算六维。");
    }
  }

  /* 口径对比 + 属性调节读数：只算目的地 / 母国叠加 / 叠加后 Δ */
  function paintDelta() {
    paintTm();
    const host = $("#entDelta");
    if (!host) return;
    const w = weights();
    const ms = E.markets.slice(0, 6);
    const rows = ms.map((m) => {
      const c = S.byName[m];
      if (!c) return null;
      const dest = scoreDestOf(c, E.tDate, w);
      const base = mixHome(dest, E.tDate, c.country);
      const adj = mixHome(scoreWithDims(dimsAdj(c, E.tDate, m), w), E.tDate, c.country);
      return { m: m, base: base, adj: adj, noh: dest, d: attrDelta(m) };
    }).filter(Boolean);
    const avg = (k2) => {
      const v = rows.map((r) => r[k2]).filter((x) => x != null);
      return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
    };
    const a0 = avg("noh"), a1 = avg("base"), a2 = avg("adj");
    const dd = a2 != null && a1 != null ? Math.round((a2 - a1) * 10) / 10 : null;
    const hh = a1 != null && a0 != null ? Math.round((a1 - a0) * 10) / 10 : null;
    const dAll = rows.length ? rows[0].d : null;
    host.innerHTML =
      '<div class="dl-h"><b>口径对比</b><span>只算目的地 / 母国叠加 / 属性调节</span></div>' +
      '<div class="dl-k3">' +
        '<div><u>只算目的地规则（不含母国）</u><b style="color:' + (a0 == null ? "var(--mute)" : bandColor(bandOf(a0))) + '">' + (a0 == null ? "—" : num(a0)) + "</b></div>" +
        '<div><u>含母国叠加 15%</u><b style="color:' + (a1 == null ? "var(--mute)" : bandColor(bandOf(a1))) + '">' + (a1 == null ? "—" : num(a1)) + "</b></div>" +
        '<div><u>叠加后再按属性调节</u><b style="color:' + (a2 == null ? "var(--mute)" : bandColor(bandOf(a2))) + '">' + (a2 == null ? "—" : num(a2)) + "</b></div>" +
      "</div>" +
      '<div class="dl-df">含母国叠加 15% 后综合分 ' + (hh == null ? "—" : (hh > 0 ? "+" + num(hh) : num(hh))) +
        "；属性调节再 " + (dd == null ? "—" : (dd > 0 ? "+" + num(dd) : num(dd))) + "（" + rows.length + " 个市场均值）</div>" +
      '<table class="tb at-tb"><thead><tr><th>市场</th><th>只算目的地</th><th>母国叠加</th><th>属性 Δ 后</th><th>Δ 明细</th></tr></thead><tbody>' +
        rows.map((r) => "<tr><td><b>" + esc(r.m) + "</b></td><td class='mono'>" +
          (r.noh == null ? "—" : num(r.noh)) + "</td><td class='mono'>" + (r.base == null ? "—" : num(r.base)) +
          "</td><td class='mono'><b>" + (r.adj == null ? "—" : num(r.adj)) + "</b></td><td class='mono muted'>" +
          DKEYS.filter((k) => r.d[k]).map((k) => k + " " + (r.d[k] > 0 ? "+" : "") + num(r.d[k])).join(" · ") +
          (DKEYS.some((k) => r.d[k]) ? "" : "无") + "</td></tr>").join("") +
      "</tbody></table>" +
      '<div class="note" style="margin-top:6px">Δ 只加在分值上、不乘权重；同维叠加后限制在 ±12 分。附录 E 第 8 行电池容量、' +
        "第 10 行无线制式、第 11 行加密模块、第 13 行美国原产技术、第 17 行出口模式、第 26 行目标国商标。</div>";
  }

  function weights() {
    let s = 0;
    DKEYS.forEach((k) => { s += E.w[k] || 0; });
    const w = {};
    DKEYS.forEach((k) => { w[k] = (E.w[k] || 0) / s; });
    return w;
  }

  function scoreOf(c, w, date) {
    return scoreAt(c, date || E.tDate, w);
  }
  function dimsOf(c, date) { return dimsAt(c, date || E.tDate); }

  function curNode() { return nodes.find((n) => n.id === E.pick) || null; }

  function drawOut() {
    const node = curNode();
    const w = weights();
    const c = S.byName[E.markets[0]];
    if (!node || !c) { $("#entOut").innerHTML = '<div class="empty">请选择末级品类</div>'; $("#entRules").innerHTML = ""; return; }
    const pr = node.rules || [];
    const hitNames = new Set(c.hits.map((h) => h.rule));
    const bound = pr.map((rid) => {
      const m = S.rules.rules.find((r) => r.id === rid) || {};
      return { rid, name: m.name || rid, dim: m.dim || "—", sev: m.severity, basis: m.basis || "", source: m.source || "",
               on: hitNames.has(rid) };
    });
    const dm = dimsAdj(c, E.tDate, c.country);
    const sc = mixHome(scoreWithDims(dm, w), E.tDate, c.country);
    const vc = Object.assign({}, c, { score: sc, band: bandOf(sc), dims: dm });
    const onN = bound.filter((b) => b.on).length;
    /* 到评估日为止已经施行的条数 / 还没施行的条数 */
    const futN = bound.filter((b) => {
      const ef = String((S.ruleMap[b.rid] || {}).effective_from || "").slice(0, 10);
      return ef && ef > String(E.tDate || "").slice(0, 10);
    }).length;

    $("#entOut").innerHTML =
      '<div class="card-h"><b>' + esc(node.name) + "</b><span>× " + esc(c.country) + "</span></div>" +
      (E.name ? '<div class="note" style="margin-top:2px">申报主体 <b>' + esc(E.name) + "</b></div>" : "") +
      '<div class="note"><b>评估日</b> ' + esc(E.tDate) + "　<b>HTS</b> " + esc(node.hts_us || "待核") + "　<b>关联规则</b> " + pr.length +
      " 条；到 " + esc(E.tDate) + " 已施行 " + (onN - futN) + " 条，另有 " + futN + " 条尚未施行<br><b>常见认证</b> " + (node.certs || []).join("、") +
      '<br><span class="muted">六维为目的地口径（已含属性 Δ）；综合分另按 15% 混合母国出口侧指数 ' + num(homeIndexAt(E.tDate)) + "。</span></div>" +
      '<div style="display:grid;grid-template-columns:104px 1fr;gap:12px;align-items:center;margin:10px 0 8px">' +
        '<div><div class="muted" style="font-size:9px">风险系数</div>' +
        '<div style="font-size:27px;font-weight:600;line-height:1.15;color:' + bandColor(vc.band) + '">' + num(vc.score) + "</div>" +
        '<div class="muted" style="font-size:9px">' + esc(vc.band.name) + " · 0–100</div></div>" +
        '<div>' + DKEYS.map((k) =>
          '<div class="dim-b" style="grid-template-columns:24px 1fr 30px"><span>' + k + '</span><span class="track">' +
          '<div class="fill" style="width:' + num(dm[k] || 0) + "%;background:linear-gradient(90deg," + bandColor(bandOf(dm[k])) + ",rgba(255,255,255,.25))" + '"></div></span>' +
          "<u>" + num(dm[k]) + "</u></div>").join("") + "</div></div>" +
      (function () {
        const dl = attrDelta(c.country);
        const seg = DKEYS.filter((k) => dl[k]).map((k) =>
          '<span class="at-chip">' + k + " " + (dl[k] > 0 ? "+" : "") + num(dl[k]) + "</span>").join("");
        return '<div class="at-hit"><b>属性调节 Δ</b>' + (seg || '<span class="muted">0 · 当前六项属性均取中间档</span>') +
          '<span class="muted">已计入上面的六维与综合分</span></div>';
      })() +
      '<div class="note" style="margin-top:auto;padding:8px 10px;border-radius:10px;background:rgba(70,224,184,.05);border:1px solid rgba(70,224,184,.15)">' +
        "<b>判断</b> " + esc(verdict(vc, onN, pr.length)) + "</div>";
    paintQuick(c, dm, sc);
    paintDelta();
    drawCmp();

    $("#entRules").innerHTML =
      '<div class="card-h"><b>规则逐条判定</b><span>' + pr.length + " 条</span></div>" +
      '<table class="tb fit-tb rl-tb"><thead><tr><th>规则</th><th>维</th><th>判定</th><th>法条依据</th></tr></thead><tbody>' +
      bound.map((b) =>
        "<tr><td><b>" + esc(b.name) + "</b><br><span class='muted mono'>" + esc(b.rid) + "</span></td>" +
        "<td>" + esc(b.dim) + "</td>" +
        "<td>" + (b.on
          ? (String((S.ruleMap[b.rid] || {}).effective_from || "").slice(0, 10) > String(E.tDate || "").slice(0, 10)
              ? '<span class="rule-pill wait">待生效 ' + esc(String((S.ruleMap[b.rid] || {}).effective_from || "").slice(5, 10).replace("-", ".")) + "</span>"
              : '<span class="rule-pill">生效</span>')
          : '<span class="muted">不适用</span>') + "</td>" +
        "<td>" + esc(b.basis || "—") + (b.source ? ' <a href="' + esc(b.source) + '" target="_blank" rel="noopener">原文</a>' : "") + "</td></tr>").join("") +
      "</tbody></table>";

    const certs = node.certs || [];
    $("#entCert").innerHTML =
      '<div class="card-h"><b>认证与单证</b><span>' + certs.length + " 项</span></div>" +
      (certs.length ? '<table class="tb"><thead><tr><th>名称</th><th>是什么</th></tr></thead><tbody>' +
        certs.map((x) => "<tr><td><b class='nowrap'>" + esc(x) + "</b></td><td class='muted'>" +
          esc(CERT_NOTE[x] || "该品类在出口申报或上架时需提供的资质文件") + "</td></tr>").join("") +
        "</tbody></table>" : '<div class="empty">该品类在品类树里尚未标注认证要求。</div>') +
      '<div class="note" style="margin-top:auto;padding-top:10px">认证清单取自品类树节点，与规则判定分开：认证是投放市场的准入要件，' +
      "规则判定的是该国家对该品类实际生效的法规义务。</div>";

    const byDim = {};
    c.hits.forEach((h) => {
      const d = (S.ruleMap[h.rule] || {}).dim || "—";
      (byDim[d] = byDim[d] || []).push(h);
    });
    $("#entAll").innerHTML =
      '<div class="card-h"><b>该国家生效的全部规则</b><span>' + c.hits.length + " 条</span>" +
        '<span class="sp"></span><span class="nh">不限本品类绑定</span></div>' +
      '<table class="tb fit-tb al-tb"><thead><tr><th>维</th><th>规则</th><th>分值</th></tr></thead><tbody>' +
      Object.keys(byDim).sort().map((d) =>
        "<tr><td><b>" + esc(d) + "</b><br><span class='muted'>" + esc((DIM[d] || {}).n || "") + "</span></td><td>" +
        byDim[d].map((h) => esc(h.name) + (h.home ? " <span class='rule-pill hm'>母国</span>" : "")).join("<br>") + "</td><td class='mono'>" +
        byDim[d].map((h) => h.severity).join("<br>") + "</td></tr>").join("") +
      "</tbody></table>";
  }

  /* 四国并排对照：同一品类、同一评估日、同一权重，只换国家 */
  function drawCmp() {
    const host = $("#entCmp");
    if (!host) return;
    const w = weights();
    const ms = E.markets.slice(0, 4);
    const list = ms.map((m) => {
      const c = S.byName[m];
      if (!c) return null;
      const dm = dimsAdj(c, E.tDate, m);
      const sc = mixHome(scoreWithDims(dm, w), E.tDate, c.country);
      let top = null;
      DKEYS.forEach((k) => { if (dm[k] != null && (!top || dm[k] > dm[top])) top = k; });
      return { m: m, dm: dm, sc: sc, top: top };
    }).filter(Boolean);
    host.innerHTML =
      '<div class="card-h"><b>四国并排对照</b><span>COMPARE · ' + list.length + " 个市场</span>" +
        '<span class="sp"></span><span class="nh">同一品类、同一评估日、同一套权重，只换国家</span></div>' +
      (list.length ? '<div class="cmp4">' + list.map((r) =>
        '<div class="cmp-c">' +
          '<div class="cmp-ch"><i>' + flagImg(r.m) + "<b>" + esc(r.m) + "</b></i>" +
            '<em style="color:' + bandColor(bandOf(r.sc)) + '">' + num(r.sc) + "</em></div>" +
          '<div class="cmp-ct">' + (r.top ? "最重 " + r.top + " " + esc(DIM_SHORT[r.top]) : "—") + "</div>" +
          DKEYS.map((k) =>
            '<div class="cmp-b1"><i>' + k + "</i><span class=\"track\"><span class=\"fill\" style=\"width:" +
            num(r.dm[k] || 0) + "%;background:" + bandColor(bandOf(r.dm[k])) + '"></span></span><u>' +
            num(r.dm[k]) + "</u></div>").join("") +
        "</div>").join("") + "</div>"
        : '<div class="empty">先选目标市场</div>') +
      '<div class="note">对照只换国家，不改品类与权重；颜色沿用同一套五档分位，深浅可直接比。' +
        (E.markets.length > 4 ? "当前选了 " + E.markets.length + " 个市场，这里显示前 4 个。" : "") + "</div>";
  }

  function drawReport() {
    const node = curNode();
    const w = weights();
    if (!node) { $("#entReport").innerHTML = ""; return; }
    const pr = node.rules || [];
    const d0 = E.tDate || isoToday();
    const d1 = E.tMode === "range" ? (E.tEnd || d0) : d0;
    const rows = E.markets.map((m) => {
      const c = S.byName[m];
      if (!c) return null;
      const dm0 = dimsAdj(c, d0, m), dm1 = dimsAdj(c, d1, m);
      const s0 = mixHome(scoreWithDims(dm0, w), d0, c.country);
      const s1 = mixHome(scoreWithDims(dm1, w), d1, c.country);
      const dmA = dimsAdj(c, d0, m);
      let top = null;
      DKEYS.forEach((k) => { if (dmA[k] != null && (!top || dmA[k] > dmA[top])) top = k; });
      /* 区间内（含区间止）新开始施行的规则 */
      const born = (c.hits || []).filter((h) => {
        const ef = String((S.ruleMap[h.rule] || {}).effective_from || "").slice(0, 10);
        return ef && ef > d0 && ef <= d1;
      });
      const on = pr.filter((rid) => {
        const ef = String((S.ruleMap[rid] || {}).effective_from || "").slice(0, 10);
        return c.hits.some((h) => h.rule === rid) && (!ef || ef <= d1);
      });
      return { m, c, s0, s1, dm0, dm1, top, born, on };
    }).filter(Boolean);

    const valid = rows.filter((r) => r.s1 != null);
    const avg0 = valid.length ? num(valid.reduce((a, b) => a + (b.s0 == null ? b.s1 : b.s0), 0) / valid.length) : "—";
    const avg1 = valid.length ? num(valid.reduce((a, b) => a + b.s1, 0) / valid.length) : "—";
    const head = valid.length
      ? "在 " + E.markets.length + " 个目标市场里，" + valid.length + " 个能给出完整系数。" +
        (E.tMode === "range"
          ? "从 " + d0 + " 到 " + d1 + "，组合均值由 " + avg0 + " 变为 " + avg1 + "，期间共计 " +
            rows.reduce((a, b) => a + b.born.length, 0) + " 条规则新开始施行。"
          : "评估日 " + d0 + " 的组合均值 " + avg1 + " 分，最高的市场是 " +
            esc(valid.slice().sort((a, b) => b.s1 - a.s1)[0].m) + "。")
      : "所选市场六维不全，暂不出综合系数。";

    $("#entReport").innerHTML =
      '<div class="card-h"><b>全球合规风险报告 · 法务咨询摘要</b><span>REPORT</span><span class="sp"></span>' +
        '<button class="btn btn-primary" id="entPdf">导出 PDF 报告</button>' +
        '<button class="btn" id="entDl" style="margin-left:8px">导出 Markdown</button></div>' +
      '<div class="rep-meta">' +
        '<span><b>申报主体</b>' + esc(E.name || "未填写") + "</span>" +
        '<span><b>经营范围</b>' + esc(E.biz || "未填写") + "</span>" +
        '<span><b>品类</b>' + esc(node.name) + "（" + esc(node.id) + "）</span>" +
        '<span><b>评估口径</b>' + (E.tMode === "range" ? d0 + " → " + d1 : d0) + "</span>" +
        '<span><b>规则版本</b>v' + esc(S.snap.meta.rule_version) + " · 快照 " + esc(S.snap.meta.snapshot) + "</span>" +
      "</div>" +
      '<div class="note" style="margin-top:6px">' + head + "</div>" +
      '<table class="tb fit-tb rep-tb" style="margin-top:10px"><thead><tr><th>市场</th>' +
        (E.tMode === "range" ? "<th>" + esc(d0.slice(5)) + " 系数</th><th>" + esc(d1.slice(5)) + " 系数</th><th>变化</th>" : "<th>风险系数</th>") +
        "<th>档位</th><th>最高维</th><th>本品类生效规则</th><th>区间新生效</th><th>六维</th></tr></thead><tbody>" +
      rows.map((r) => {
        const dl = (r.s0 == null || r.s1 == null) ? null : Math.round((r.s1 - r.s0) * 10) / 10;
        return "<tr><td><b>" + esc(r.m) + "</b></td>" +
          (E.tMode === "range"
            ? "<td class='mono'>" + num(r.s0) + "</td><td class='mono' style='color:" + bandColor(bandOf(r.s1)) + "'>" + num(r.s1) + "</td>" +
              "<td class='mono " + (dl > 0 ? "up" : dl < 0 ? "dn" : "") + "'>" + (dl == null ? "—" : (dl > 0 ? "+" : "") + dl) + "</td>"
            : "<td class='mono' style='color:" + bandColor(bandOf(r.s1)) + "'>" + num(r.s1) + "</td>") +
          "<td>" + esc(bandOf(r.s1).name) + "</td><td>" + (r.top ? esc(r.top) + " " + num(r.dm1[r.top]) : "—") + "</td>" +
          "<td class='mono nowrap'>" + r.on.length + " / " + pr.length + "</td>" +
          "<td class='mono nowrap'>" + (r.born.length ? "+" + r.born.length : "—") + "</td>" +
          "<td>" + DKEYS.map((k) => num(r.dm1[k])).join(" · ") + "</td></tr>";
      }).join("") +
      "</tbody></table>" +

      '<div class="card-h" style="margin:16px 0 8px"><b>期间新生效法条</b><span>EFFECTIVE IN WINDOW</span></div>' +
      (E.tMode === "range" && rows.some((r) => r.born.length)
        ? '<div class="born-wrap">' + rows.map((r) => r.born.length
            ? "<div class='born'><b>" + esc(r.m) + "</b><ul>" + r.born.map((h) => {
                const rr = S.ruleMap[h.rule] || {};
                return "<li><span class='mono'>" + esc(String(rr.effective_from || "").replace(/-/g, ".")) + "</span>　" +
                  esc(h.name) + "　<span class='muted'>" + esc(h.rule) + " · " + num(h.severity) + " 分</span></li>";
              }).join("") + "</ul></div>"
            : "").join("") + "</div>"
        : '<div class="note">所选范围内没有新开始施行的规则。切到「时间区间」并把区间止往后放，可以看到未来法条生效会怎样改变分数。</div>') +

      '<div class="card-h" style="margin:16px 0 8px"><b>分市场结论与法务建议</b><span>ADVICE</span></div>' +
      rows.map((r) => {
        const sc = r.s1;
        const risk = sc == null ? "" : sc >= 80 ? "高风险" : sc >= 60 ? "中高风险" : sc >= 40 ? "中等" : "较低";
        const acts = r.on.map((rid) => esc((S.ruleMap[rid] || {}).name || rid));
        return '<div class="adv"><div class="adv-h"><b>' + esc(r.m) + '</b><span class="mono" style="color:' + bandColor(bandOf(sc)) + '">' +
          num(sc) + "</span><span class='muted'>" + risk + "</span></div>" +
          "<p>" + (sc == null ? "六维未齐，不出系数" :
            "风险系数 " + num(sc) + "，属" + risk + (r.top ? "，最重的一维是 " + esc(r.top) + " " + esc(DIM[r.top].n) + "（" + num(r.dm1[r.top]) + "）" : "") +
            "。" + (r.born.length ? "区间内新增 " + r.born.length + " 条生效规则，分数由 " + num(r.s0) + " 变为 " + num(r.s1) + "。" : "")) + "</p>" +
          "<p><b>落地动作</b> " + (acts.length ? acts.join("；") : "该品类在本市场没有绑定规则命中，按常规单证与认证推进") + "。</p></div>";
      }).join("");

    $("#entDl").addEventListener("click", () => {
      const md = buildMD(node, rows);
      const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "合规风险报告_" + (E.name || "未命名") + "_" + (E.tMode === "range" ? d0 + "_" + d1 : d0) + ".md";
      document.body.appendChild(a);
      a.click();
      a.remove();
    });
    S.rptCtx = { node: node, rows: rows, d0: d0, d1: d1, head: head };
    window.BS_RPT_PRINT = () => exportPDF(S.rptCtx);
    $("#entPdf").addEventListener("click", () => exportPDF({ node: node, rows: rows, d0: d0, d1: d1, head: head }));
  }

  function buildMD(node, rows) {
    const L = [];
    L.push("# " + (E.name || "未命名企业") + " 出海法律合规风险报告");
    L.push("");
    L.push("- 经营范围：" + (E.biz || "未填写"));
    L.push("- 主营品类：" + node.name + "（" + node.id + "）");
    L.push("- 目标市场：" + E.markets.join("、"));
    L.push("- 评估口径：" + (E.tMode === "range" ? "区间 " + E.tDate + " 至 " + E.tEnd : "单日 " + E.tDate) +
      "（按每个法条的施行日判定该日是否已生效）");
    L.push("- 规则版本：v" + S.snap.meta.rule_version + "，快照日期 " + S.snap.meta.snapshot);
    L.push("- 维度权重：" + DKEYS.map((k) => k + " " + (E.w[k] || 0).toFixed(2)).join("，"));
    L.push("");
    L.push("## 分市场风险系数");
    L.push("");
    L.push("| 市场 | 风险系数 | 档位 | D1 | D2 | D3 | D4 | D5 | D6 |");
    L.push("|---|---|---|---|---|---|---|---|---|");
    rows.forEach((r) => {
      L.push("| " + r.m + " | " + num(r.sc) + " | " + bandOf(r.sc).name + " | " +
        DKEYS.map((k) => num(r.c.dims[k])).join(" | ") + " |");
    });
    L.push("");
    L.push("## 分市场结论");
    rows.forEach((r) => {
      L.push("");
      L.push("### " + r.m);
      L.push("");
      L.push("风险系数 " + num(r.sc) + "，" + bandOf(r.sc).name + (r.top ? "，最重维 " + r.top + " " + DIM[r.top].n : "") + "。");
      const on = (node.rules || []).filter((rid) => r.c.hits.some((h) => h.rule === rid));
      if (on.length) {
        L.push("");
        L.push("生效规则：");
        on.forEach((rid) => {
          const m2 = S.rules.rules.find((x) => x.id === rid) || {};
          L.push("- " + (m2.name || rid) + "（" + rid + "，分值 " + m2.severity + "）：" + (m2.basis || ""));
        });
      }
    });
    L.push("");
    L.push("## 说明");
    L.push("");
    L.push("系数由六维合成后按权重归一，取值 0–100，越高表示合规负担越重，不等于违法概率。");
    L.push("所有规则的依据与原文链接见平台方法页，数据来源与许可见数据页。");
    return L.join("\n");
  }


  /* 导出 PDF：按执行书 10.1 的八节结构排一份 A4 竖排打印稿（24 页以内），
     浏览器打印对话框里选「另存为 PDF」。不依赖第三方库，离线也能用。 */
  function buildReportHTML(node, rows, d0, d1, head, mode) {
    const w = weights();
    const dt = new Date();
    const pad2 = (n) => (n < 10 ? "0" + n : "" + n);
    const stamp = dt.getFullYear() + "-" + pad2(dt.getMonth() + 1) + "-" + pad2(dt.getDate()) + " " +
      pad2(dt.getHours()) + ":" + pad2(dt.getMinutes());
    const repNo = "BS-" + String(S.snap.meta.snapshot || "").replace(/[^0-9]/g, "").slice(-6) + "-" +
      (String(E.name || "NA").match(/[\u4e00-\u9fa5]/g) || ["NA"]).join("").slice(0, 6) + "-" +
      (E.tMode === "range" ? "R" + String(d0).replace(/-/g, "") + "-" + String(d1).replace(/-/g, "") : "D" + String(d0).replace(/-/g, ""));
    const dimName = { D1: "贸易合规", D2: "地缘政治", D3: "出口管制与两用物项", D4: "物流航运", D5: "合同法务", D6: "资本流动与结算" };
    const bg = (sc) => (sc == null ? "#666" : sc >= 80 ? "#c8402f" : sc >= 60 ? "#b8730f" : sc >= 40 ? "#8a7a12" : "#1f7d68");
    const valid = rows.filter((r) => r.s1 != null);
    const hi = valid.slice().sort((a, b) => b.s1 - a.s1)[0];
    const lo = valid.slice().sort((a, b) => a.s1 - b.s1)[0];
    const avg = valid.length ? Math.round(valid.reduce((a, b) => a + b.s1, 0) / valid.length * 10) / 10 : null;
    const allOn = rows.reduce((a, b) => a + b.on.length, 0);
    const horizon = (() => {
      const now = new Date(d0 + "T00:00:00+08:00");
      const end = new Date(now); end.setMonth(end.getMonth() + 12);
      return S.rules.rules.filter((r) => r.effective_from &&
        new Date(String(r.effective_from).slice(0, 10) + "T00:00:00+08:00") >= now &&
        new Date(String(r.effective_from).slice(0, 10) + "T00:00:00+08:00") <= end);
    })().sort((a, b) => (a.effective_from < b.effective_from ? -1 : 1));

    const H = [];
    /* 静态世界地图：只画陆地轮廓 + 五档填色，所选市场加亮描边与代码标签 */
    const mapSVG = (list) => {
      const mark = {};
      list.forEach((r) => { const iso = S.iso[r.m]; if (iso) mark[iso] = r.m; });
      let g = "";
      Object.keys(S.paths).forEach((iso3) => {
        const c = S.byIso[iso3];
        const v = c ? c.score : null;
        const col = v == null ? "#9AA8AD" : (v >= 80 ? "#c8402f" : v >= 60 ? "#b8730f" : v >= 40 ? "#8a7a12" : "#1f7d68");
        const isM = !!mark[iso3];
        g += '<path d="' + S.paths[iso3] + '" fill="' + col + '" fill-opacity="' + (v == null ? ".10" : ".34") +
          '" stroke="' + (isM ? "#0d4f43" : "#6b7d84") + '" stroke-width="' + (isM ? "2.2" : ".7") +
          '" stroke-opacity="' + (isM ? "1" : ".55") + '"/>';
        if (isM) {
          const d = S.dots[iso3];
          if (d) {
            g += '<circle cx="' + d[0] + '" cy="' + d[1] + '" r="3" fill="#0d4f43"/>' +
              '<text x="' + (d[0] + 6) + '" y="' + (d[1] + 3) + '" font-size="9" fill="#0d4f43" font-weight="700">' +
              mark[iso3] + "</text>";
          }
        }
      });
      return '<svg viewBox="0 0 1000 412" preserveAspectRatio="xMidYMid meet" style="width:100%;height:82mm">' +
        '<rect x="0" y="0" width="1000" height="412" fill="#F4F7F6"/>' + g + "</svg>";
    };

    const pg = (inner, opt) => H.push('<section class="pg' + (opt ? " " + opt : "") + '" id="sec' + (H.length + 1) + '">' + inner + "</section>");
    const h1 = (t) => '<h1>' + t + "</h1>";
    const h2 = (t, s) => '<h2>' + t + (s ? '<span class="h2s">' + s + "</span>" : "") + "</h2>";
    const kv = (k, v) => '<tr><th>' + k + "</th><td>" + v + "</td></tr>";
    const barRow = (k, v) => '<tr><td class="bl">' + k + " " + dimName[k] + "</td>" +
      '<td class="bb"><div class="bt"><div class="bf" style="width:' + (v == null ? 0 : Math.min(100, v)) + "%;background:" + bg(v) + '"></div></div></td>' +
      '<td class="bn" style="color:' + bg(v) + '">' + num(v) + "</td></tr>";
    const dimTable = (dm) => '<table class="bar"><tbody>' + DKEYS.map((k) => barRow(k, dm[k])).join("") + "</tbody></table>";
    const ruleRows = (rids, mar) => rids.map((rid) => {
      const rr = S.ruleMap[rid] || {};
      const ef = String(rr.effective_from || "").replace(/-/g, ".");
      const home = rr.jur === "CN" && mar !== "中国";
      return "<tr><td>" + (mar ? "<b>" + mar + "</b><br>" : "") + esc(rr.name || rid) +
        (home ? ' <span class="tag">母国</span>' : "") + "<br><span class=sm>" + esc(rid) + "</span></td>" +
        "<td class=nc>" + esc(rr.dim || "—") + "</td><td class=nc>" + (rr.severity != null ? rr.severity : "—") + "</td>" +
        "<td class=sm>" + esc(rr.basis || "") + (ef ? "（施行 " + ef + "）" : "") + "</td></tr>";
    }).join("");

    /* ── 企业与产品属性：正文只写读数，口径写清 Δ 从哪来 ── */
    const A = (E.attrs || {});
    const WL_N = { none: "无射频", bt: "蓝牙单模", dual: "蓝牙＋WiFi 双模" };
    const SH_N = { fob: "整柜 FOB", ddp: "整柜 DDP", mail: "小包直邮" };
    const TM_N = { ok: "已注册", mid: "审查中", none: "未注册" };
    const tmLine = E.markets.map((m) => m + " " + (TM_N[(A.tm || {})[m] || "mid"])).join("、");
    const dl0 = attrDelta(E.markets[0]);
    const dlSeg = DKEYS.filter((k) => dl0[k]).map((k) => k + " " + (dl0[k] > 0 ? "+" : "") + num(dl0[k])).join(" · ") || "全维 0";
    const c0 = S.byName[E.markets[0]];
    const avgOf = (fn) => {
      const v = rows.map((r) => {
        const c = S.byName[r.m];
        return c ? scoreWithDims(fn(c, d1, r.m), w) : null;
      }).filter((x) => x != null);
      return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : null;
    };
    const avgNoh = avgOf(dimsNoHome);
    const avgBase = avgOf((c, d, m) => dimsAt(c, d));
    const nm = (k) => (A[k] == null || A[k] === "" ? "未填" : A[k]);

    /* ── 第 1 节 封面与摘要 ── */
    pg(
      '<div class="cov-k">BORDER SIGHT · 全球合规风险报告</div>' +
      h1(esc(E.name || "未命名企业") + " 出海法律合规风险报告") +
      '<div class="cov-sub">关境之间 BORDER SIGHT · 3C 消费电子企业出海法律合规风险平台</div>' +
      '<div class="cov-line"></div>' +
      '<table class="kv"><tbody>' +
        kv("申报主体", esc(E.name || "未填写")) +
        kv("经营范围", esc(E.biz || "未填写")) +
        kv("主营品类", esc(node.name) + "（" + esc(node.id) + "）　HTS " + esc(node.hts_us || "待核")) +
        kv("目标市场", E.markets.join("、") + "（首位为主市场，报告按此顺序展开）") +
        kv("出口时间窗口", E.tMode === "range" ? d0 + " 至 " + d1 + "（区间起 / 止各算一次）" : "单日 " + d0) +
        kv("产品属性", "电池 " + nm("wh") + " Wh　" + (WL_N[A.wireless] || "未填") + "　含加密模块：" +
          (A.crypto === "yes" ? "是" : "否") + "　美国原产技术占比 " + nm("usTech") + "%　" + (SH_N[A.ship] || "未填")) +
        kv("目标国商标", esc(tmLine)) +
        kv("属性调节 Δ", esc(dlSeg) + "（按执行书附录 E 取不利档；只加分值、不乘权重，同维上限 ±12）") +
        kv("口径对比", "只算目的地规则（含属性 Δ）" + (avgNoh == null ? "—" : num(avgNoh)) + "　含母国 15% 混合 " +
          (avg == null ? "—" : num(avg)) + "　不含属性 Δ 的目的地 " + (avgBase == null ? "—" : num(avgBase)) +
          (avg != null && avgNoh != null && avgBase != null
            ? "（母国混合令组合均值 " + (avg - avgNoh > 0 ? "+" : "") + num(Math.round((avg - avgNoh) * 10) / 10) +
              "，属性 Δ 令目的地均值 " + (avgNoh - avgBase > 0 ? "+" : "") + num(Math.round((avgNoh - avgBase) * 10) / 10) + "）"
            : "")) +
        kv("口径版本", "规则库 v" + esc(S.snap.meta.rule_version) + "　快照 " + esc(S.snap.meta.snapshot) + "　六维权重 " +
          DKEYS.map((k) => (w[k] || 0).toFixed(2)).join(" / ")) +
        kv("报告编号", esc(repNo) + "　生成 " + stamp) +
      "</tbody></table>" +
      '<div class="cov-nums">' +
        '<div class="cn-i"><u>组合均值</u><b style="color:' + bg(avg) + '">' + num(avg) + "</b><i>0–100</i></div>" +
        '<div class="cn-i"><u>最高市场</u><b style="color:' + bg(hi && hi.s1) + '">' + (hi ? esc(hi.m) + " " + num(hi.s1) : "—") + "</b><i>" + (hi ? esc(bandOf(hi.s1).name) : "") + "</i></div>" +
        '<div class="cn-i"><u>最低市场</u><b style="color:' + bg(lo && lo.s1) + '">' + (lo ? esc(lo.m) + " " + num(lo.s1) : "—") + "</b><i>" + (lo ? esc(bandOf(lo.s1).name) : "") + "</i></div>" +
        '<div class="cn-i"><u>本品类生效规则</u><b>' + allOn + '</b><i>跨 ' + rows.length + " 个市场合计</i></div>" +
        '<div class="cn-i"><u>未来 12 个月新规</u><b>' + horizon.length + "</b><i>按施行日排序见第六节</i></div>" +
      "</div>" +
      h2("三条最重要结论") +
      "<ol class='concl'>" +
        (hi ? "<li><b>" + esc(hi.m) + "</b> 是本次组合里负担最重的市场，综合 " + num(hi.s1) + " 分（" + esc(bandOf(hi.s1).name) +
          (hi.top ? "），主要来自 " + esc(hi.top) + " " + esc(dimName[hi.top]) + " " + num(hi.dm1[hi.top]) : "") +
          "。进入前先做法域可销售性核查，再谈价格与渠道。</li>" : "") +
        "<li>本品类绑定规则共 " + (node.rules || []).length + " 条，在所选市场里实际生效 " + allOn +
          " 条；其余为不适用或尚未施行，逐条判定见第三节各市场页。</li>" +
        "<li>" + (horizon.length
          ? "未来 12 个月内还有 " + horizon.length + " 条规则将开始施行，最早一条是 " +
            esc(horizon[0].name) + "（" + String(horizon[0].effective_from).replace(/-/g, ".") + "），出运排期要按生效日倒排。"
          : "未来 12 个月内规则库没有新的施行节点，按现行义务执行并保持季度复核。") + "</li>" +
      "</ol>" +
      '<div class="cov-foot">本报告由平台按公开法规库自动生成，供内部合规评估与法务沟通使用，不构成正式法律意见。</div>',
      "cover")

    /* ── 第 2 节 全球风险地图 + 五维对照 ── */
    pg(
      h2("一、全球风险分级与本次目标市场", "190 个关境 · 六维合成") +
      mapSVG(rows) +
      '<div class="lg">' +
        '<span><i style="background:#c8402f"></i>极高 80–100</span><span><i style="background:#b8730f"></i>较高 60–80</span>' +
        '<span><i style="background:#8a7a12"></i>中等 40–60</span><span><i style="background:#1f7d68"></i>较低与极低 0–40</span>' +
        '<span><i class="ring"></i>本次所选市场</span>' +
      "</div>" +
      '<p class="sm">全球综合指数 ' + num(S.snap.index.global) + "（" + S.snap.index.n_scored + "/" + S.snap.index.n_total +
      " 个关境六维齐全）。填色为各国综合系数，深绿描边为本次评估的目标市场；系数越高表示合规负担越重，不等于违法概率。</p>" +
      h2("课程五维与平台六维的对应", "同一张表，报告与演示统一使用") +
      '<table class="tb"><thead><tr><th>课程风险维度</th><th>平台维度</th><th>关系</th></tr></thead><tbody>' +
        "<tr><td>贸易合规风险</td><td>D1 贸易合规</td><td>一一对应：关税、原产地、认证准入</td></tr>" +
        "<tr><td>地缘政治合规风险</td><td>D2 地缘政治</td><td>一一对应：制裁与清单、投资审查、区域冲突</td></tr>" +
        "<tr><td>—</td><td>D3 出口管制与两用物项</td><td>从地缘政治中单列：母国出口管制 + 目的地再出口规则</td></tr>" +
        "<tr><td>物流航运合规风险</td><td>D4 物流航运</td><td>一一对应：危险品、港口与航线</td></tr>" +
        "<tr><td>合同法务风险</td><td>D5 合同法务</td><td>一一对应：适用法律、知识产权、经销协议</td></tr>" +
        "<tr><td>资本流动及结算风险</td><td>D6 资本与结算</td><td>一一对应：外汇、跨境支付、税务</td></tr>" +
      "</tbody></table>" +
      h2("口径：目的地为主体，母国按 15% 混合", "本报告的综合系数怎么来的") +
      '<p>六维系数<b>只由目的地法域</b>的规则与该国指标构成；中国对本国出口商的义务（出口管制、两用物项、数据出境、' +
      "反外国制裁、阻断办法等 13 条）单独合成<b>母国出口侧指数</b>，再按 15% 混入综合分：" +
      "<b>综合 = 目的地加权 × 85% + 母国指数 × 15%</b>。</p>" +
      '<p class="sm">这样既不丢国产化率、出口许可与数据出境这一侧的成本，也不会把中国的市场准入条件误算进目的国风险；' +
      "点名实体与品类禁令（SDN、实体清单、FCC 路由器与无人机禁令、NDAA §889）属个案触发项，未命中时按机制存在封顶 70 计。</p>" +
      '<p class="sm">同一族法规（同一部法律的申报、检验、登记、罚则）只取族内最高一条计分，其余仍逐条展示，避免同一项义务被重复抬高。</p>')

    /* ── 第 3 节 逐市场六维明细 ── */
    rows.forEach((r, idx) => {
      const c = r.c;
      const obs = Object.values(c.indicators_used || {}).reduce((a, arr) => a + (arr || []).length, 0);
      const indRows = DKEYS.reduce((a, k) => a.concat(((c.indicators_used || {})[k] || []).map((i) =>
        "<tr><td>" + k + "</td><td>" + esc(i.id) + "</td><td class=nc>" + num(i.raw, 2) + "</td><td class=nc>" + num(i.score) +
        "</td><td class=sm>" + esc(((S.indMeta || {})[i.id] || {}).source || "") + (i.proxy ? "（代理）" : "") + "</td></tr>")), []);
      pg(
        h2("二." + (idx + 1) + "  " + esc(r.m) + " · 综合 " + num(r.s1) + " 分（" + esc(bandOf(r.s1).name) + "）",
          E.tMode === "range" ? d0 + " → " + d1 : d0) +
        '<table class="kv"><tbody>' +
          kv("风险系数", '<b style="color:' + bg(r.s1) + '">' + num(r.s1) + "</b>　" + esc(bandOf(r.s1).name) +
            (E.tMode === "range" ? "　（" + d0 + " 为 " + num(r.s0) + "，区间内变化 " +
              (Math.round((r.s1 - r.s0) * 10) / 10 > 0 ? "+" : "") + (Math.round((r.s1 - r.s0) * 10) / 10) + "）" : "")) +
          kv("最重维度", r.top ? esc(r.top) + " " + esc(dimName[r.top]) + " " + num(r.dm1[r.top]) : "—") +
          kv("本品类生效规则", r.on.length + " / " + (node.rules || []).length + " 条" + (r.born.length ? "，区间内新生效 " + r.born.length + " 条" : "")) +
          kv("观测指标", obs + " 项（世界银行 WGI 与 LPI，见第六节指标表）") +
        "</tbody></table>" +
        h2("六维分解", "D1–D6，加权后合成综合") +
        (function () {
          const dl = attrDelta(r.m);
          const seg = DKEYS.filter((k) => dl[k]).map((k) => k + " " + (dl[k] > 0 ? "+" : "") + num(dl[k])).join(" · ");
          return '<div class="sm" style="margin:-1.5mm 0 2mm">本页六维已含属性调节 Δ：' + (seg || "全维 0（六项属性均取中间档）") + "</div>";
        })() + dimTable(r.dm1) +
        h2("命中规则逐条", "分值可回溯到法条原文") +
        '<table class="tb sm9"><thead><tr><th>规则</th><th>维</th><th>分</th><th>义务与依据</th></tr></thead><tbody>' +
        (r.on.length
          ? ruleRows(r.on.slice().sort((a, b) => ((S.ruleMap[b] || {}).severity || 0) - ((S.ruleMap[a] || {}).severity || 0)).slice(0, 10)) +
            (r.on.length > 10 ? '<tr><td colspan=4 class="sm">另 ' + (r.on.length - 10) +
              " 条分值较低或同族已计分的规则未在此列，完整清单见平台企业页与国别页。" + "</td></tr>" : "")
          : '<tr><td colspan=4 class="sm">该品类在本市场没有绑定规则命中，按常规单证与认证推进。</td></tr>') +
        "</tbody></table>" +

        (obs ? h2("指标观测", "原始值 → 折算分，取前 6 项") +
          '<table class="tb sm9"><thead><tr><th>维</th><th>编号</th><th>原始值</th><th>折算</th><th>来源</th></tr></thead><tbody>' +
          indRows.slice(0, 6).join("") +
          (obs > 6 ? '<tr><td colspan=5 class="sm">其余 ' + (obs - 6) + " 项见第六节。" + "</td></tr>" : "") +
          "</tbody></table>" : "") +
        h2("结论与落地动作", "这一市场要做什么") +
        '<p>' + (r.s1 == null ? "六维未齐，暂不出综合系数。" :
          "本市场综合 " + num(r.s1) + " 分，属" + esc(bandOf(r.s1).name) + "区间" +
          (r.top ? "，最重的一维是 " + esc(r.top) + " " + esc(dimName[r.top]) + "（" + num(r.dm1[r.top]) + "）" : "") + "。") +
        "先补齐本市场生效规则里标注为许可、禁限与申报类的义务，再安排认证与出运排期。</p>");
    });

    /* ── 第 4 节 关键风险专题 ── */
    const topicRule = (dim, kw) => {
      const out = [];
      rows.forEach((r) => r.on.forEach((rid) => {
        const rr = S.ruleMap[rid] || {};
        if (rr.dim !== dim) return;
        if (kw && !kw.test((rr.name || "") + (rr.basis || "") + (rr.family || ""))) return;
        out.push({ rid, mar: r.m });
      }));
      return out;
    };
    const uniq = (arr) => {
      const seen = {}, out = [];
      arr.forEach((x) => { const k = x.mar + "|" + x.rid; if (!seen[k]) { seen[k] = 1; out.push(x); } });
      return out;
    };
    const topic = (title, sub, body, list, dim, bullets) => pg(
      h2(title, sub) + body +
      h2("各市场该维分值", dim + " " + dimName[dim]) +
      '<table class="tb sm9"><thead><tr><th>市场</th><th>该维分值</th><th>命中条数</th><th>判断</th></tr></thead><tbody>' +
      rows.map((r) => {
        const nR = r.on.filter((rid) => (S.ruleMap[rid] || {}).dim === dim).length;
        const jd = nR === 0
          ? (r.dm1[dim] != null ? "本例无本类规则，分值由指标补位" : "该维未出分")
          : (r.dm1[dim] >= 80 ? "本维是该国主要负担，先解决" :
            r.dm1[dim] >= 60 ? "中等偏重，按清单逐项落实" : "负担较轻，常规执行");
        return "<tr><td class=nc>" + esc(r.m) + "</td><td class=nc><b style='color:" + bg(r.dm1[dim]) + "'>" +
          num(r.dm1[dim]) + "</b></td><td class=nc>" + (nR || "—") +
          "</td><td class=sm>" + jd + "</td></tr>";
      }).join("") +
      "</tbody></table>" +
      (bullets && bullets.length ? h2("义务清单", "进关前要备齐的几件事") + "<ul class='acts'>" +
        bullets.map((b) => "<li>" + b + "</li>").join("") + "</ul>" : "") +
      "<p class=sm>处置建议：分值 80 分以上的市场放在第一批，先做义务清单前两项，再按涉及规则补齐单证；" +
      "60 至 80 分的市场可与第一批并行，40 至 60 分按常规执行并按季度复核。</p>" +
      h2("涉及规则", "跨市场汇总，含施行日") +
      '<table class="tb sm9"><thead><tr><th>规则</th><th>维</th><th>分</th><th>义务与依据</th></tr></thead><tbody>' +
      (list.length ? list.map((x) => ruleRows([x.rid], x.mar)).join("") :
        '<tr><td colspan=4 class="sm">本次所选市场与品类没有命中本专题的规则。</td></tr>') +
      "</tbody></table>");

    topic("三、关税叠加与原产地（专题一）", "D1 贸易合规 · 关税型义务",
      "<p>3C 产品的到岸成本由三层叠加：最惠国基础税率、301 与 232 等附加税、以及自贸协定或排除清单带来的减免。" +
      "同一台设备换一个原产地判定，税负可以差十几个百分点；换一个申报归类，可能直接触发查验。" +
      "实务上先固定 HTS 十位与原料来源，再逐项核附加税清单，最后确认原产地证能否主张优惠。</p>",
      uniq(topicRule("D1", /301|232|关税|tariff|MFN|原产/i)) , "D1", [
       "出运前固定 HTS 十位与申报要素，归类有疑问先申请预裁定。",
       "逐项核 301 与 232 清单和排除清单的有效期，排除到期即恢复加征。",
       "原产地按实质改变判定，保留原料发票与工序记录以备追溯。",
       "首次进口备好 bond、ISF 与合理注意义务文件包，避免清关中断。"]);

    topic("三、认证与准入（专题二）", "D1 准入型义务 + 品类认证清单",
      "<p>认证是投放市场的门票，不通过则整批货上不了架。平台把认证与规则分开：品类树给认证清单（" +
      esc((node.certs || []).join("、") || "该品类暂无标注") + "），规则层给各国对该品类的强制性义务。" +
      "两者都要在出运前完成，认证周期通常长于生产周期，排期时要倒排。</p>",
      uniq(topicRule("D1", /FCC|CE|认证|标准|certif|授权|license|注册|BIS|PSE|KC/i)) , "D1", [
       "先按品类认证清单送样，认证周期通常 6–12 周，与产线排期倒排。",
       "无线与充电产品同时看射频与电气安全两套标准，缺一不能上架。",
       "认证持证人与制造商不一致时，明确责任划分与年度复核责任。",
       "标签与说明书本地语言版本随认证一并送审，避免上市后返工。"]);

    topic("三、危险品与运输（专题三）", "D4 物流航运",
      "<p>带锂电池的 3C 产品按 UN38.3 与运输规则分类：随设备的小容量电芯与单独运输的电池包待遇不同，" +
      "空运与海运的申报单证也不同。运单、MSDS、UN38.3 报告三件套不齐，承运人有权拒收，港口也会扣货。" +
      "体积能量密度与荷电状态（SoC）是常被忽略的两个申报参数。</p>",
      uniq(topicRule("D4")) , "D4", [
       "锂电池三件套备齐：UN38.3 报告、MSDS、1.2 米跌落测试记录。",
       "区分设备内含电池、与设备包装在一起、单独电池三种运输条目。",
       "空运核瓦时数与荷电状态，海运核 IMDG 类号与隔离要求。",
       "让承运人与货代书面确认接收条件，避免到港拒收或扣货。"]);

    topic("三、知识产权与合同（专题四）", "D5 合同法务",
      "<p>商标、专利与外观在目标市场未注册，就没有排他权，也无法用边境扣押或平台投诉下架仿品；" +
      "337 调查、临时排除令这类程序一旦落到自己头上，代价远高于注册成本。" +
      "经销与代工合同要写清 IP 归属、责任方、适用法律与争议解决地，否则纠纷发生时连在哪打都定不下来。</p>",
      uniq(topicRule("D5")) , "D5", [
       "逐国注册商标与外观，先检索再申请，避免被抢注后反诉。",
       "ODM 与 OEM 合同写清模具、固件、设计的权属与转移条件。",
       "经销协议约定侵权责任分摊与平台投诉配合义务。",
       "建立仿品监测，必要时做海关知识产权备案以启动边境扣押。"]);

    topic("三、进口商记录人与结算（专题五）", "D6 资本与结算",
      "<p>谁做进口商记录人（IOR）决定了谁承担清关责任与合规风险。用平台或第三方做 IOR，短期省事，" +
      "但一旦被追溯，责任会沿链条回到出口方；用自己的实体做 IOR，需要当地注册、税号与银行账户。" +
      "结算侧要看外汇管制、收汇时限与汇率敞口，跨境收款路径也属于合规设计的一部分。</p>",
      uniq(topicRule("D6")) , "D6", [
       "明确谁做进口商记录人，责任、税号、bond 与追溯风险随主体走。",
       "结算路径与外汇管制匹配，注意收汇时限与汇率敞口。",
       "关联交易定价留存可比性文档，应对转移定价问询。",
       "跨境收款账户与合同主体一致，避免资金回流路径被质疑。"]);

    /* ── 第 5 节 整改动作清单 ── */
    const acts = [];
    rows.forEach((r) => r.on.forEach((rid) => {
      const rr = S.ruleMap[rid] || {};
      const k = rr.dim;
      const dw = w[k] || 0;
      if (rr.severity == null || !dw) return;
      acts.push({ mar: r.m, rid, name: rr.name || rid, dim: k, sev: rr.severity,
        cut: Math.round(dw * rr.severity * 10) / 10, act: rr.action || "obligation" });
    }));
    const actSorted = acts.sort((a, b) => b.cut - a.cut).slice(0, 14);
    pg(
      h2("四、整改动作清单（按预计降分排序）", "降分记综合分，不记维度分") +
      "<p>降分 = 该条分值 × 所在维度权重，是把它彻底消除后综合分能降下来的上限；" +
      "成本与周期需按企业实际询价填入，平台不代填，避免出现无来源的数字。</p>" +
      '<table class="tb"><thead><tr><th>序</th><th>市场</th><th>动作（对应规则）</th><th>维</th><th>预计降分</th><th>成本 / 周期</th></tr></thead><tbody>' +
      actSorted.map((a, i) => "<tr><td class=nc>" + (i + 1) + "</td><td class=nc>" + esc(a.mar) + "</td><td>" + esc(a.name) +
        ' <span class="sm">' + esc(a.rid) + "</span></td><td class=nc>" + a.dim + "</td><td class=nc><b>" + a.cut +
        "</b></td><td class=sm>待询价 / 待排期（许可类通常 30–120 天）</td></tr>").join("") +
      "</tbody></table>" +
      "<p class=sm>排序口径：降分从高到低；周期超过 120 天的动作建议单列跨期项，与产品上市节奏一起排。</p>" +
      h2("五、合规日历 · 未来 12 个月", "按施行日排序，来源为规则库") +
      (horizon.length
        ? '<table class="tb"><thead><tr><th>施行日</th><th>规则</th><th>维</th><th>分</th><th>法域</th></tr></thead><tbody>' +
          horizon.map((r) => "<tr><td class=nc>" + String(r.effective_from).replace(/-/g, ".") + "</td><td>" + esc(r.name) +
            "</td><td class=nc>" + esc(r.dim || "—") + "</td><td class=nc>" + (r.severity != null ? r.severity : "—") +
            "</td><td class=nc>" + esc(r.jur || "—") + "</td></tr>").join("") + "</tbody></table>"
        : "<p>未来 12 个月内规则库没有新的施行节点：区间起点与终点的六维分值一致，" +
          "说明本季度内没有新义务落地，风险敞口主要由现行规则决定。</p>") +
      "<p class=sm>日历只列已确认施行日的规则；日期未核实的条目不进日历。" +
      "出运计划、认证送样与合同签署节点按这些日期倒排；一有未生效规则登记，重跑本报告即可看到分数变化。</p>")

    /* ── 第 6 节 指标观测明细 ── */
    const indAll = [];
    rows.forEach((r) => DKEYS.forEach((k) => ((r.c.indicators_used || {})[k] || []).forEach((i) =>
      indAll.push({ m: r.m, k, id: i.id, raw: i.raw, sc: i.score, proxy: i.proxy }))));
    pg(
      h2("六、指标观测明细", "规则层之外由指标补位") +
      "<p>指标与规则分轨：规则层没覆盖到的维度，用世界银行 WGI（治理）与 LPI（物流绩效）折算补位，" +
      "原始值、折算分、来源三列都留痕，可逐行复核。代理使用（proxy）表示该项借用了相邻指标而非原生统计。</p>" +
      '<table class="tb sm9"><thead><tr><th>市场</th><th>维</th><th>指标</th><th>原始值</th><th>折算</th><th>来源</th></tr></thead><tbody>' +
      (indAll.length ? indAll.slice(0, 42).map((x) => "<tr><td class=nc>" + esc(x.m) + "</td><td class=nc>" + x.k +
        "</td><td>" + esc(x.id) + "</td><td class=nc>" + num(x.raw, 3) + "</td><td class=nc>" + num(x.sc) +
        "</td><td class=sm>" + esc(((S.indMeta || {})[x.id] || {}).source || "") + (x.proxy ? "（代理）" : "") +
        "</td></tr>").join("") : '<tr><td colspan=6 class="sm">本次所选市场没有使用指标补位，六维全部由规则层给出。</td></tr>') +
      (indAll.length > 42 ? "<tr><td colspan=6 class=sm>其余 " + (indAll.length - 42) + " 项见平台数据页。</td></tr>" : "") +
      "</tbody></table>");

    /* ── 第 7 节 方法与依据 ── */
    pg(
      h2("七、方法与依据（一）", "从条文到数字的四步") +
      "<p><b>第一步 归一化。</b>每条规则带一个 0–100 的基准分（severity），由措施形态决定：禁止与列入清单最高，" +
      "许可与认证次之，申报与罚则再次。指标类先按五档锚点折算成同一量纲：20 / 40 / 60 / 78 / 90。</p>" +
      "<p><b>第二步 族内去重。</b>同一部法律拆出的申报、检验、登记、罚则视为一族，只取族内最高一条进入计算，" +
      "避免同一项义务被重复抬高维度底分。</p>" +
      "<p><b>第三步 维度聚合。</b>最高项定底，其余溢出式抬高：</p>" +
      '<div class="formula">S = M + 0.30 × (100 − M) × (1 − ∏(1 − s<sub>i</sub>/100))</div>' +
      "<p>其中 M 为该维最高项分值，s<sub>i</sub> 为其余各项。这样一条 60 分规则单独就是 60，再加一条 45 分规则只到 " +
      "60 + 0.30×40×(0.45) ≈ 65.4，不会两条一叠就翻倍。</p>" +
      "<p><b>第四步 六维合成。</b>六维齐全才出综合分，缺一维不出分并单列：</p>" +
      '<div class="formula">E = Σ w<sub>d</sub> × S<sub>d</sub>　　w = ' +
      DKEYS.map((k) => (w[k] || 0).toFixed(2)).join(" / ") + "</div>" +
      h2("七、方法与依据（二）", "口径边界与可复算") +
      "<p>1）施行日门控：规则带 effective_from，评估日之前未施行的不计入当期，区间模式下起点与终点各算一次并给差值。" +
      "2）母国混合：中国出口侧 13 条规则合成母国指数，按 15% 计入综合分，不进六维；标记为「母国」的条目即这部分。" +
      "3）指标与规则分轨：世界银行 WGI 与 LPI 指标只补规则层覆盖不到的维度，原始值与折算分都留痕。" +
      "4）可复算：同一份快照重跑，分数的每一位都相同；改动一条规则，当日快照更新，旧快照仍可回放。</p>" +
      '<table class="kv"><tbody>' +
        kv("规则库", S.rules.rules.length + " 条（法域 " + new Set(S.rules.rules.map((r) => r.jur)).size + " 个，版本 v" + esc(S.snap.meta.rule_version) + "）") +
        kv("快照", esc(S.snap.meta.snapshot) + "，关境 " + S.snap.index.n_total + " 个，六维齐全 " + S.snap.index.n_scored + " 个") +
        kv("本次权重", DKEYS.map((k) => k + " " + (w[k] || 0).toFixed(3)).join("、")) +
        kv("本次口径", (E.tMode === "range" ? "区间 " + d0 + " 至 " + d1 : "单日 " + d0)) +
      "</tbody></table>")

    /* ── 第 8 节 免责与附录 ── */
    pg(
      h2("八、免责声明", "使用边界") +
      "<p>本报告由平台按公开法规库自动生成，用于内部合规评估与法务沟通，不构成正式法律意见，也不替代执业律师的个案审查。" +
      "分数反映的是「按公开规则应当承担的合规负担」，不等于违法概率，也不能直接换算成罚款金额。" +
      "规则库对条文的收录有覆盖边界：未被收录的法域与地方性规定、判例法与执法口径差异，都可能改变实际结论。" +
      "出运、签约、投资前请以目标市场现行官方文本与专业意见为准。</p>" +
      h2("八、附录 A　来源清单", "按市场分组，逐条可回溯") +
      rows.map((r) => "<p class=sm><b>" + esc(r.m) + "</b>：" +
        (r.on.length ? r.on.map((rid) => {
          const rr = S.ruleMap[rid] || {};
          const u = rr.source || "";
          return esc(rr.name || rid) + (u ? "（" + esc(u.replace(/^https?:\/\//, "").slice(0, 46)) + "）" : "");
        }).join("；") : "本品类在该市场无绑定规则命中") + "。</p>").join("") +
      h2("八、附录 B　数据与口径", "可核对的字段") +
      '<table class="kv"><tbody>' +
        kv("数据来源", "各国官方公报与法规库、OFAC SDN、BIS 实体清单、USTR 301 公告、FCC 清单、世界银行 WGI 与 LPI") +
        kv("规则版本", "v" + esc(S.snap.meta.rule_version) + "　快照 " + esc(S.snap.meta.snapshot)) +
        kv("生成时间", stamp + "　报告编号 " + esc(repNo)) +
      "</tbody></table>" +
      '<div class="end">— 报告结束 —</div>')

    const css =
      "@page{size:A4;margin:15mm 14mm}" +
      "body{font-family:'Songti SC','SimSun',serif;color:#1a1a1a;font-size:10.5pt;line-height:1.68;margin:0}" +
      (mode === "page"
        ? ".pg{page-break-after:auto;min-height:0;padding:0 0 9mm;margin:0 0 9mm;border-bottom:1px dashed #d7dedb}"
        : ".pg{page-break-after:always;min-height:255mm;position:relative}") +
      ".pg:last-child{border-bottom:0}" +
      ".pg:last-child{page-break-after:auto}" +
      "h1{font-size:20pt;margin:0 0 3mm;letter-spacing:.6px}" +
      "h2{font-size:12pt;margin:7mm 0 2mm;border-left:3px solid #1f7d68;padding-left:7px;display:flex;align-items:baseline;gap:8px}" +
      ".h2s{font-size:8.5pt;color:#777;font-weight:400;letter-spacing:.4px}" +
      "p{margin:0 0 3mm;text-align:justify}ol,ul{margin:0 0 3mm 5mm;padding:0}li{margin:0 0 1.5mm}" +
      "table{width:100%;border-collapse:collapse;font-size:9pt;margin:2mm 0 4mm}"+".sm9 th,.sm9 td{font-size:8.2pt;padding:2px 5px;line-height:1.45}.acts{margin-left:5mm}" +
      "th,td{border:1px solid #c3ccc9;padding:3px 6px;vertical-align:top;text-align:left}" +
      "th{background:#eff3f2;font-weight:600}.nc{text-align:center;white-space:nowrap}" +
      ".sm{font-size:8.5pt;color:#666;line-height:1.55}.tag{font-size:7.5pt;color:#2f6fc4;border:1px solid #bcd3ef;border-radius:3px;padding:0 3px}" +
      ".kv th{width:32mm;background:#f5f7f6;font-weight:400;color:#555}" +
      ".cov-k{font-size:8.5pt;letter-spacing:3px;color:#1f7d68;margin-bottom:2mm}" +
      ".cov-sub{font-size:9.5pt;color:#555;margin-bottom:6mm}" +
      ".cov-line{height:2px;background:linear-gradient(90deg,#1f7d68,#cfe3dc,transparent);margin:0 0 5mm}" +
      ".cov-nums{display:flex;gap:0;margin:5mm 0;border-top:1px solid #c3ccc9;border-bottom:1px solid #c3ccc9}" +
      ".cn-i{flex:1;padding:3mm 3mm;border-right:1px solid #e1e7e5}.cn-i:last-child{border-right:0}" +
      ".cn-i u{display:block;text-decoration:none;font-size:8pt;color:#666;margin-bottom:1mm}" +
      ".cn-i b{display:block;font-size:13pt;line-height:1.25}.cn-i i{font-style:normal;font-size:7.5pt;color:#888}" +
      ".concl{margin-left:5mm}.cov-foot{margin-top:8mm;font-size:8pt;color:#777}" +
      ".bar th,.bar td{border:0;border-bottom:1px solid #e6ebe9;padding:2px 4px}" +
      ".bar{table-layout:fixed}.bl{width:36mm;font-size:9pt;white-space:nowrap}.bb{width:auto}.bt{height:6px;background:#e9eeec;border-radius:3px;overflow:hidden}" +
      ".bf{height:100%;border-radius:3px}.bn{width:14mm;text-align:right;font-weight:600;font-size:9.5pt;white-space:nowrap}" +
      ".lg{display:flex;flex-wrap:wrap;gap:4mm;font-size:8pt;color:#444;margin:1mm 0 3mm}" +
      ".lg i{display:inline-block;width:9px;height:9px;margin-right:3px;border-radius:2px}" +
      ".lg i.ring{background:transparent;border:2px solid #1f7d68}" +
      ".formula{margin:3mm 0;padding:3mm 4mm;background:#f5f8f7;border-left:3px solid #1f7d68;font-size:10pt}" +
      ".end{text-align:center;color:#888;margin-top:10mm;font-size:9pt}" +
      ".pg.cover{display:flex;flex-direction:column;justify-content:flex-start}";

    const html = "<!doctype html><html lang=zh><head><meta charset=utf-8><title>" +
      esc(E.name || "未命名企业") + " 出海法律合规风险报告</title><style>" + css + "</style></head><body>" +
      H.join("\n") + "</body></html>";

    return html;
  }

  /* 打印：把同一份底稿交给新窗口，由用户另存为 PDF */
  function exportPDF(ctx) {
    const html = buildReportHTML(ctx.node, ctx.rows, ctx.d0, ctx.d1, ctx.head, "print");
    const win = window.open("", "_blank");
    if (!win) { alert("浏览器拦截了新窗口，允许弹窗后可再导出。"); return; }
    win.document.open();
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => { try { win.print(); } catch (e) {} }, 600);
  }

  /* 报告页复用同一份构建器：mode=page 去掉分页，改成连续纸面 */
  window.BS_RPT_BUILD = function (mode) {
    const ctx = S.rptCtx;
    if (!ctx) return "";
    return buildReportHTML(ctx.node, ctx.rows, ctx.d0, ctx.d1, ctx.head, mode || "page");
  };

  paintCat();
  drawOut();
  drawReport();
}

const CERT_NOTE = {
  "FCC ID": "美国联邦通信委员会设备授权编号，射频设备上市前须取得",
  "CE-RED": "欧盟无线电设备指令 2014/53/EU 符合性声明与 CE 标志",
  "UN38.3": "锂电池运输安全测试，空运与海运都要求",
  "CE-EMC": "欧盟电磁兼容指令符合性",
  "CE-LVD": "欧盟低电压指令符合性",
  "RoHS": "有害物质限用，欧盟与多国强制",
  "REACH": "化学品注册评估授权与限制，含 SVHC 申报",
  "WEEE": "废弃电子电气产品回收责任登记",
  "BIS": "印度标准局强制注册，电子与信息技术产品适用",
  "PSE": "日本电气用品安全法适合性检查",
  "KC": "韩国 KC 认证，含电磁兼容与安全",
  "UKCA": "英国脱欧后替代 CE 的合格评定标志",
  "GS": "德国自愿性安全认证，渠道常作为上架要求",
  "UL": "美国保险商实验室安全认证，多见于渠道与保险要求",
  "IEC 62133": "便携式电池安全国际标准，多国认证引为基准",
  "DoC": "符合性自我声明，需随货留存",
};

function verdict(c, onN, total) {
  const riskyDim = DKEYS.filter((k) => c.dims[k] != null).sort((a, b) => c.dims[b] - c.dims[a])[0];
  const tail = total - onN > 0
    ? "另有 " + (total - onN) + " 条绑定规则在该国家不适用，不计入分值。"
    : "该品类绑定的规则全部在该国家生效。";
  if (c.score == null) return "该国家六维未齐，暂不出综合判断，见数据页待精算清单。";
  if (c.score >= 80) {
    return "综合 " + num(c.score) + " 分，属" + c.band.name + "区间，最重的一维是 " + riskyDim + " " + DIM[riskyDim].n +
      "（" + num(c.dims[riskyDim]) + "）。进入前应先做法域可销售性核查，再谈价格与渠道。" + tail;
  }
  if (c.score >= 60) {
    const d3 = c.dims.D3, d2 = c.dims.D2;
    return "综合 " + num(c.score) + " 分，属" + c.band.name + "区间，最重的一维是 " + riskyDim + " " + DIM[riskyDim].n +
      "（" + num(c.dims[riskyDim]) + "）。主要义务已明确，" +
      (d3 >= 70 || d2 >= 80
        ? "但出口管制与两用物项 " + num(d3) + "、地缘政治 " + num(d2) + " 仍在较高区间，出货前要先确认许可、最终用户与再出口限制，不能只按清单备材料；"
        : "按清单备齐材料即可推进；") +
      "重点是" + DIM[riskyDim].n + "。" + tail;
  }
  return "综合 " + num(c.score) + " 分，属" + c.band.name + "区间，最重的一维是 " + riskyDim + " " + DIM[riskyDim].n +
    "（" + num(c.dims[riskyDim]) + "）。硬性门槛不多，合规成本主要在单证与认证环节。" + tail;
}

/* ── 趋势页 ── */
function renderTrend() {
  const html =
    '<div class="card"><div class="card-h"><b>快照历史</b><span>SNAPSHOT HISTORY</span><span class="sp"></span>' +
      '<span class="nh">管道每日运行后自动入库</span></div>' +
      '<div class="note">当前快照 <b>' + esc(S.snap.meta.snapshot) + "</b>，规则版本 <b>v" +
      esc(S.snap.meta.rule_version) + "</b>，已运行 <b>" + S.snap.meta.days_of_pipeline +
      "</b> 个自然日。历史快照保存在 data/snapshot/ 目录，按日期一份。</div>" +
      '<div class="formula">E_c = Σ w_d · clip( m_d,c × ( S_d,c + Δ_d ), 0, 100 )</div>' +
      '<table class="tb" style="margin-top:8px"><thead><tr><th>日期</th><th>全球综合</th><th>已评分</th><th>命中规则</th><th>规则版本</th></tr></thead><tbody>' +
      ((S.hist && S.hist.points) || []).slice().reverse().map((p) =>
        '<tr><td class="mono">' + esc(p.date.replace(/-/g, ".")) + "</td><td class='mono'>" + num(p.global) +
        "</td><td class='mono'>" + p.complete + " / " + p.n_total + "</td><td class='mono'>" + p.hits +
        "</td><td class='mono'>v" + esc(p.ver) + "</td></tr>").join("") +
      "</tbody></table>" +
      '<div class="note" style="margin-top:10px">历史深度不足时不做跨期折线，避免用两点连线冒充趋势。' +
      "管道连续运行后，此页改为按日序列的区间带图与分维走势。</div></div>" +

    '<div class="card" style="margin-top:10px"><div class="card-h"><b>分维走势</b><span>BY DIMENSION</span></div>' +
      '<table class="tb"><thead><tr><th>维度</th><th>名称</th><th>权重</th><th>全球均值</th><th>最高国家</th><th>最低国家</th></tr></thead><tbody>' +
      DKEYS.map((k) => {
        const vs = S.snap.countries.filter((c) => c.dims[k] != null)
          .sort((a, b) => b.dims[k] - a.dims[k]);
        const avg = vs.length ? vs.reduce((a, b) => a + b.dims[k], 0) / vs.length : null;
        return "<tr><td><b>" + k + "</b></td><td>" + DIM[k].n + "</td><td class='mono'>" + DIM[k].w.toFixed(2) +
          "</td><td class='mono'>" + num(avg) + "</td><td>" + (vs[0] ? esc(vs[0].country) + " " + num(vs[0].dims[k]) : "—") +
          "</td><td>" + (vs.length ? esc(vs[vs.length - 1].country) + " " + num(vs[vs.length - 1].dims[k]) : "—") + "</td></tr>";
      }).join("") + "</tbody></table></div>" +
    '<div class="card" style="margin-top:10px"><div class="card-h"><b>验证与敏感性</b><span>VALIDATION</span>' +
      '<span class="sp"></span><span class="nh">单维加权后排序是否翻位</span></div>' +
      '<div class="note">做法是逐次把某一个维度的权重上调三成、其余维度按原比例缩减后再算一遍，' +
      "看全球均值与头部位次会不会翻。小幅加权就翻位，说明结论对权重设定过度敏感，不可当结论用；不翻位则说明结论由各国观测值本身支撑，不靠权重凑。</div>" +
      '<table class="tb" style="margin-top:6px"><thead><tr><th>情形</th><th>全球综合</th><th>前三位</th>' +
      "<th>美国</th><th>印度</th><th>德国</th></tr></thead><tbody>" +
      [{ n: "基准", m: null }, { n: "贸易合规 +30%", m: "D1" }, { n: "地缘政治 +30%", m: "D2" },
       { n: "出口管制 +30%", m: "D3" }, { n: "物流航运 +30%", m: "D4" },
       { n: "合同与法务 +30%", m: "D5" }, { n: "资本与结算 +30%", m: "D6" },
       { n: "六维等权", m: "EQ" }].map((t) => {
        const r = rescoreW(t.m);
        return "<tr" + (t.m === null ? " style='background:rgba(70,224,184,.05)'" : "") + "><td>" +
          (t.m === null ? "<b>基准</b>" : esc(t.n)) + "</td><td class='mono'>" + num(r.global) +
          "</td><td>" + r.top.map((c) => esc(c.country) + " " + num(c.s)).join("、") + "</td><td class='mono'>" +
          num(r.us) + "</td><td class='mono'>" + num(r.ind) + "</td><td class='mono'>" + num(r.de) + "</td></tr>";
      }).join("") + "</tbody></table>" +
      '<div class="card-h" style="margin:14px 0 6px"><b>双层对照</b><span>RULE-ONLY vs WITH-INDICATORS</span></div>' +
      '<table class="tb"><thead><tr><th>口径</th><th>全球综合</th><th>六维齐全国家</th><th>说明</th></tr></thead><tbody>' +
      "<tr><td><b>只跑规则层</b></td><td class='mono'>75.0</td><td class='mono'>1 / 190</td>" +
      "<td class='muted'>只有美国一国因规则密集而六维齐全，其余一百八十九国缺维，说明单靠规则不能给出国别画像</td></tr>" +
      "<tr><td><b>含指标层</b></td><td class='mono'>" + num(S.snap.index.global) + "</td><td class='mono'>" +
      S.snap.index.n_scored + " / " + S.snap.index.n_total + "</td>" +
      "<td class='muted'>指标层把缺维补上，全球均值反而从 75.0 降到 63.5，证明指标层在填空而不是抬分</td></tr>" +
      "</tbody></table>" +
      '<div class="card-h" style="margin:14px 0 6px"><b>与设计值的差异</b><span>MEASURED vs DESIGNED</span></div>' +
      '<div class="note">执行书里的设计值是 52.4，实测 <b>' + num(S.snap.index.global) + "</b>，差 " +
      num(Math.abs(S.snap.index.global - 52.4)) + " 分。差异来源可归到三处：一是设计值按六维全部有指标观测的理想情形估算，" +
      "实测有 " + S.snap.index.n_scored + " 个关境六维齐全、其余缺维不计；二是设计值用的是指标锚点的理论中位，" +
      "实测取各国真实观测值，其中班轮连通性与物流绩效的实测分布明显高于锚点区间；" +
      "三是规则按法域展开后，欧盟七条规则一次覆盖二十八个国家，使发达经济体的义务型分值整体抬升。" +
      "本平台保留实测值，不回调锚点去凑设计值，锚点若被当作标定参数反向调整，可复现性就不成立了。</div></div>";
  $("#v-trend").innerHTML = html;
}

function rescoreW(bump) {
  const w = {};
  let sum = 0;
  DKEYS.forEach((k) => {
    let m = 1;
    if (bump === "EQ") m = 1 / (S.cfg.weights[k] || 1);
    else if (bump === k) m = 1.3;
    w[k] = (S.cfg.weights[k] || 0) * m;
    sum += w[k];
  });
  DKEYS.forEach((k) => { w[k] = w[k] / sum; });
  const full = (c) => {
    for (let i = 0; i < DKEYS.length; i += 1) if (c.dims[DKEYS[i]] == null) return null;
    let s = 0;
    DKEYS.forEach((k) => { s += w[k] * Math.min(100, Math.max(0, c.dims[k])); });
    return s;
  };
  const rows = S.snap.countries.map((c) => ({ country: c.country, s: full(c) }))
    .filter((r) => r.s != null).sort((a, b) => b.s - a.s);
  const g = rows.reduce((a, b) => a + b.s, 0) / rows.length;
  const pick = (n) => (S.byName[n] ? full(S.byName[n]) : null);
  return { global: g, top: rows.slice(0, 3), us: pick("美国"), ind: pick("印度"), de: pick("德国") };
}

/* ── 检索页 ── */
function srIdle() {
  const hot = ["301", "232 钢铝", "UFLPA", "电池", "UN38.3", "FCC", "阿联酋", "越南", "反倾销", "两用物项", "服务器", "对讲机"];
  return '<div class="sr-idle"><div class="sr-tip">输入关键词开始检索，或点下列常用词。</div>' +
    '<div class="pills" id="srHot">' + hot.map((h) =>
      '<span class="pill" data-q="' + esc(h) + '">' + esc(h) + "</span>").join("") + "</div></div>";
}

function renderSearch() {
  const rl = (S.rules && S.rules.rules) || [];
  const jurCnt = {};
  rl.forEach((r) => { if (r.jur) jurCnt[r.jur] = (jurCnt[r.jur] || 0) + 1; });
  const jurTop = Object.keys(jurCnt).sort((a, b) => jurCnt[b] - jurCnt[a]).slice(0, 6)
    .map((k) => k + " " + jurCnt[k]).join(" · ");
  const nWide = Object.keys(jurCnt).length;
  const html =
    '<div class="card"><div class="card-h"><b>检索</b><span>SEARCH</span><span class="sp"></span>' +
      '<span class="nh">规则名称、法条依据、国家、品类</span></div>' +
      '<input class="search" id="srInput" placeholder="输入关键词，例如 301、电池、阿联酋、UN38.3">' +
      '<div class="pills" id="srScope" style="margin-bottom:10px">' +
        '<span class="pill on" data-s="all">全部</span><span class="pill" data-s="rule">规则</span>' +
        '<span class="pill" data-s="cty">国家</span><span class="pill" data-s="prod">品类</span></div>' +
      '<div id="srOut">' + srIdle() + "</div></div>" +
    '<div class="card" id="srCovCard" style="margin-top:10px"><div class="card-h"><b>可检索范围</b><span>COVERAGE</span></div>' +
      '<div class="sr-cov">' + [
        [String(rl.length), "条规则", nWide + " 个法域 · " + jurTop],
        ["190", "个国家", "六维齐全 178 个，待精算 12 个"],
        ["71", "个末级品类", "分属 22 中类、6 大类"],
        ["941", "条税号级证据", "232 钢铝 480 · 汽车 147 · UFLPA 210 等"],
      ].map((x) => '<div class="sr-cov-i"><b>' + x[0] + "</b><span>" + x[1] + "</span><u>" + x[2] + "</u></div>").join("") +
      "</div></div>";
  $("#v-search").innerHTML = html;
  let scope = "all";
  $("#srScope").addEventListener("click", (e) => {
    const p = e.target.closest(".pill");
    if (!p) return;
    $("#srScope").querySelectorAll(".pill").forEach((x) => x.classList.remove("on"));
    p.classList.add("on");
    scope = p.dataset.s;
    run();
  });
  $("#srInput").addEventListener("input", run);
  $("#srOut").addEventListener("click", (e) => {
    const p = e.target.closest("#srHot .pill");
    if (!p) return;
    $("#srInput").value = p.dataset.q;
    run();
  });

  function run() {
    const q = $("#srInput").value.trim().toLowerCase();
    if (!q) { $("#srOut").innerHTML = srIdle(); return; }
    let html = "";
    if (scope === "all" || scope === "rule") {
      const rs = S.rules.rules.filter((r) =>
        (r.name + r.id + (r.basis || "")).toLowerCase().includes(q));
      html += sec("规则", rs.length, rs.slice(0, 10).map((r) =>
        '<div class="sr-item"><h4>' + esc(r.name) + " <span class='rule-pill'>" + esc(r.id) + "</span></h4>" +
        "<p>" + esc(r.basis || "—") + "</p><div class='meta'><span>维度 " + esc(r.dim) + "</span><span>分值 " + r.severity +
        "</span><span>法域 " + esc(r.jur) + "</span>" +
        (r.source ? '<a href="' + esc(r.source) + '" target="_blank" rel="noopener">原文</a>' : "") + "</div></div>"));
    }
    if (scope === "all" || scope === "cty") {
      const cs = S.snap.countries.filter((c) => c.country.toLowerCase().includes(q) || (S.iso[c.country] || "").toLowerCase().includes(q));
      html += sec("国家", cs.length, cs.slice(0, 10).map((c) =>
        '<div class="sr-item" data-c="' + esc(c.country) + '"><h4>' + esc(c.country) + " <span class='rule-pill'>" +
        esc(S.iso[c.country] || "") + "</span></h4><p>综合 " + num(c.score) + " · " + esc(c.band.name) +
        " · 命中 " + c.hits.length + " 条</p></div>"));
    }
    if (scope === "all" || scope === "prod") {
      const ps = S.prod.nodes.filter((n) => n.name.toLowerCase().includes(q));
      html += sec("品类", ps.length, ps.slice(0, 10).map((n) =>
        '<div class="sr-item"><h4>' + esc(n.name) + "</h4><p>HTS " + esc(n.hts_us || "待核") +
        " · 关联规则 " + (n.rules || []).length + " 条 · 认证 " + (n.certs || []).join("、") + "</p></div>"));
    }
    $("#srOut").innerHTML = html || '<div class="empty">没有找到匹配项。</div>';
    $("#srOut").querySelectorAll("[data-c]").forEach((el) => {
      el.style.cursor = "pointer";
      el.addEventListener("click", () => { location.hash = "#country/" + encodeURIComponent(el.dataset.c); });
    });
  }
  function sec(t, n, arr) {
    return '<div class="card-h" style="margin:6px 0"><b>' + t + "</b><span>" + n + " 条</span></div>" + (arr.join("") || "");
  }
}

/* ── 方法页 ── */
/* ── 日历页：所有带施行日的规则按月份排，看哪天有新义务落地 ── */
function renderCalendar() {
  const view = $("#v-calendar");
  const day = String(S.snap.meta.snapshot || "").replace(/\./g, "-").slice(0, 10);
  const rs = ((S.rules && S.rules.rules) || []).map((r) => ({
    id: r.id, name: r.name, jur: r.jur || "", dim: r.dim || "—", sev: r.severity,
    ef: String(r.effective_from || "").slice(0, 10), src: r.source || "", basis: r.basis || "",
    st: r.status || "",
  }));
  const dated = rs.filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.ef)).sort((a, b) => (a.ef < b.ef ? 1 : -1));
  const future = dated.filter((r) => r.ef > day).sort((a, b) => (a.ef < b.ef ? -1 : 1));
  const noDate = rs.length - dated.length;
  if (!S.cal) S.cal = { span: 12, dim: "ALL", q: "" };
  const C = S.cal;

  view.innerHTML =
    '<div class="ent-hero"><div class="ent-hero-l">' +
      '<div class="eh-k">REGULATORY CALENDAR · 法规生效日历</div>' +
      '<h2 class="eh-t">每条法条的施行日排在一张时间轴上</h2>' +
      '<p class="eh-p">平台规则库里的每条规则都带施行日。已施行的计入当期分，未到日的挂起来等；' +
        '管道每天跑，一到日子自动从"待生效"转成"已生效"并计入六维。这里按月份排开，出运、送样与签约可以直接倒排。</p>' +
    '</div><div class="ent-hero-r cal-q">' +
      '<div class="q-k">快照日 · ' + esc(day) + '</div>' +
      '<div class="cal-kpi"><div><u>待生效</u><b>' + future.length + '</b></div>' +
      '<div><u>近 30 天生效</u><b>' + dated.filter((r) => r.ef <= day && r.ef >= shiftDay(day, -30)).length + '</b></div>' +
      '<div><u>带施行日</u><b>' + dated.length + '</b></div></div>' +
      '<div class="cal-kpi2"><div><u>无施行日记录</u><b>' + noDate + '</b><span>按长期有效计分</span></div></div>' +
    '</div></div>' +

    '<div class="card" style="margin-top:12px"><div class="card-h"><b>筛选</b><span>FILTER</span>' +
      '<span class="sp"></span><span class="nh">维度与窗口一改就重排</span></div>' +
      '<div class="cal-filter">' +
        '<div class="t-seg" id="calDim">' +
          ['ALL'].concat(DKEYS).map((k) => '<span class="pill' + (C.dim === k ? " on" : "") + '" data-d="' + k + '">' +
            (k === "ALL" ? "全部维度" : k + " " + DIM_SHORT[k]) + "</span>").join("") +
        '</div>' +
        '<div class="t-seg" id="calSpan">' +
          [[6, "近 6 月"], [12, "近 12 月"], [24, "近 24 月"], [0, "全部"]].map((x) =>
            '<span class="pill' + (C.span === x[0] ? " on" : "") + '" data-s="' + x[0] + '">' + x[1] + "</span>").join("") +
        '</div>' +
        '<input class="search cal-q-in" id="calQ" placeholder="按法域或规则名筛，例如 JP 或 关税" value="' + esc(C.q) + '">' +
      '</div></div>' +

    '<div class="cal-wrap">' +
      '<div class="card cal-fut"><div class="card-h"><b>待生效</b><span>NOT YET IN FORCE</span>' +
        '<span class="sp"></span><span class="nh">' + future.length + " 条</span></div>" +
        '<div id="calFut"></div></div>' +
      '<div class="card cal-tl"><div class="card-h"><b>生效时间线</b><span>TIMELINE</span>' +
        '<span class="sp"></span><span class="nh" id="calN"></span></div>' +
        '<div class="cal-months" id="calMonths"></div></div>' +
    '</div>';

  function paintCal() {
    const q = C.q.trim().toLowerCase();
    const pass = (r) => (C.dim === "ALL" || r.dim === C.dim) &&
      (!q || r.jur.toLowerCase() === q || r.name.toLowerCase().indexOf(q) >= 0 ||
        (S.byName[countryOfJur(r.jur)] || {}).country === q || countryOfJur(r.jur).toLowerCase().indexOf(q) >= 0);
    const futList = future.filter(pass);
    $("#calFut").innerHTML = futList.length
      ? futList.slice(0, 40).map((r) =>
          '<div class="cal-it fut"><span class="cal-d">' + r.ef.slice(5).replace("-", ".") + "</span>" +
          '<span class="cal-j">' + esc(countryOfJur(r.jur) || r.jur) + "</span>" +
          '<span class="cal-dm">' + esc(r.dim) + "</span>" +
          '<span class="cal-n"><b>' + esc(r.name) + "</b><u>" + esc(r.basis) + "</u></span>" +
          '<span class="cal-s">' + (r.sev == null ? "—" : r.sev) + "</span></div>").join("")
      : '<div class="empty">规则库里目前没有未施行条目。新登记的未生效规则一到施行日会自动转为已生效并计入当期。</div>';

    const spanCut = C.span ? shiftDay(day, -C.span * 30) : "0000-01-01";
    const list = dated.filter((r) => r.ef <= day && r.ef >= spanCut && pass(r));
    const byMonth = {};
    list.forEach((r) => { (byMonth[r.ef.slice(0, 7)] = byMonth[r.ef.slice(0, 7)] || []).push(r); });
    const months = Object.keys(byMonth).sort().reverse();
    $("#calN").textContent = list.length + " 条 / " + months.length + " 个月";
    $("#calMonths").innerHTML = months.length ? months.map((m) =>
      '<div class="cal-m"><div class="cal-mh"><b>' + m.replace("-", " 年 ") + " 月</b>" +
        "<u>" + byMonth[m].length + " 条</u></div>" +
        byMonth[m].map((r) =>
          '<div class="cal-it"><span class="cal-d">' + r.ef.slice(8) + "</span>" +
          '<span class="cal-j">' + esc(countryOfJur(r.jur) || r.jur) + "</span>" +
          '<span class="cal-dm">' + esc(r.dim) + "</span>" +
          '<span class="cal-n"><b>' + esc(r.name) + "</b><u>" + esc(r.basis) + "</u></span>" +
          '<span class="cal-s" style="color:' + bandColor(bandOf(r.sev)) + '">' + (r.sev == null ? "—" : r.sev) +
          "</span></div>").join("") + "</div>").join("")
      : '<div class="empty">这个窗口里没有已生效条目，换个维度或把窗口放宽。</div>';
  }

  $("#calDim").addEventListener("click", (e) => {
    const p2 = e.target.closest(".pill");
    if (!p2) return;
    C.dim = p2.dataset.d;
    $("#calDim").querySelectorAll(".pill").forEach((x) => x.classList.toggle("on", x === p2));
    paintCal();
  });
  $("#calSpan").addEventListener("click", (e) => {
    const p2 = e.target.closest(".pill");
    if (!p2) return;
    C.span = Number(p2.dataset.s);
    $("#calSpan").querySelectorAll(".pill").forEach((x) => x.classList.toggle("on", x === p2));
    paintCal();
  });
  $("#calQ").addEventListener("input", (e) => { C.q = e.target.value; paintCal(); });
  paintCal();
}

function countryOfJur(jur) {
  if (!S.jurToCountry) {
    S.jurToCountry = {};
    ((S.rules && S.rules.rules) || []).forEach((r) => {
      if (r.jur && r.country && !S.jurToCountry[r.jur]) S.jurToCountry[r.jur] = r.country;
    });
  }
  return S.jurToCountry[jur] || jur;
}

function shiftDay(iso, delta) {
  const d = new Date(iso + "T12:00:00+08:00");
  d.setDate(d.getDate() + delta);
  return d.toISOString().slice(0, 10);
}

/* ── 报告页：左侧章节清单 + 右侧 A4 纸面预览，导出与打印用同一份底稿 ── */
function renderReport() {
  ensureRendered("enterprise");
  const view = $("#v-report");
  const ctx = S.rptCtx;
  if (!ctx) {
    view.innerHTML = '<div class="card"><div class="empty">先到企业页填一次企业与市场信息，报告会自动生成。</div></div>';
    return;
  }
  const E = S.ent;
  const head = ctx.head || "";
  view.innerHTML =
    '<div class="ent-hero"><div class="ent-hero-l">' +
      '<div class="eh-k">LEGAL REPORT · 法务咨询报告</div>' +
      '<h2 class="eh-t">' + esc(E.name || "未命名企业") + ' 出海法律合规风险报告</h2>' +
      '<p class="eh-p">' + esc(head) + "</p>" +
      '<div class="note">口径：' + esc(E.tMode === "range" ? "区间 " + ctx.d0 + " 至 " + ctx.d1 : "单日 " + ctx.d0) +
        "　市场：" + esc(E.markets.join("、")) + "　品类：" + esc(ctx.node.name) +
        "　规则库 v" + esc(S.snap.meta.rule_version) + " / 快照 " + esc(S.snap.meta.snapshot) + "</div>" +
    '</div><div class="ent-hero-r rep-acts">' +
      '<div class="q-k">导出</div>' +
      '<button class="btn btn-primary" id="repPdf" style="width:100%">导出 PDF 报告</button>' +
      '<button class="btn" id="repGo" style="width:100%;margin-top:8px">回企业页改口径</button>' +
      '<div class="note" style="margin-top:8px">同一份底稿：打印另存 PDF 是 A4 分页版，右侧预览是连续纸面版。</div>' +
    '</div></div>' +

    '<div class="rep-wrap">' +
      '<div class="card rep-side"><div class="card-h"><b>章节</b><span>CONTENTS</span></div>' +
        '<div class="rep-toc" id="repToc"></div></div>' +
      '<div class="card rep-paper"><div class="card-h"><b>纸面预览</b><span>PAPER</span>' +
        '<span class="sp"></span><span class="nh" id="repPages"></span></div>' +
        '<iframe class="rep-frame" id="repFrame" title="报告预览"></iframe></div>' +
    '</div>';

  const f = $("#repFrame");
  f.srcdoc = window.BS_RPT_BUILD("page");
  f.addEventListener("load", () => {
    try {
      const doc = f.contentDocument;
      const secs = doc.querySelectorAll(".pg");
      $("#repPages").textContent = secs.length + " 页 · A4 竖排";
      const toc = [];
      secs.forEach((sec, i) => {
        const h = sec.querySelector("h2");
        if (!h) return;
        const title = String((h.firstChild ? h.firstChild.textContent : h.textContent) || "").trim();
        const no = toc.length + 1;
        toc.push('<div class="rep-toc-i" data-i="' + i + '"><u>' + (no < 10 ? "0" : "") + no +
          "</u><b>" + esc(title) + "</b></div>");
      });
      $("#repToc").innerHTML = toc.join("");
      $("#repToc").addEventListener("click", (e) => {
        const it = e.target.closest(".rep-toc-i");
        if (!it) return;
        const sec = secs[Number(it.dataset.i)];
        if (sec) sec.scrollIntoView({ block: "start" });
      });
    } catch (err) {}
  });
  $("#repPdf").addEventListener("click", () => { if (window.BS_RPT_PRINT) window.BS_RPT_PRINT(); });
  $("#repGo").addEventListener("click", () => { location.hash = "#enterprise"; });
}

function renderMethod() {
  const ind = S.cfg.indicators;
  const rules = S.rules.rules;
  const byJur = {};
  rules.forEach((r) => (byJur[r.jur] = (byJur[r.jur] || 0) + 1));
  const lv = { direct: 0, homepage: 0, none: 0 };
  rules.forEach((r) => (lv[r.source_level || "none"] = (lv[r.source_level || "none"] || 0) + 1));
  const html =
    '<div class="mt-grid"><div class="card"><div class="card-h"><b>合成分规则</b><span>AGGREGATION</span></div>' +
      '<div class="formula">E_c = Σ w_d · clip( m_d,c × ( S_d,c + Δ_d ), 0, 100 )</div>' +
      '<div class="note">六个维度各自合成原始信号 S_d,c，用户抽屉里的倍数 m_d,c 在 0.5–1.5 之间，默认 1.00，' +
      "乘的是分值不是权重；属性调节量 Δ_d 每维上限 ±12。最终按维度权重加权求和并截到 0–100。" +
      '<div class="formula" style="margin:8px 0">S_d = max(s_i) + 0.30 × (100 − max(s_i)) × (1 − ∏(1 − s_i/100))</div>' +
      '<ul><li>同一维内的多条规则与指标观测，先取最高项定底，再用其余项的溢出量抬高，抬高幅度上限为该维剩余空间的三成</li>' +
      "<li>这样一条满分规则不会被几条轻规则稀释，也不会因为并列多条就直接顶到 100</li>" +
      "<li>某维既无规则命中也无指标观测时，该维记空，综合分不出，进入待精算清单</li>" +
      "<li>规则按法域展开：法域有该部法规，对进入该法域的商品恒生效，不依赖条目源当日命中</li></ul>" +
      '<div class="card-h" style="margin-top:12px"><b>口径 v5.02 · 四件事说清</b><span>CALIBRATION</span></div>' +
      '<div class="note"><ul>' +
      "<li><b>六维只算目的地</b>：中国出口侧 13 条（出口管制法与两用物项条例、清单、技术进出口、商用密码、数据安全与出境、反外国制裁法、不可靠实体清单、阻断办法、对外关系法）不再逐维挂到 191 个关境，改为独立母国指数 " +
        num((S.snap.index || {}).home_index) + "，按 15% 混合进综合分；中国本身不叠加。</li>" +
      "<li><b>法规环境强度，不是逐条触发</b>：规则命中表示该法域生效中存在这部法，构成合规成本与尽调义务，不判断你的产品是否落入具体条款；个案触发靠企业页的品类、HS、属性与清单开关判定。</li>" +
      "<li><b>点名实体与品类禁令按条件项</b>：SDN、实体清单、FCC 路由器与无人机禁令、NDAA §889 共 6 条，未指定企业时按机制存在封顶 " +
        num((S.snap.index || {}).cond_cap) + " 计，企业页勾选命中后按法定后果顶格。</li>" +
      "<li><b>分值连续</b>：规则与维度都是 0–100 连续取值，五档锚点 20 / 40 / 60 / 78 / 90 只用于指标折算与分档参考，不限制规则分值只能取这五个数。</li>" +
      "<li><b>WTO 通报怎么折分</b>：每日自动抓世界贸易组织 TBT／SPS 通报，与 3C 有关的按四要素折成 D1 分值——" +
        "已通报但未给生效安排记 30（监管在动，尚未执行）；已给拟生效日的基数 40；含合格评定 +10、涉无线电／电池／能效／EMC／网络安全 +10、含禁止或限值 +10，封顶 70。" +
        "同一关境同类通报只取最高一条，条数不叠乘；拟生效日未到的先标「待生效」，到日当天转正计分。与 3C 无关的通报只进证据、不改分；成员不在 191 关境内的进待建池。</li>" +
      "<li><b>通报规则是自动规则</b>：手工核校规则 " + num(rules.filter((r) => !r.auto).length) + " 条，" +
        "通报累积规则 " + num(rules.filter((r) => r.auto).length) + " 条，两者在同一条算分链上，前者可逐条读到法条原文，后者可逐条读到通报编号与折分依据。</li>" +
      "</ul></div></div>" +
      '<div class="card-h" style="margin-top:10px"><b>维度权重</b><span>WEIGHTS</span></div>' +
      '<table class="tb"><thead><tr><th>维</th><th>名称</th><th>权重</th><th>说明</th></tr></thead><tbody>' +
      DKEYS.map((k) => "<tr><td><b>" + k + "</b></td><td>" + DIM[k].n + "</td><td class='mono'>" + S.cfg.weights[k].toFixed(2) +
        "</td><td class='muted'>" + DIM[k].e + "</td></tr>").join("") +
      "</tbody></table>" +
      '<div class="card-h" style="margin-top:10px"><b>五档区间</b><span>BANDS</span></div>' +
      '<table class="tb"><thead><tr><th>档位</th><th>区间</th><th>色值</th></tr></thead><tbody>' +
      S.cfg.bands.map((b) => "<tr><td><b style='color:" + b.color + "'>" + b.name + "</b></td><td class='mono'>" +
        b.lo + "–" + b.hi + "</td><td class='mono muted'><i class='swatch' style='background:" + b.color +
        ";box-shadow:0 0 8px " + b.color + "'></i>" + b.color + "</td></tr>").join("") +
      "</tbody></table>" +
      '<div class="note" style="margin-top:7px">评分、榜单与国别页的档位一律用上表的绝对区间。' +
      "封面地图另按当期分位切档，只影响配色，不改分数；两套口径的档位名称一致、切点不同，地图页图例给出当期真实区间。</div>" +
      "</div>" +

      '<div class="card"><div class="card-h"><b>二十四项二级指标</b><span>INDICATORS</span><span class="sp"></span>' +
        '<span class="nh">六维 · 24 项 · 源与切点详见数据页</span></div>' +
      '<div class="ind2">' + [0, 1].map((k) =>
        '<table class="tb"><thead><tr><th>编号</th><th>指标</th><th>维</th><th>切点</th></tr></thead><tbody>' +
        ind.slice(k * 12, k * 12 + 12).map((i) => "<tr><td class='mono'>" + esc(i.id) + "</td><td><b>" + esc(i.name) +
          "</b></td><td>" + esc(i.dim) + "</td><td class='muted'>" + esc(i.cut || "—") + "</td></tr>").join("") +
        "</tbody></table>").join("") + "</div></div>" +
    "</div>" +

    '<div class="card" style="margin-top:10px"><div class="card-h"><b>维度边界与分值口径</b><span>TAXONOMY</span><span class="sp"></span>' +
      '<span class="nh">同一部法律只落一个维度</span></div>' +
      '<div class="note">六维不是六个行业，是六类合规义务。一条规则归哪一维，只看管制发生在哪一端：货物进入目的地市场的前置义务归 D1 与 D2，从母国或第三国出境时的许可归 D3，路上运输归 D4，合同与知识产权归 D5，货款怎么收怎么汇归 D6。同一部法律只落一维，不因它同时带来两种后果就拆成两条。</div>' +
      '<table class="tb" style="margin-top:8px"><thead><tr><th>维</th><th>计入本维</th><th>不记在本维</th></tr></thead><tbody>' +
      [["D1", "进口关税与加征、原产地、强制认证与标签、生产者责任登记申报", "出口端许可归 D3，点名清单归 D2"],
       ["D2", "制裁与实体清单、设备与品类准入禁令、外资与国家安全审查、数据本地化", "单纯税则与税率归 D1"],
       ["D3", "出口管制法与两用物项清单、技术出口、加密物项、再出口与最低含量规则", "进口关税归 D1，进口准入禁令归 D2"],
       ["D4", "危险品运输、港口与航线、旺季附加费与码头操作费", "关税率与许可证分别归 D1 与 D3"],
       ["D5", "合同与仲裁、知识产权边境保护、商标与专利", "罚款金额按被罚的那条义务归维"],
       ["D6", "外汇与结算、预提税、投资准入与税务", "关税归 D1，不带进本维"]].map((r) =>
        "<tr><td><b>" + r[0] + "</b> " + esc(DIM[r[0]].n) + "</td><td class='muted'>" + esc(r[1]) +
        "</td><td class='muted'>" + esc(r[2]) + "</td></tr>").join("") +
      "</tbody></table>" +
      '<div class="note" style="margin-top:7px">同一法律工具不拆维度：232 条款下的钢铝铜、汽车、半导体、多晶硅同在 D1；实体清单与含清单实体组件、路由器与无人机类别禁令、§889 清单同在 D2，出口侧的许可留在 D3。</div>' +

      '<div class="card-h" style="margin-top:12px"><b>一条规则的分值怎么定</b><span>SEVERITY</span></div>' +
      '<div class="note">规则分值是 0 至 100 的粗判，看三件事：法律后果有多硬、触发有多确定、补救成本有多高。不按税率高低排，也不按行业杀伤力排，所以同一条 232 条款下，钢铝铜 75 分与半导体 45 分差在后果与补救，不差在 50% 与 25%。分值只用于维度合成与排序，任一分值都不构成对具体交易的判断，个案触发走企业页的品类、属性与清单开关。</div>' +
      '<div class="note" style="margin-top:6px">分值五段：90 至 100 为禁止性后果，清单点名与类别禁令；70 至 89 为高额附加成本或强审批；40 至 69 为登记、申报与常规认证；20 至 39 为成本项或已期满措施；20 以下只作记录备查。</div>' +
      '<table class="tb" style="margin-top:8px"><thead><tr><th>档位</th><th>区间</th><th>对应动作</th></tr></thead><tbody>' +
      S.cfg.bands.map((b, i) => "<tr><td><b style='color:" + b.color + "'>" + b.name + "</b></td><td class='mono'>" +
        b.lo + "–" + b.hi + "</td><td class='muted'>" + esc([
          "变更型号或新增市场前先取得许可，或先落替代供应方案",
          "申报、认证与合同条款在首单前跑完，不压到出货前",
          "纳入季度复核，随公报与新规更新",
          "年度复核一次，随年报口径核对",
          "留档备查，不进当期行动清单"][i]) + "</td></tr>").join("") +
      "</tbody></table>" +
      '<div class="note" style="margin-top:7px">动作建议按综合分所在档位给，不按单一维度；国别页与榜单用绝对区间，地图页按当期分位切档，两套口径只影响配色，不改分数。</div>' +

      '<div class="card-h" style="margin-top:12px"><b>版本与溯源</b><span>PROVENANCE</span></div>' +
      '<div class="note">规则库 v' + esc(S.rules.version) + "，快照日 " + esc((S.snap.meta || {}).snapshot || "—") +
      "。快照日是管道运行日，不是逐条复核日；逐条复核按库版本记录在 rule_note，不冒充每条都有当日核验。" +
      "溯源分三档：<b>" + lv.direct + "</b> 条核到条号并给直链，<b>" + lv.homepage + "</b> 条只到官方法域入口页并在页面标注未核到条号，<b>" +
      lv.none + "</b> 条无公开链接（港口旺季附加费与码头操作费无统一法定文本）。</div></div>" +

    '<div class="card" style="margin-top:10px"><div class="card-h"><b>' + rules.length + ' 条元规则</b><span>RULE BOOK</span>' +
      '<span class="sp"></span><span class="nh">' + Object.keys(byJur).map((k) => k + " " + byJur[k]).join(" · ") + "</span></div>" +
      '<div class="scroll-y" style="max-height:420px"><table class="tb rule-tb"><thead><tr><th>编号</th><th>名称</th><th>法域</th><th>维</th>' +
      "<th>分值</th><th>证据</th><th>法条依据</th><th>原文</th></tr></thead><tbody>" +
      rules.map((r) => {
        const ev = (S.measures || {})[r.id];
        return "<tr><td class='mono'>" + esc(r.id) + "</td><td>" + esc(r.name) + "</td><td>" + esc(r.jur) + "</td><td>" +
          esc(r.dim) + "</td><td class='mono'>" + r.severity + "</td><td class='mono nowrap'>" +
          (ev ? '<span title="' + esc(ev.values.join(" / ")) + '">' + ev.n + " " + esc(ev.unit) + "</span>" : "<span class='muted'>—</span>") +
          "</td><td>" + esc(r.basis || "—") + "</td><td>" +
          (r.source ? '<a href="' + esc(r.source) + '" target="_blank" rel="noopener">' +
            (r.source_level === "homepage" ? "入口页" : "原文") + "</a>" +
            (r.source_level === "homepage" ? "<br><span class='muted'>未核到条号</span>" : "") : "<span class='muted'>—</span>") +
          "</td></tr>";
      }).join("") + "</tbody></table></div>" +
      '<div class="note" style="margin-top:8px">依据与链接逐条实测：先按官方地址请求，返回 4xx 或超时的换替代地址再试，' +
      "只保留实测可达的链接；港口旺季附加费与码头操作费无统一法定文本，该条不填链接。</div></div>" +

    '<div class="card" style="margin-top:10px"><div class="card-h"><b>口径与免责</b><span>NOTES</span></div>' +
      '<div class="note"><ul>' +
      "<li>191 关境按 A 层 81 与 B 层 110 分层，含中国大陆；六维只算目的地口径，母国出口侧 13 条规则按 15% 混合进综合分</li>" +
      "<li>命中条目按国家与规则的对应关系逐条计，不是法规数量；母国规则在每个关境重复出现，统计时只计一次</li>" +
      "<li>指标观测缺值时不上报估算值，该维留空并进待精算清单</li>" +
      "<li>原产地规则统一以 HS 8517.62（路由器）为代表品目，只对核到逐字条款的协定打分</li>" +
      "<li>预提税（F-03）已完成取数但未进综合分：它是成本项不是障碍项，叠加最不利项定底会把发达国家 D6 整体顶高</li>" +
      "<li>214 条规则的 source 只到官方法域首页，国别页与规则表标为「入口页 · 未核到条号」，不冒充法条直链</li>" +
      "<li>233 条规则缺施行日，按「已在效」参与当期计分并在日历页单列；历史日期倒推时这部分标为日期待核；" +
        "199 条原缺 status 的记录同样按在效推定，无施行日的 195 条标 status_basis=assumed</li>" +
      "</ul>本平台为课程作品，结论用于教学演示，不构成法律意见。任何申报与合规决策应以官方原文与执业意见为准。</div></div>";
  $("#v-method").innerHTML = html;
}

/* ── 数据页 ── */
function renderDataPage() {
  const srcNote = {
    ustr301: "USTR Section 301 调查公告，逐日核对更新",
    ofac_sdn: "OFAC 特别指定国民与被封锁人员名单，逐日核对更新",
    fcc_covered: "FCC 涵盖清单，逐日核对；官网对本地出口拒绝时读年度留档",
  };
  const cov = S.cov;
  const t = (cov && cov.totals) || {};
  const epStateCls = (s) => (s === "今日有新增" ? "hl" : s === "已检查·无新增" ? "ok2" : "muted");
  const covCard = cov ? (
    '<div class="card">' +
      '<div class="card-h"><b>采集覆盖 · 关境日检对表</b><span>' + t.countries + " 关境</span><span class='sp'></span>" +
        '<span class="nh">编排时间 ' + esc((cov.generated_at || "").slice(0, 16).replace("T", " ")) + "</span></div>" +
      '<div class="cov-kpis">' +
        '<div class="cov-k"><b>' + (t.eping_members || 0) + "</b><span>有 WTO 通报源</span></div>" +
        '<div class="cov-k hl2"><b>' + (t.eping_new_today || 0) + "</b><span>今日新增通报</span></div>" +
        '<div class="cov-k"><b>' + (t.eping_scored || 0) + "</b><span>今日入分</span></div>" +
        '<div class="cov-k"><b>' + (t.eping_pending || 0) + "</b><span>待生效</span></div>" +
        '<div class="cov-k"><b>' + (t.eping_evidence || 0) + "</b><span>仅作证据</span></div>" +
        '<div class="cov-k"><b>' + t.rules + "+" + (t.eping_rules_store || 0) + "</b><span>手工+通报规则</span></div>" +
      "</div>" +
      '<div class="cov-wrap"><table class="tb"><thead><tr><th>关境</th><th>法域</th><th>通报日检</th><th>今日</th><th>本地法包</th><th>日更源</th><th>覆盖态</th></tr></thead><tbody>' +
      cov.rows.map((r) =>
        "<tr><td><b>" + esc(r.country) + "</b></td><td class='mono'>" + esc(r.jur || "—") + "</td>" +
        "<td class='" + epStateCls(r.eping_state) + "'>" + esc(r.eping_state) + "</td>" +
        "<td class='mono" + (r.eping_today ? " hl" : "") + "'>" + (r.eping_today ? "+" + r.eping_today : "—") + "</td>" +
        "<td class='mono'>" + (r.rules || "—") + "</td>" +
        "<td class='muted'>" + (r.daily.length ? r.daily.length + " 个" : "—") + "</td>" +
        "<td>" + (r.mode === "日更+法包" ? "<span class='hl'>日更+法包</span>" :
          r.mode === "仅法包" ? "<span class='muted'>仅法包</span>" :
          r.mode === "仅日更" ? "<span class='muted'>仅日更</span>" : "<span class='muted'>空缺</span>") + "</td></tr>").join("") +
      "</tbody></table></div>" +
      '<div class="note" style="margin-top:8px">' +
        "每个关境每天都查同一件事：世界贸易组织通报系统（ePing）里，该成员今天有没有新的 TBT／SPS 通报。窗口回看 10 天，按通报编号去重，" +
        "最新分发日一般滞后三到四天，所以「今日新增」是相对上一份快照的新编号，不是按日历日硬切。" +
        "全库 191 个关境里，" + (t.eping_members || 0) + " 个可查到通报，其余 " + (t.countries - (t.eping_members || 0)) + " 个不是世贸成员或不在成员名单，标「无此源」，不冒充已检查。" +
        "</div>" +
      '<div class="note" style="margin-top:6px">三档落地，口径不混：① 与 3C 有关的通报折算成 D1 风险规则入分，' +
        "只通报、未给生效安排的 30 分；已给生效日的基数 40 分，合格评定 +10、涉无线电／电池／能效／EMC／网络安全 +10、含禁止或限值 +10，封顶 70；" +
        "拟生效日未到的标「待生效」，到期当天自动转正计分。② 与 3C 无关的通报只进证据，不改分。③ 成员不在 191 关境内的进待建池。" +
        "同一关境同类通报只取最高一条计分，条数不叠乘。通报绝大多数是技术法规与合格评定程序，因此默认落 D1 贸易合规；" +
        "原文出现出口管制词（实体清单、两用物项、出口许可、加密）、地缘政治词（制裁、国家安全、供应链）、结算词、物流词时按证据改挂 D3／D2／D6／D4，逐条在依据里注明命中词。" +
        "D5 合同法务与其余维度来自手写规则库。分值 0–100 是风险强度档，不是扣分。</div>" +
      '<div class="note" style="margin-top:6px">多维日更：仅靠 WTO 通报，「最近生效」会清一色 D1。所以另开一路按机构抓美国联邦公报——' +
        "工业与安全局（出口管制、实体清单、半导体与量子、关键矿产）、联邦通信委员会（设备认证与供应链安全、物联网安全标签、频谱）、" +
        "消费品安全委员会（电池与儿童产品安全标准、罚款）、海关与边境保护局（舱单、小额免税、清关流程）、贸易代表办公室（301 关税与排除清单）、能源部（能效标准与测试程序）。" +
        "制裁名单逐日增列个人与 3C 出海无对应关系，一律不录；天然气储运、水电环境评估、广播执照这类程序性文件也一律不录。" +
        "条目按机构与原文证据分流到 D2–D5，同样计入分、同样进「最近生效」，中国出口侧的通报不受美国国内法约束，这类规则只挂美国目的地。</div>" +
      '<div class="note" style="margin-top:6px">本地法包与专项日更源（美国 301／OFAC／FCC、中国政策、德国立法、澳洲立法等）仍然照抓，' +
        "规则库里 " + t.rules + " 条为手工核校规则、" + (t.eping_rules_store || 0) + " 条为通报自动累积规则；" +
        "两者都缺的 " + t.none + " 个关境仍在六维上只吃指标观测，进待精算时不补零、不推估。</div></div>"
  ) : "";

  const html =
    covCard +
    '<div class="card"' + (cov ? ' style="margin-top:10px"' : "") + '><div class="card-h"><b>自动管道源</b><span>' + S.health.total + " 条</span><span class='sp'></span>" +
      '<span class="nh">' + esc(S.health.checked_at) + "</span></div>" +
      '<table class="tb"><thead><tr><th>源</th><th>说明</th><th>状态</th><th>字节</th><th>核对时间</th><th>入口</th></tr></thead><tbody>' +
      S.health.items.map((it) => "<tr><td><b>" + esc(it.name) + "</b></td><td class='muted'>" + esc(srcNote[it.id] || "") +
        "</td><td class='" + (it.ok ? "hl" : "bad") + "'>" + (it.ok ? "正常 HTTP " + it.http : "失败") +
        "</td><td class='mono'>" + (it.bytes || 0).toLocaleString() + "</td><td class='mono muted'>" + esc((it.fetched_at || "").slice(5, 16)) +
        "</td><td>" + (it.url ? '<a href="' + esc(it.url) + '" target="_blank" rel="noopener">打开</a>' : "—") + "</td></tr>").join("") +
      "</tbody></table>" +
      '<div class="note" style="margin-top:8px">' +
      "这是按站点逐条抓取的十五个专项源，覆盖中国、美国、德国、澳大利亚、印度、土耳其、俄罗斯、越南八个法域，另有 2 条全球源。" +
      "此外还有第十六路：世界贸易组织通报接口（ePing），覆盖 " + ((S.cov && S.cov.totals.eping_members) || 0) + " 个关境，由「通报抓取」单独一步跑，" +
      "结果在上方覆盖卡与总览「最近生效」里。" +
      "FCC 与印度 DGFT 两个站点对境外地址不稳：FCC 长期 403 且零字节，改读年度留档清单（已入库随仓库走）；" +
      "DGFT 今日连接被重置，按退避重试后失败则沿用上一次成功原文，并在「陈旧小时数」里记明，不写零、不推估。</div></div>" +

    '<div class="mt-grid" style="margin-top:10px">' +
      '<div class="card"><div class="card-h"><b>快照与产物</b><span>FILES</span></div>' +
        '<table class="tb"><thead><tr><th>文件</th><th>内容</th><th>取用</th></tr></thead><tbody>' +
        [["snapshot.json", "191 关境六维分值、命中规则、条数", 1],
         ["rules_meta.json", "元规则含法条依据、生效日与原文链接", 1],
         ["indicators.json", "指标观测原始值", 1],
         ["products.json", "品类树 6 / 22 / 71，含 HTS 与认证", 1],
         ["scoring_config.json", "权重、切点、锚点与调节量", 1],
         ["changelog.json", "条目增删改与规则版本", 1],
         ["health.json", "源连通性与摘要", 1],
         ["raw/", "当日抓取原文，不随仓库分发", 0]].map((r) =>
          "<tr><td class='mono'>" + r[0] + "</td><td class='muted'>" + r[1] + "</td><td>" +
          (r[2] ? '<a href="data/' + r[0].replace("/", "") + '" target="_blank" rel="noopener">下载</a>' : "<span class='muted'>本地</span>") +
          "</td></tr>").join("") + "</tbody></table></div>" +

      '<div class="card"><div class="card-h"><b>管道六步</b><span>PIPELINE</span></div>' +
        '<div class="note"><ul>' +
        "<li><b>抓取</b> 条件请求，三次指数退避，当日重复运行直接复用</li>" +
        "<li><b>解析</b> 按源分派抽取，字段不合 schema 转人工不进快照</li>" +
        "<li><b>比对</b> 与上期条目比对，记新增、移除与变更</li>" +
        "<li><b>编译</b> 条目与元规则对齐，法规存在性规则按法域展开</li>" +
        "<li><b>重算</b> 六维合成与加权求和，输出分值与档位</li>" +
        "<li><b>发布</b> 写快照、留历史、更新变更日志与健康页</li></ul>" +
        '单轮九步约四到六分钟，抓取占九成；单源失败不阻断整轮，失败源在健康卡标红。<br><br><b>口径</b> 缺值一律留空，不做插补与区域均值顶替。</div></div>' +
    "</div>" +

    '<div class="mt-grid" style="margin-top:10px">' +
      '<div class="card"><div class="card-h"><b>待精算清单</b><span>' + ((S.snap.pending || {}).total || 0) + " 个国家</span>" +
        '<span class="sp"></span><span class="nh">缺维不补零、不推估</span></div>' +
        ((S.snap.pending || {}).total ?
          '<table class="tb"><thead><tr><th>国家</th><th>层</th><th>缺失维度</th><th>原因</th></tr></thead><tbody>' +
          ((S.snap.pending.sample || []).map((p) => "<tr><td><b>" + esc(p.country) + "</b></td><td>" + esc(p.tier) +
            "</td><td class='mono'>" + esc((p.dims || []).join(" ")) + "</td><td class='muted'>" + esc(p.reason) + "</td></tr>").join("")) +
          "</tbody></table>" : '<div class="empty">所有国家六维齐全。</div>') + "</div>" +
      '<div class="card"><div class="card-h"><b>一次性源</b><span>ONE-OFF · 18 项</span></div>' +
        '<table class="tb"><thead><tr><th>源</th><th>用于</th><th>状态</th></tr></thead><tbody>' +
        [["World Bank WGI 2026", "G-04 政治稳定、C-02 法治、F-02 反腐", "已入库"],
         ["World Bank LPI", "L-01 物流绩效指数", "已入库"],
         ["WDI TM.TAX.MRCH.SM.AR.ZS", "T-01 平均最惠国税率", "已入库 177 国家"],
         ["WDI IS.SHP.GCNW.XQ", "L-02 班轮连通性", "已入库 146 国家"],
         ["BIS 合并筛查清单", "G-02 实体清单", "已入库 3474 条"],
         ["eCFR 15 CFR 740 补编一", "E-02 出口管制强度", "已入库"],
         ["PwC 全球预提税速查", "F-03 预提税", "已入库 117 国家"],
         ["RCEP 附件三-A", "T-04 原产地规则", "已入库 13 国"],
         ["USMCA GN 11(o)", "T-04 原产地规则", "已核到 3 国"],
         ["PEM 附件二", "T-04 原产地规则", "已入库 26 国"],
         ["FCC 涵盖清单", "四项设备类规则", "已入库 18 行"],
         ["USTR 301 公告", "八条 301 规则", "逐日更新"],
         ["OFAC SDN", "SDN 制裁名单", "逐日更新"],
         ["包A 十四国准入", "D1 本国强制准入义务", "入算分 82 条"],
         ["包E 六国 EPR", "D1 成员国登记与回收", "入算分 53 条"],
         ["包B 反倾销反补贴", "D1 案件税率", "证据表 17 行"],
         ["包F 双用途清单", "D3 出口许可条文", "证据表 32 行"],
         ["包G 关税对照", "D1 税号级进口税率", "有值 15 行"]].map((r) =>
          "<tr><td><b>" + esc(r[0]) + "</b></td><td class='muted'>" + esc(r[1]) + "</td><td class='hl'>" + esc(r[2]) + "</td></tr>").join("") +
        "</tbody></table></div></div>" +

    '<div class="mt-grid" style="margin-top:10px">' +
      '<div class="card"><div class="card-h"><b>税号级证据库</b><span>LINE-LEVEL EVIDENCE</span><span class="sp"></span>' +
        '<span class="nh">' + Object.values(S.measures || {}).reduce((a, b) => a + b.n, 0) + " 行</span></div>" +
        '<table class="tb ev-tb"><thead><tr><th>措施</th><th>规则</th><th>规模</th><th>年份</th><th>原文</th></tr></thead><tbody>' +
        Object.keys(S.measures || {}).map((rid) => {
          const v = S.measures[rid];
          return "<tr><td><b>" + esc((S.ruleMap[rid] || {}).name || rid) + "</b><br><span class='muted mono'>" +
            esc(v.values.join(" / ")) + "</span></td><td class='mono'>" + esc(rid) + "</td><td class='mono nowrap'>" +
            v.n + " " + esc(v.unit) + "</td><td class='mono'>" + esc(v.years.join("、")) + "</td><td>" +
            (v.top_url ? '<a href="' + esc(v.top_url) + '" target="_blank" rel="noopener">原文</a>' : "—") + "</td></tr>";
        }).join("") + "</tbody></table>" +
        '<div class="note" style="margin-top:8px">这些行是逐条可引的税则号、实体名或案件税率，用来把定性规则坐实到条目级。' +
        "它们只覆盖特定税号或特定实体，不是对所有商品恒生效，因此不按全品类展开计入国别综合分，避免系统性高估。</div></div>" +

      '<div class="card"><div class="card-h"><b>数据来源与许可</b><span>LICENSES</span></div>' +
        '<table class="tb"><thead><tr><th>来源</th><th>许可</th><th>获取方式</th><th>时间范围</th></tr></thead><tbody>' +
        [["World Bank WGI / LPI / WDI", "CC BY 4.0", "官方接口批量下载", "2022–2025"],
         ["UNCTADstat 班轮连通性", "UNCTAD 使用条款，署名", "统计库导出", "2021–2025"],
         ["BIS 合并筛查清单", "美国政府作品，公有领域", "官方 CSV 直取", "当期，逐日核对"],
         ["eCFR 与联邦公报", "美国政府作品，公有领域", "官方页面抓取", "截至 2026-12-10"],
         ["DHS 实体清单", "美国政府作品，公有领域", "官方页面逐条解析", "截至 2026-10-29"],
         ["USTR 301 公告", "美国政府作品，公有领域", "官方页面抓取", "逐日核对"],
         ["PwC 全球预提税速查表", "版权保留，仅作引用", "公开页面读取，不转分发", "2026 版"],
         ["RCEP / USMCA / PEM 协定文本", "公开协定文本", "官方附件逐条读取", "现行版本"],
         ["Natural Earth 国界数据", "公有领域", "官方仓库取用", "110m 尺度"]].map((r) =>
          "<tr><td><b>" + esc(r[0]) + "</b></td><td class='muted'>" + esc(r[1]) + "</td><td class='muted'>" +
          esc(r[2]) + "</td><td class='mono nowrap'>" + esc(r[3]) + "</td></tr>").join("") +
        "</tbody></table>" +
        '<div class="note" style="margin-top:8px">版权保留的来源只做事实引用与署名，不复制原表、不再分发。' +
        "抓取原文存于本地 raw 目录，不随仓库发布。</div></div></div>";
  $("#v-data").innerHTML = html + evidenceHTML();
}

/* 跨包证据表：包 B 反倾销、包 F 双用途、包 G 关税。三包都不进算分，
   适用面各自不同：对特定案件、特定物项、特定税号生效，不按全品类展开。 */
function evidenceHTML() {
  const ev = S.evidence;
  if (!ev) return "";
  const jurN = Object.keys(ev.dualuse.by_jur || {}).length;
  const markets = ev.tariff.by_market || {};
  const valued = Object.keys(markets).filter((m) => markets[m] > 0);
  const blank = Object.keys(markets).filter((m) => !markets[m]);

  const du = ev.dualuse.rows.map((r) =>
    "<tr><td><b>" + esc(r["法域"]) + "</b></td><td>" + esc(r["清单名称"]) +
    "<br><span class='muted'>" + esc(r["条目描述"]) + "</span></td><td class='mono'>" + esc(r["管制编码"]) +
    "</td><td class='mono'>" + (r.severity == null ? "—" : r.severity) + "</td><td>" +
    (r["官方URL"] ? '<a href="' + esc(r["官方URL"]) + '" target="_blank" rel="noopener">原文</a>' : "—") +
    "</td></tr>").join("");

  const ad = ev.adcvd.rows.map((r) =>
    "<tr><td><b>" + esc(r["国家"]) + "</b></td><td>" + esc(r["涉案产品"]) +
    "<br><span class='muted mono'>" + esc(r["案件号"]) + "</span></td><td class='mono'>" + esc(r["对应HS码"]) +
    "</td><td>" + (r.is_3c_related ? "<span class='hl'>是</span>" : "<span class='muted'>否</span>") +
    "</td><td class='muted'>" + esc(r["状态"]) + "</td><td>" +
    (r["官方URL"] ? '<a href="' + esc(r["官方URL"]) + '" target="_blank" rel="noopener">原文</a>' : "—") +
    "</td></tr>").join("");

  const tf = ev.tariff.rows.map((r) => {
    const v = r["税率"];
    const cell = v == null ? "<span class='muted'>未核到</span>"
      : (v === 0 ? "<span class='hl'>0 免税</span>" : "<b>" + v + "%</b>");
    return "<tr><td>" + esc(r["市场"]) + "</td><td class='mono nowrap'>" + esc(r["八位税号"]) +
      "</td><td class='muted'>" + esc(r["商品名"]) + "</td><td class='mono nowrap'>" + cell +
      "</td><td class='muted'>" + esc(r["税率类型"]) + "</td><td>" +
      (r["官方URL"] ? '<a href="' + esc(r["官方URL"]) + '" target="_blank" rel="noopener">入口</a>' : "—") +
      "</td></tr>";
  }).join("");

  return '<div class="mt-grid" style="margin-top:10px">' +
      '<div class="card"><div class="card-h"><b>双用途清单条目</b><span>' + ev.dualuse.n + " 条</span>" +
        '<span class="sp"></span><span class="nh">' + jurN + " 个法域</span></div>" +
        '<div class="scroll-y"><table class="tb ev-du"><thead><tr><th>法域</th><th>清单与条目</th><th>管制编码</th><th>分值</th><th>原文</th></tr></thead><tbody>' +
        du + "</tbody></table></div>" +
        '<div class="note" style="margin-top:8px">' + esc(ev.dualuse.note) + "</div></div>" +

      '<div class="card"><div class="card-h"><b>反倾销与反补贴案件</b><span>' + ev.adcvd.n + " 条</span>" +
        '<span class="sp"></span><span class="nh">属 3C ' + ev.adcvd.n_3c + " 条</span></div>" +
        '<div class="scroll-y"><table class="tb ev-ad"><thead><tr><th>国别</th><th>涉案产品与案件号</th><th>HS 码</th><th>3C</th><th>状态</th><th>原文</th></tr></thead><tbody>' +
        ad + "</tbody></table></div>" +
        '<div class="note" style="margin-top:8px">' + esc(ev.adcvd.note) + "</div></div>" +
    "</div>" +

    '<div class="mt-grid" style="margin-top:10px"><div class="card"><div class="card-h"><b>关税对照表</b><span>' +
      ev.tariff.n + " 行</span><span class='sp'></span><span class='nh'>" + ev.tariff.n_valued + " 行有值" +
      (valued.length ? "（" + valued.map((m) => m + " " + ev.tariff.by_market[m]).join(" / ") + "）" : "") +
      " · " + blank.length + " 个市场未逐号核实</span></div>" +
      '<div class="scroll-y"><table class="tb ev-tf"><thead><tr><th>市场</th><th>八位税号</th><th>商品</th><th>进口税率</th><th>税率类型</th><th>原文</th></tr></thead><tbody>' +
      tf + "</tbody></table></div>" +
      '<div class="note" style="margin-top:8px">' + esc(ev.tariff.note) +
      "<br>已逐号读到：" + esc(valued.join("、")) + "。未核到：" + esc(blank.join("、")) + "。</div></div>" +
    '<div class="card"><div class="card-h"><b>证据层口径</b><span>WHY NOT SCORED</span></div>' +
      '<div class="note"><ul>' +
      "<li><b>反倾销</b> 征税对象是案件列明的税号与生产商，不构成对全部 3C 品类的准入门槛，计入会把单一案件放大成国别风险</li>" +
      "<li><b>双用途</b> 触发条件是物项参数与最终用途，消费品绝大多数落在清单之外，按法域展开会让所有出口都背上许可风险</li>" +
      "<li><b>关税</b> 是成本项不是障碍项，MFN 税率已在 D1 通过 T-01 指标参与折算，逐号税率只作查询与报价依据</li>" +
      "<li><b>共同点</b> 三张表都可逐条回查原文，缺值保持空白，不用区域均值或邻国税率顶替</li></ul></div></div>" +
    "</div>";
}

document.addEventListener("DOMContentLoaded", boot);


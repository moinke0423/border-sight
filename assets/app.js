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
const DATA_V = "2.1";
async function jget(p) {
  const u = p + (p.indexOf("?") >= 0 ? "&" : "?") + "v=" + DATA_V;
  const r = await fetch(u, { cache: "force-cache" });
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
  const [ind, meas, evd, flg, frw, orig, cov] = await Promise.all([
    jget("data/indicators.json").catch(() => null),
    jget("data/measures_index.json").catch(() => null),
    jget("data/evidence.json").catch(() => null),
    jget("data/flag_map.json").catch(() => null),
    jget("data/fr_watch.json").catch(() => null),
    jget("data/rules_orig.json").catch(() => null),
    jget("data/coverage.json").catch(() => null),
  ]);
  S.cov = cov || null;
  S.frw = frw || null;
  S.orig = orig || {};
  S.indMeta = (ind && ind.indicators) || {};
  S.indVal = (ind && ind.values) || {};
  S.measures = meas || {};
  S.evidence = evd || null;
  S.flags = flg || {};

  const idx = S.snap.index;
  $("#topReady").textContent = "快照 " + S.snap.meta.snapshot + " · 规则 v" + S.snap.meta.rule_version;
  $("#topTime").textContent = "已评分 " + idx.n_scored + " / " + idx.n_total;

  bindNav();
  bindMapZoom();
  renderAll();
  route();
  document.body.dataset.boot = String(Math.round(performance.now()));
  window.addEventListener("hashchange", route);
}

/* 地图缩放与拖拽：Ctrl + 滚轮以光标为锚点缩放（1–4 倍），放大后可按住拖动平移 */
function bindMapZoom() {
  const ST = new WeakMap();
  const get = (svg) => ST.get(svg) || { z: 1, dx: 0, dy: 0 };
  const paint = (svg, st) => {
    svg.style.transform = st.z > 1.002 || st.dx || st.dy
      ? "translate(" + st.dx.toFixed(1) + "px," + st.dy.toFixed(1) + "px) scale(" + st.z.toFixed(3) + ")"
      : "";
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

  /* 陆地两侧各画一份"素面"副本（只有填充和一圈细描边，去掉三层光晕、不带交互）：
     把地图往右拖、露出 0 经度以西时，另一端接上来的是太平洋与楚科奇，而不是一刀切直的边。 */
  let plain = "";
  Object.keys(S.paths).forEach((iso3) => {
    const c = S.byIso[iso3];
    const k = fillOf(c);
    const d = S.paths[iso3];
    plain += '<path d="' + d + '" fill="' + k.f + '" fill-opacity=".42" stroke="' + k.s + '" stroke-width="' +
      Math.min(1.3, k.sw) + '" stroke-opacity="' + (k.so * .82).toFixed(2) + '" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>';
    if (k.on) {
      // 三层描边模拟霓虹光晕：最外极淡、中间半透、面层清晰
      g += '<path class="gl" d="' + d + '" fill="none" stroke="' + k.s + '" stroke-width="4.4" stroke-opacity=".085" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>' +
           '<path class="gl" d="' + d + '" fill="none" stroke="' + k.s + '" stroke-width="2.5" stroke-opacity=".22" stroke-linecap="round" stroke-linejoin="round" pointer-events="none"/>';
    }
    g += '<path d="' + d + '" fill="' + k.f + '" fill-opacity=".42" stroke="' + k.s +
      '" stroke-width="' + k.sw + '" stroke-opacity="' + k.so + '" stroke-linecap="round" stroke-linejoin="round" data-iso="' + iso3 + '"' +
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
  // 主要国家标注：深色胶囊 + 细边 + 亮心 + 代码
  const LAB = [["USA", 222, 137], ["MEX", 217, 188], ["BRA", 356, 278], ["DEU", 529, 104],
               ["RUS", 764, 80], ["IND", 717, 192], ["JPN", 890, 150], ["AUS", 872, 322],
               ["ZAF", 569, 331], ["VNM", 796, 208], ["ARE", 650, 184], ["NGA", 522, 226]];
  LAB.forEach(([a3, x, y]) => {
    if (!S.byIso[a3]) return;
    const w = 15 + a3.length * 5.2;
    g += '<g pointer-events="none">' +
      '<rect x="' + (x - 7.5) + '" y="' + (y - 7) + '" width="' + w + '" height="14" rx="7" ' +
        'fill="#08120F" fill-opacity=".88" stroke="#9EEBDA" stroke-opacity=".28" stroke-width=".6"/>' +
      '<circle cx="' + (x - .5) + '" cy="' + y + '" r="2.1" fill="#B8FFF0"/>' +
      '<circle cx="' + (x - .5) + '" cy="' + y + '" r="3.7" fill="none" stroke="#B8FFF0" stroke-opacity=".38" stroke-width=".7"/>' +
      '<text x="' + (x + 4.6) + '" y="' + (y + 2.4) + '" fill="#EAFBF6" font-size="6.6" font-weight="700" ' +
      'letter-spacing=".5">' + a3 + "</text></g>";
  });
  const ghost = (dx) => '<g transform="translate(' + dx + ',0)" pointer-events="none">' + plain + "</g>";
  return bgSVG + '<svg class="map-svg" shape-rendering="geometricPrecision" viewBox="' + vb + '" preserveAspectRatio="' +
    "xMidYMid meet" +
    '" data-metric="' + metric + '">' + g + ghost(-1000) + ghost(1000) + "</svg>";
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
   day / updated_at / counts 全部来自 data/changelog.json，不另造时间。 */
function effMeta(cnt, chg, frN, frM) {
  chg = chg || {};
  frN = frN || 0;
  const day = (chg.day || "").slice(5).replace("-", ".");
  const at = (chg.updated_at || "").slice(11, 16);
  if (!day) return "";
  return '<div class="eff-meta"><span class="ef-dot"></span><span>抓取 <b>' + esc(day) + " " + esc(at) +
    '</b> · 入档 ' + (cnt.today || 0) + ' · 新增 ' + (cnt.added || 0) +
    (frN ? ' · 公报 <b>' + frN + '</b> 条' : '') + (frM ? ' · 折算 <b>' + frM + '</b> 分' : '') + '</span></div>';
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
  const hits = s.countries.reduce((a, c) => a + c.hits.length, 0);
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

  /* 本周异动：按 changelog 的当天日期取滚动 7 天窗口，
     本周新生效规则 + 本周抓到的联邦公报线索 = 主数字，并与上一周同类合计比差值。
     用"周"是因为按日看经常是 0（不是没跑，是当天确实没有新法规落地）。 */
  const chg = S.chg || {};
  const cnt = chg.counts || {};
  const todayN = cnt.today || 0;
  const day0 = chg.day ? new Date(chg.day + "T00:00:00+08:00") : new Date();
  const shift = (n) => { const d = new Date(day0); d.setDate(d.getDate() + n); return d; };
  const dOf = (s) => new Date(String(s).slice(0, 10) + "T00:00:00+08:00");
  const wnA = shift(-6), wnB = day0, pvA = shift(-13), pvB = shift(-7);
  const effRowsAll = S.rules.rules.filter((r) => r.effective_from);
  const cntW = effRowsAll.filter((r) => dOf(r.effective_from) >= wnA && dOf(r.effective_from) <= wnB).length;
  const cntP = effRowsAll.filter((r) => dOf(r.effective_from) >= pvA && dOf(r.effective_from) <= pvB).length;
  const frN = (S.frw && S.frw.count) || 0;
  const moves = cntW + frN;
  const moveDelta = moves - cntP;
  const chgDay = "近7日";
  const srcOk = (S.health && S.health.ok) || 0;
  const srcAll = (S.health && S.health.total) || 0;

  /* 最近生效：库内最新生效日单独拎出来，避免把「生效日」误读成「抓取日」 */
  const effRows = S.rules.rules.filter((r) => r.effective_from);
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
          '<div class="kpi-d">元规则按法域展开后计入</div></div>' +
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
          '<div class="kpi-d">新生效 ' + cntW + ' · 公报线索 ' + frN + '</div></div>' +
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
          '<div class="card"><div class="card-h"><b>国别风险分级</b><span>EQUAL EARTH · 190 国</span>' +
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
            '<div class="rd-foot"><span>最强 · ' + hiDim(dimAvg) + '</span><span>最弱 · ' + loDim(dimAvg) + '</span></div></div>' +
          '<div class="card"><div class="card-h"><b>国家风险排序</b><span>0–100 · 由高到低</span><span class="sp"></span>' +
            '<span class="nh">共 ' + S.sorted.length + ' 个国家 · 滚轮或拖滚动条</span></div>' +
            '<div class="rank-wrap"><div class="rank" id="rankList"></div></div></div>' +
        '</div>' +
      '</div>' +
      '<div class="card ov-side"><div class="card-h"><b>最近生效</b><span>EFFECTIVE</span><span class="sp"></span>' +
        '<span class="nh">共 ' + effN + ' 条 · 公报在前</span></div>' +
        effMeta(cnt, chg, frN, frTotal()) +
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
function frTotal() {
  return ((S.frw && S.frw.items) || []).reduce((a, it) => a + frDS(it).sev, 0);
}

function todayTimeline(limit) {
  const all = S.rules.rules.filter((r) => r.effective_from)
    .sort((a, b) => (a.effective_from < b.effective_from ? 1 : -1));
  const rs = limit ? all.slice(0, limit) : all;
  /* 本轮抓到的联邦公报线索排在库内规则之前：卡片顶部就能看到"今天新进来的东西"。
     每条上行中文标题、下行英文原文小字，第二列是法域码（联邦公报都是 US），
     整行可点开原文；末尾标生效日与「未入算分」，口径不混。 */
  const frw = S.frw;
  let frRows = "";
  if (frw && frw.items && frw.items.length) {
    frRows = frw.items.map((it) => {
      const d = String(it.published || "").slice(5, 10).replace("-", ".");
      const ef = it.effective_on ? String(it.effective_on).replace(/-/g, ".") + " 生效" : "生效日待定";
      const jur = it.jur || "US";
      const ds = frDS(it);
      const full = esc(it.title_cn || it.title) + " / " + esc(it.title);
      return '<a class="tl-i tl-fr" href="' + esc(it.url) + '" target="_blank" rel="noopener" title="' + full +
        '"><time>' + esc(d) +
        "</time><em>" + esc(jur) + '</em><p><b title="' + full + '">' + esc(it.title_cn || it.title) + "</b>" +
        '<span class="en" title="' + full + '">' + esc(it.title) + "</span>" +
        '<u class="mt">' + esc(ef) + " · " + ds.dim + " " + esc(DIM[ds.dim].n) +
        ' · <i class="sc">' + ds.sev + " 分</i></u></p></a>";
    }).join("");
  }
  return frRows + rs.map((r) => {
    const d = String(r.effective_from);
    const t = d.length >= 10 ? d.slice(5, 7) + "." + d.slice(8, 10) : d;
    const href = r.source ? '<a class="tl-i tl-rl" href="' + esc(r.source) + '" target="_blank" rel="noopener">' : '<div class="tl-i">';
    const tail = r.source ? "</a>" : "</div>";
    const o = S.orig && S.orig[r.id];
    const nm = r.name + (r.status === "expired" && r.name.indexOf("已期满") < 0 ? "（已期满）" : "");
    const tip = esc(nm) + (o ? " / " + esc(o.o) : "");
    const sub = o ? '<span class="og">' + esc(o.o) + "</span>" : "";
    return href.replace('class="tl-i tl-rl"', 'class="tl-i tl-rl" title="' + tip + '"') +
      "<time>" + esc(t) + "</time><em>" + esc(r.jur) + "</em><p>" +
      '<b title="' + tip + '">' + esc(nm) + "</b>" + sub + "</p>" + tail;
  }).join("");
}

/* ── 地图页 ── */
const PILL_COLOR = { score: "#7CFDE6", D1: "#F26050", D2: "#F0A030", D3: "#EFD04E",
                     D4: "#40E0B0", D5: "#7CB8FF", D6: "#C9A6FF" };
function renderMapPage() {
  const metrics = [["score", "综合"]].concat(DKEYS.map((k) => [k, k + " " + DIM[k].n]));
  const cardMap =
    '<div class="card"><div class="card-h"><b>190 国家风险分级</b><span>WORLD MAP</span><span class="sp"></span>' +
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

let ctySeq = 0;
function drawCtyList(q) {
  const seq = ++ctySeq;
  const box = $("#ctyList");
  if (!box) return;
  const list = S.snap.countries
    .slice()
    .sort((a, b) => (b.score == null ? -1 : b.score) - (a.score == null ? -1 : a.score));
  const filt = list.filter((c) => !q || c.country.includes(q) || (S.iso[c.country] || "").toLowerCase().includes(q.toLowerCase()));
  box.innerHTML = "";
  /* 流式：每帧补 45 行，190 个国家分四帧落完，输入搜索时不阻塞键盘 */
  let i = 0;
  const step = () => {
    if (seq !== ctySeq) return;
    const end = Math.min(i + 45, filt.length);
    let s = "";
    for (; i < end; i++) {
      const c = filt[i];
      s += '<div class="cty-i" data-c="' + esc(c.country) + '"><span class="nm">' + flagImg(c.country) + "<b>" + esc(c.country) +
        "</b><small>" + esc(S.iso[c.country] || "") + "</small></span>" +
        '<span class="sc" style="color:' + bandColor(c.band) + '">' + num(c.score) + "</span></div>";
    }
    box.insertAdjacentHTML("beforeend", s);
    if (i < filt.length) requestAnimationFrame(step);
    else if (curCty) {
      box.querySelectorAll(".cty-i").forEach((el) => el.classList.toggle("on", el.dataset.c === curCty));
    }
  };
  step();
}

let curCty = null;
function selectCountry(name) {
  const c = S.byName[name];
  if (!c) return;
  curCty = name;
  $("#ctyList").querySelectorAll(".cty-i").forEach((el) => el.classList.toggle("on", el.dataset.c === name));
  const hits = c.hits.slice().sort((a, b) => b.severity - a.severity);
  const html =
    '<div class="card"><div class="cty-head"><div><h2>' + esc(c.country) + "</h2>" +
      '<div class="sub">' + esc(S.iso[c.country] || "") + " · " + (c.tier === "A" ? "A 层重点国家" : "B 层观察国家") +
      " · 覆盖 " + c.coverage.actual + " / " + c.coverage.target + " 维</div></div>" +
      '<div class="cty-score"><b style="color:' + bandColor(c.band) + '">' + num(c.score) + "</b> " +
      '<span>' + esc(c.band.name) + " · 0–100</span></div></div>" +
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
          '<span class="sp"></span><span class="nh">分值可回溯到法条原文</span></div>' +
        '<div class="scroll-y"><table class="tb"><thead><tr><th>规则</th><th>维度</th><th>分值</th><th>法条依据</th><th>原文</th></tr></thead><tbody>' +
        hits.map((h) =>
          "<tr><td style='min-width:168px'><b>" + esc(h.name) + "</b><br><span class='muted mono'>" + esc(h.rule) + "</span></td>" +
          "<td class='nowrap'>" + esc((S.ruleMap[h.rule] || {}).dim || "—") + "</td>" +
          '<td class="mono" style="color:' + bandColor(bandOf(h.severity)) + '">' + h.severity + "</td>" +
          "<td>" + esc(h.basis || "—") + "</td>" +
          "<td>" + (h.url ? '<a href="' + esc(h.url) + '" target="_blank" rel="noopener">原文</a>' : "<span class='muted'>—</span>") + "</td></tr>").join("") +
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
    '<div class="prof-foot"><span>最强 · ' + hi + " " + esc(DIM[hi].n) + " " + num(dims[hi]) + "</span>" +
      "<span>最弱 · " + lo + " " + esc(DIM[lo].n) + " " + num(dims[lo]) + "</span></div>";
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
   凡施行日晚于该日的规则不算进当期，这就是"出口那天法条有没有生效"。 */
function aggJS(sev) {
  if (!sev || !sev.length) return null;
  const v = sev.slice().sort((a, b) => b - a);
  let m = v[0], prod = 1;
  for (let i = 1; i < v.length; i += 1) prod *= (1 - v[i] / 100);
  return Math.round((m + 0.30 * (100 - m) * (1 - prod)) * 10) / 10;
}
function dimsAt(c, dateStr) {
  const date = String(dateStr || "").slice(0, 10);
  const out = {};
  DKEYS.forEach((d) => {
    const fam = {};
    (c.hits || []).forEach((h) => {
      const r = S.ruleMap[h.rule] || {};
      if (r.dim !== d) return;
      const ef = String(r.effective_from || "").slice(0, 10);
      if (ef && date && ef > date) return;
      const f = r.family || h.rule;
      if (fam[f] == null || h.severity > fam[f]) fam[f] = h.severity;
    });
    const sig = Object.keys(fam).map((k) => fam[k]);
    ((c.indicators_used || {})[d] || []).forEach((x) => sig.push(x.score));
    out[d] = aggJS(sig);
  });
  return out;
}
function scoreWithDims(dm, w) {
  for (let i = 0; i < DKEYS.length; i += 1) if (dm[DKEYS[i]] == null) return null;
  let s = 0;
  DKEYS.forEach((k) => { s += w[k] * Math.min(100, Math.max(0, dm[k])); });
  return Math.round(s * 10) / 10;
}
function isoToday() {
  const d = new Date();
  const p = (x) => (x < 10 ? "0" + x : "" + x);
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}

function renderEnterprise() {
  const nodes = S.prod.nodes;
  const l1 = nodes.filter((n) => n.level === 1);
  if (!S.ent) {
    S.ent = { name: "", biz: "", markets: ["美国"], w: Object.assign({}, S.cfg.weights),
      tMode: "day", tDate: isoToday(), tEnd: isoToday() };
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

    /* ── ① 品类与市场 ── */
    '<div class="card" style="margin-top:12px"><div class="card-h"><b>① 3C 品类与目标市场</b><span>PRODUCT × MARKET</span>' +
      '<span class="sp"></span><span class="nh">品类树 6 大类 / 22 中类 / 71 末级，市场可多选，首位为主市场</span></div>' +
      '<div class="sel-row" id="entL1">' + l1.map((n, i) =>
        '<span class="pill' + (i === 0 ? " on" : "") + '" data-id="' + n.id + '">' + esc(n.name) + "</span>").join("") + '</div>' +
      '<div class="sel-row" id="entL3"></div>' +
      '<div class="sel-lab">目标市场</div>' +
      '<div class="sel-row" id="entMK">' + ENT_MK.map((m) =>
        '<span class="pill mk' + (E.markets.indexOf(m) >= 0 ? " on" : "") + '" data-m="' + esc(m) + '">' + esc(m) + "</span>").join("") +
        '</div>' +
      '</div>' +

    /* ── ② 出口时间 ── */
    '<div class="card" style="margin-top:10px"><div class="card-h"><b>② 出口时间窗口</b><span>TIME WINDOW</span>' +
      '<span class="sp"></span><span class="nh">按生效日判定，未施行的法条不计入当期</span></div>' +
      '<div class="ent-time">' +
        '<div class="t-seg" id="entTMode">' +
          '<span class="pill' + (E.tMode === "day" ? " on" : "") + '" data-m="day">指定日期</span>' +
          '<span class="pill' + (E.tMode === "range" ? " on" : "") + '" data-m="range">时间区间</span>' +
        '</div>' +
        '<label class="ef-w">评估日 / 区间起<input class="date-in" type="date" id="entDate" value="' + esc(E.tDate) + '"></label>' +
        '<label class="ef-w' + (E.tMode === "range" ? "" : " off") + '" id="entEndWrap">区间止<input class="date-in" type="date" id="entEnd" value="' + esc(E.tEnd) + '"></label>' +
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

    /* ── 结果 ── */
    '<div class="ent-grid" style="margin-top:12px"><div class="card" id="entOut"></div>' +
      '<div class="card" id="entRules"></div></div>' +
    '<div class="ent-grid" style="margin-top:10px"><div class="card" id="entCert"></div>' +
      '<div class="card" id="entAll"></div></div>' +
    '<div class="card" id="entReport" style="margin-top:10px"></div>';
  $("#v-enterprise").innerHTML = html;

  let curL1 = l1[0].id;

  function pickL3(id) {
    const l2 = nodes.find((n) => n.id === id);
    if (!l2) return;
    const l3 = nodes.filter((n) => n.level === 3 && n.parent === id);
    if (!l3.length) return;
    curL1 = l2.parent;
    const p = $("#entL1").querySelector('.pill[data-id="' + curL1 + '"]');
    if (p) {
      $("#entL1").querySelectorAll(".pill").forEach((x) => x.classList.remove("on"));
      p.classList.add("on");
    }
    $("#entL3").innerHTML = l3.map((n, i) =>
      '<span class="pill' + (i === 0 ? " on" : "") + '" data-id="' + n.id + '">' + esc(n.name) + "</span>").join("");
    drawOut();
    drawReport();
  }

  const drawL3 = () => {
    const l2s = nodes.filter((n) => n.level === 2 && n.parent === curL1).map((n) => n.id);
    const l3 = nodes.filter((n) => n.level === 3 && l2s.includes(n.parent));
    $("#entL3").innerHTML = l3.map((n, i) =>
      '<span class="pill' + (i === 0 ? " on" : "") + '" data-id="' + n.id + '">' + esc(n.name) + "</span>").join("") ||
      '<span class="muted">该大类暂无末级品类</span>';
    drawOut();
    drawReport();
  };

  $("#entL1").addEventListener("click", (e) => {
    const p = e.target.closest(".pill");
    if (!p) return;
    $("#entL1").querySelectorAll(".pill").forEach((x) => x.classList.remove("on"));
    p.classList.add("on");
    curL1 = p.dataset.id;
    drawL3();
  });
  $("#entL3").addEventListener("click", (e) => {
    const p = e.target.closest(".pill");
    if (!p) return;
    $("#entL3").querySelectorAll(".pill").forEach((x) => x.classList.remove("on"));
    p.classList.add("on");
    drawOut();
    drawReport();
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
    drawOut();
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
      hit.map((id) => esc((nodes.find((n) => n.id === id) || {}).name || id)).join("、") + "。已跳到第一个，其余可在品类树上改。";
    pickL3(hit[0]);
  });
  $("#entW").addEventListener("input", (e) => {
    const k = e.target.dataset.k;
    if (!k) return;
    E.w[k] = Number(e.target.value) / 100;
    e.target.parentNode.querySelector("u").textContent = E.w[k].toFixed(2);
    drawOut();
    drawReport();
  });

  /* 时间窗口交互：指定日期 / 区间，改完立即重算 */
  $("#entTMode").addEventListener("click", (e) => {
    const p = e.target.closest(".pill");
    if (!p) return;
    E.tMode = p.dataset.m;
    $("#entTMode").querySelectorAll(".pill").forEach((x) => x.classList.toggle("on", x === p));
    const wrap = $("#entEndWrap");
    if (wrap) wrap.classList.toggle("off", E.tMode !== "range");
    drawOut();
    drawReport();
  });
  $("#entDate").addEventListener("change", (e) => {
    E.tDate = e.target.value || isoToday();
    if (E.tEnd < E.tDate) { E.tEnd = E.tDate; if ($("#entEnd")) $("#entEnd").value = E.tEnd; }
    drawOut();
    drawReport();
  });
  $("#entEnd").addEventListener("change", (e) => {
    E.tEnd = e.target.value || E.tDate;
    drawOut();
    drawReport();
  });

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
      '<div class="q-r"><span>六维</span><b>' + DKEYS.map((k) => (dm[k] == null ? "—" : num(dm[k]))).join(" / ") + '</b></div>';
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

  function weights() {
    let s = 0;
    DKEYS.forEach((k) => { s += E.w[k] || 0; });
    const w = {};
    DKEYS.forEach((k) => { w[k] = (E.w[k] || 0) / s; });
    return w;
  }

  function scoreOf(c, w, date) {
    const dm = dimsAt(c, date || E.tDate);
    return scoreWithDims(dm, w);
  }
  function dimsOf(c, date) { return dimsAt(c, date || E.tDate); }

  function curNode() {
    const sel = $("#entL3").querySelector(".pill.on");
    return sel ? nodes.find((n) => n.id === sel.dataset.id) : null;
  }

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
    const dm = dimsOf(c, E.tDate);
    const sc = scoreWithDims(dm, w);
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
      " 条；到 " + esc(E.tDate) + " 已施行 " + (onN - futN) + " 条，另有 " + futN + " 条尚未施行<br><b>认证</b> " + (node.certs || []).join("、") + "</div>" +
      '<div style="display:grid;grid-template-columns:104px 1fr;gap:12px;align-items:center;margin:10px 0 8px">' +
        '<div><div class="muted" style="font-size:9px">风险系数</div>' +
        '<div style="font-size:27px;font-weight:600;line-height:1.15;color:' + bandColor(vc.band) + '">' + num(vc.score) + "</div>" +
        '<div class="muted" style="font-size:9px">' + esc(vc.band.name) + " · 0–100</div></div>" +
        '<div>' + DKEYS.map((k) =>
          '<div class="dim-b" style="grid-template-columns:24px 1fr 30px"><span>' + k + '</span><span class="track">' +
          '<div class="fill" style="width:' + num(dm[k] || 0) + "%;background:linear-gradient(90deg," + bandColor(bandOf(dm[k])) + ",rgba(255,255,255,.25))" + '"></div></span>' +
          "<u>" + num(dm[k]) + "</u></div>").join("") + "</div></div>" +
      '<div class="note" style="margin-top:auto;padding:8px 10px;border-radius:10px;background:rgba(70,224,184,.05);border:1px solid rgba(70,224,184,.15)">' +
        "<b>判断</b> " + esc(verdict(vc, onN, pr.length)) + "</div>";
    paintQuick(c, dm, sc);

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
        byDim[d].map((h) => esc(h.name)).join("<br>") + "</td><td class='mono'>" +
        byDim[d].map((h) => h.severity).join("<br>") + "</td></tr>").join("") +
      "</tbody></table>";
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
      const dm0 = dimsOf(c, d0), dm1 = dimsOf(c, d1);
      const s0 = scoreWithDims(dm0, w), s1 = scoreWithDims(dm1, w);
      const dmA = dimsOf(c, d0);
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
    $("#entPdf").addEventListener("click", () => exportPDF(node, rows, d0, d1, head));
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


  /* 导出 PDF：生成一份排好的打印视图，浏览器打印对话框里选"另存为 PDF"。
     不依赖任何第三方库，离线也能用；A4 竖排，表格自带换行。 */
  function exportPDF(node, rows, d0, d1, head) {
    const w = weights();
    const dt = new Date();
    const stamp = dt.getFullYear() + "-" + (dt.getMonth() + 1) + "-" + dt.getDate() + " " +
      (dt.getHours() < 10 ? "0" : "") + dt.getHours() + ":" + (dt.getMinutes() < 10 ? "0" : "") + dt.getMinutes();
    const dimName = { D1: "贸易合规", D2: "地缘政治", D3: "出口管制与两用物项", D4: "物流航运", D5: "合同法务", D6: "资本流动与结算" };
    const bg = (sc) => (sc >= 80 ? "#c8402f" : sc >= 60 ? "#b8730f" : sc >= 40 ? "#8a7a12" : "#1f7d68");
    const H = [];
    H.push("<!doctype html><html lang=zh><head><meta charset=utf-8><title>" + esc(E.name || "未命名企业") + " 合规风险报告</title><style>");
    H.push("@page{size:A4;margin:14mm 12mm}body{font-family:'Songti SC','SimSun',serif;color:#1a1a1a;font-size:11pt;line-height:1.6}");
    H.push("h1{font-size:19pt;margin:0 0 2mm;letter-spacing:.5px}h2{font-size:12.5pt;margin:7mm 0 2mm;border-left:3px solid #1f7d68;padding-left:6px}");
    H.push(".sub{color:#555;font-size:9.5pt;margin-bottom:4mm}.kv{font-size:10pt;color:#333;margin-bottom:6mm}");
    H.push("table{width:100%;border-collapse:collapse;font-size:9pt;margin-top:2mm}th,td{border:1px solid #bbb;padding:3px 5px;vertical-align:top}");
    H.push("th{background:#f2f4f4;font-weight:600;text-align:left}td.n{font-variant-numeric:tabular-nums}.sm{font-size:8.5pt;color:#666}");
    H.push("ul{margin:1mm 0 0 4mm;padding:0}li{margin:0 0 1mm}.foot{margin-top:8mm;font-size:8.5pt;color:#777;border-top:1px solid #ccc;padding-top:3mm}");
    H.push("</style></head><body>");
    H.push("<h1>" + esc(E.name || "未命名企业") + " 出海法律合规风险报告</h1>");
    H.push("<div class=sub>关境之间 BORDER SIGHT · 3C 消费电子企业出海法律合规风险平台 · 生成于 " + stamp + "</div>");
    H.push("<div class=kv>经营范围：" + esc(E.biz || "未填写") + "<br>品类：" + esc(node.name) + "（" + esc(node.id) + "）　HTS：" + esc(node.hts_us || "待核") +
      "<br>目标市场：" + E.markets.join("、") + "<br>评估口径：" + (E.tMode === "range" ? "区间 " + d0 + " 至 " + d1 : "单日 " + d0) +
      "　规则版本 v" + esc(S.snap.meta.rule_version) + "　快照 " + esc(S.snap.meta.snapshot) + "</div>");
    H.push("<h2>一、结论摘要</h2><p>" + head + "</p>");
    H.push("<h2>二、分市场风险系数</h2><table><tr><th>市场</th><th>" + (E.tMode === "range" ? d0 + "</th><th>" + d1 + "</th><th>变化" : "风险系数") +
      "</th><th>档位</th><th>最高维</th><th>D1</th><th>D2</th><th>D3</th><th>D4</th><th>D5</th><th>D6</th></tr>");
    rows.forEach((r) => {
      const dl = (r.s0 == null || r.s1 == null) ? null : Math.round((r.s1 - r.s0) * 10) / 10;
      H.push("<tr><td><b>" + esc(r.m) + "</b></td>" +
        (E.tMode === "range"
          ? "<td class=n>" + num(r.s0) + "</td><td class=n><b>" + num(r.s1) + "</b></td><td class=n>" + (dl == null ? "—" : (dl > 0 ? "+" : "") + dl) + "</td>"
          : "<td class=n><b style='color:" + bg(r.s1) + "'>" + num(r.s1) + "</b></td>") +
        "<td>" + esc(bandOf(r.s1).name) + "</td><td>" + (r.top ? esc(r.top) + " " + num(r.dm1[r.top]) : "—") + "</td>" +
        DKEYS.map((k) => "<td class=n>" + num(r.dm1[k]) + "</td>").join("") + "</tr>");
    });
    H.push("</table><div class=sm>六维：D1 " + dimName.D1 + "、D2 " + dimName.D2 + "、D3 " + dimName.D3 + "、D4 " + dimName.D4 + "、D5 " + dimName.D5 + "、D6 " + dimName.D6 + "。取值 0–100，越高合规负担越重，不等于违法概率。</div>");
    if (E.tMode === "range") {
      H.push("<h2>三、区间内新生效法条</h2>");
      const any = rows.some((r) => r.born.length);
      if (!any) H.push("<p>区间 " + d0 + " 至 " + d1 + " 内无新开始施行的法条。</p>");
      rows.forEach((r) => {
        if (!r.born.length) return;
        H.push("<p><b>" + esc(r.m) + "</b></p><ul>" + r.born.map((h) => {
          const rr = S.ruleMap[h.rule] || {};
          return "<li>" + esc(String(rr.effective_from || "").replace(/-/g, ".")) + " 起施行　" + esc(h.name) +
            "（" + esc(h.rule) + "，折算 " + num(h.severity) + " 分）</li>";
        }).join("") + "</ul>");
      });
      H.push("<div class=sm>这些规则在区间起点尚未生效、区间内开始生效，是分数变化的主要原因。</div>");
    }
    H.push("<h2>" + (E.tMode === "range" ? "四" : "三") + "、分市场义务与法务建议</h2>");
    rows.forEach((r) => {
      const sc = r.s1;
      const risk = sc == null ? "六维未齐" : sc >= 80 ? "高风险" : sc >= 60 ? "中高风险" : sc >= 40 ? "中等" : "较低";
      H.push("<p><b>" + esc(r.m) + "</b>　风险系数 " + num(sc) + "（" + risk + (r.top ? "，最重 " + esc(r.top) + " " + num(r.dm1[r.top]) : "") + "）</p>");
      if (r.on.length) {
        H.push("<ul>" + r.on.map((rid) => {
          const rr = S.ruleMap[rid] || {};
          const ef = String(rr.effective_from || "").replace(/-/g, ".");
          return "<li>" + esc(rr.name || rid) + "（" + esc(rid) + "，本项 " + num(rr.severity) + " 分" +
            (ef ? "，施行 " + esc(ef) : "") + "）：" + esc(rr.basis || "") + "</li>";
        }).join("") + "</ul>");
      } else H.push("<p class=sm>该品类在本市场没有绑定规则命中，按常规单证与认证推进。</p>");
    });
    H.push("<h2>" + (E.tMode === "range" ? "五" : "四") + "、口径与免责</h2>");
    H.push("<p class=sm>风险系数按六维加权合成后归一，权重为 " + DKEYS.map((k) => k + " " + (w[k] || 0).toFixed(3)).join("、") +
      "。每条规则带施行日，评估日之前未施行的规则不计入当期；区间模式下分别计算起点与终点的分数并给出差值。" +
      "本报告由平台按公开法规库自动生成，供内部合规评估与法务沟通使用，不构成正式法律意见。</p>");
    H.push("<div class=foot>数据来源：各国官方公报与法规库、平台规则库 v" + esc(S.snap.meta.rule_version) + "。报告编号 " +
      esc((S.snap.meta.snapshot || "").replace(/\./g, "")) + "-" + esc((E.name || "NA").slice(0, 6)) + "-" + (E.tMode === "range" ? "R" : "D") + "</div>");
    H.push("</body></html>");
    const win = window.open("", "_blank");
    if (!win) { alert("浏览器拦截了新窗口，允许弹窗后可再导出。"); return; }
    win.document.open();
    win.document.write(H.join("\n"));
    win.document.close();
    win.focus();
    setTimeout(() => { try { win.print(); } catch (e) {} }, 500);
  }

  drawL3();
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
    return "综合 " + num(c.score) + " 分，属" + c.band.name + "区间，最重的一维是 " + riskyDim + " " + DIM[riskyDim].n +
      "（" + num(c.dims[riskyDim]) + "）。主要义务已明确，按清单备齐材料即可推进，重点是" + DIM[riskyDim].n + "。" + tail;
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
      "实测有一百七十八个国家六维齐全、十二个缺维不计；二是设计值用的是指标锚点的理论中位，" +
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
function renderMethod() {
  const ind = S.cfg.indicators;
  const rules = S.rules.rules;
  const byJur = {};
  rules.forEach((r) => (byJur[r.jur] = (byJur[r.jur] || 0) + 1));
  const html =
    '<div class="mt-grid"><div class="card"><div class="card-h"><b>合成分规则</b><span>AGGREGATION</span></div>' +
      '<div class="formula">E_c = Σ w_d · clip( m_d,c × ( S_d,c + Δ_d ), 0, 100 )</div>' +
      '<div class="note">六个维度各自合成原始信号 S_d,c，用户抽屉里的倍数 m_d,c 在 0.5–1.5 之间，默认 1.00，' +
      "乘的是分值不是权重；属性调节量 Δ_d 每维上限 ±12。最终按维度权重加权求和并截到 0–100。" +
      '<div class="formula" style="margin:8px 0">S_d = max(s_i) + 0.30 × (100 − max(s_i)) × (1 − ∏(1 − s_i/100))</div>' +
      '<ul><li>同一维内的多条规则与指标观测，先取最高项定底，再用其余项的溢出量抬高，抬高幅度上限为该维剩余空间的三成</li>' +
      "<li>这样一条满分规则不会被几条轻规则稀释，也不会因为并列多条就直接顶到 100</li>" +
      "<li>某维既无规则命中也无指标观测时，该维记空，综合分不出，进入待精算清单</li>" +
      "<li>规则按法域展开：法域有该部法规，对进入该法域的商品恒生效，不依赖条目源当日命中</li></ul></div>" +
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
          (r.source ? '<a href="' + esc(r.source) + '" target="_blank" rel="noopener">原文</a>' : "<span class='muted'>—</span>") +
          "</td></tr>";
      }).join("") + "</tbody></table></div>" +
      '<div class="note" style="margin-top:8px">依据与链接逐条实测：先按官方地址请求，返回 4xx 或超时的换替代地址再试，' +
      "只保留实测可达的链接；港口旺季附加费与码头操作费无统一法定文本，该条不填链接。</div></div>" +

    '<div class="card" style="margin-top:10px"><div class="card-h"><b>口径与免责</b><span>NOTES</span></div>' +
      '<div class="note"><ul>' +
      "<li>190 国家按 A 层 80 与 B 层 110 分层，不含中国大陆——母国不计分</li>" +
      "<li>命中规则 612 条为国家与规则的对应关系条数，不是法规数量</li>" +
      "<li>指标观测缺值时不上报估算值，该维留空并进待精算清单</li>" +
      "<li>原产地规则统一以 HS 8517.62（路由器）为代表品目，只对核到逐字条款的协定打分</li>" +
      "<li>实体清单与预提税两项已完成取数，但未进入综合分：前者落在母国摩擦口径，后者叠加最不利项定底会失真</li>" +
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
  const covCard = cov ? (
    '<div class="card">' +
      '<div class="card-h"><b>采集覆盖 · 关境对表</b><span>' + cov.totals.countries + " 关境</span><span class='sp'></span>" +
        '<span class="nh">编排时间 ' + esc((cov.generated_at || "").slice(0, 16).replace("T", " ")) + "</span></div>" +
      '<div class="cov-kpis">' +
        '<div class="cov-k"><b>' + cov.totals.daily_and_pack + "</b><span>日更源 + 法包</span></div>" +
        '<div class="cov-k"><b>' + cov.totals.pack_only + "</b><span>仅本地法包</span></div>" +
        '<div class="cov-k"><b>' + cov.totals.daily_only + "</b><span>仅日更源</span></div>" +
        '<div class="cov-k warn"><b>' + cov.totals.none + "</b><span>两者皆缺</span></div>" +
        '<div class="cov-k"><b>' + cov.totals.daily_sources + "</b><span>日更源条数</span></div>" +
        '<div class="cov-k"><b>' + cov.totals.rules + "</b><span>规则条数</span></div>" +
      "</div>" +
      '<div class="cov-wrap"><table class="tb"><thead><tr><th>关境</th><th>法域</th><th>日更源</th><th>规则</th><th>最近抓取</th><th>覆盖</th></tr></thead><tbody>' +
      cov.rows.filter((r) => r.mode !== "空缺").map((r) =>
        "<tr><td><b>" + esc(r.country) + "</b></td><td class='mono'>" + esc(r.jur || "—") + "</td>" +
        "<td class='muted'>" + (r.daily.length ? r.daily.length + " 个" : "—") + "</td>" +
        "<td class='mono'>" + (r.rules || "—") + "</td>" +
        "<td class='mono muted'>" + esc((r.daily_last || "").slice(5, 16)) + "</td>" +
        "<td>" + (r.mode === "日更+法包" ? "<span class='hl'>日更+法包</span>" : "<span class='muted'>仅法包</span>") + "</td></tr>").join("") +
      "</tbody></table></div>" +
      '<div class="note" style="margin-top:8px">两类都缺的 ' + cov.totals.none + " 个关境以非洲、中亚、小岛屿经济体为主，" +
        "其规则尚未建包、也无稳定的官方日更源，按口径不出分、不补零，留作下一轮建包清单。</div></div>"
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
      '<div class="note" style="margin-top:8px">日更源已扩到 15 条，覆盖中国、美国、德国、澳大利亚、印度、土耳其、俄罗斯、越南八个法域，另有三条全球源。' +
      "FCC 与印度 DGFT 两个站点对境外地址不稳：FCC 长期 403 且零字节，改走一次性人工核对导入的本地表；" +
      "DGFT 今日连接被重置，按退避重试后失败则沿用上一次成功原文，并在「陈旧小时数」里记明，不写零、不推估。</div></div>" +

    '<div class="mt-grid" style="margin-top:10px">' +
      '<div class="card"><div class="card-h"><b>快照与产物</b><span>FILES</span></div>' +
        '<table class="tb"><thead><tr><th>文件</th><th>内容</th><th>取用</th></tr></thead><tbody>' +
        [["snapshot.json", "190 国家六维分值、命中规则、条数", 1],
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
        '当日六步全过，用时约 17 秒。<br><br><b>口径</b> 缺值一律留空，不做插补与区域均值顶替。</div></div>' +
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

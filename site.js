(() => {
  const D = window.COLLECTION, A = D.assets, I = window.I18N;
  const byId = new Map(D.cards.map(c => [c.id, c]));
  const order = (D.featured_ids && D.featured_ids.length ? D.featured_ids : D.cards.map(c => c.id));
  const works = [...new Set([...order, ...D.cards.map(c => c.id)])].map(id => byId.get(id)).filter(c => c && !c.nested_only);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const still = a => a ? (a.kind === "video" ? a.poster : a.preview) : "";
  const year = c => (c.completed_date || "").slice(0, 4);
  const stepZh = t => String(t || "").replace(/^\s*\d+\s*·\s*/, "");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  document.documentElement.classList.add("js");

  const params = new URLSearchParams(location.search);
  let lang = params.get("lang") || localStorage.getItem("bj-lang") || "en";
  if (!I.ui[lang]) lang = "en";
  const T = () => I.ui[lang];

  // 方案开关：?bg=ambient|studio|grid ?pal=bronze|jade|adaptive ?nav=fan|dock
  const pick = (k, list, d) => { const v = params.get(k); return list.includes(v) ? v : d; };
  const bg = pick("bg", ["ambient", "studio", "grid"], "ambient");
  const pal = pick("pal", ["bronze", "jade", "adaptive"], "adaptive"); // 2026-12-11 BJ 选定：随作品变色 + 扇形
  // 手机默认用 iPhone 式「灵动岛」目录，电脑默认扇形
  const nav = pick("nav", ["fan", "dock", "island"], matchMedia("(max-width:900px)").matches ? "island" : "fan");
  Object.assign(document.body.dataset, { bg, pal, nav });

  const en = c => (I.cards[c.id] || {});
  const tTitle = c => lang === "en" && en(c).title || c.title;
  const tNote = c => lang === "en" && en(c).note || c.note || "";
  const tRole = c => lang === "en" ? (en(c).role || "") : (c.role || "");
  const tCat = k => lang === "en" ? (I.cats[k] || k) : k;
  function tStep(c, m) {
    if (lang === "en") { const s = (en(c).steps || {})[m.id]; if (s) return s; }
    const fix = I.zhFix[c.id + "/" + m.id];
    return fix && lang === "zh" ? fix : [stepZh(m.title), m.outcome || ""];
  }

  function allAssets(c) {
    const kids = (c.component_ids || []).map(x => byId.get(x)).filter(Boolean);
    return [...c.assets, ...kids.flatMap(k => k.assets)].filter((x, i, s) => A[x] && s.indexOf(x) === i);
  }
  const totalImgs = works.reduce((n, c) => n + allAssets(c).length, 0);

  function sequence(c) {
    const ms = (c.milestones || []).filter(m => m.asset_ids && m.asset_ids.length && A[m.asset_ids[0]]);
    const seq = ms.map(m => { const [st, out] = tStep(c, m); return { a: m.asset_ids[0], cap: st, tip: out }; });
    if (A[c.cover_asset_id] && !seq.some(s => s.a === c.cover_asset_id)) seq.push({ a: c.cover_asset_id, cap: T().final, tip: "" });
    return seq;
  }
  const ratio = a => { if (!a || !a.width || !a.height) return "4/3"; const r = Math.min(1.8, Math.max(0.68, a.width / a.height)); return r.toFixed(3); };

  // ---------- 类别 ----------
  const cats = ["*", ...new Set(works.map(c => c.category).filter(Boolean))];
  let cat = "*";
  const tabs = document.getElementById("tabs");
  tabs.addEventListener("click", e => {
    const b = e.target.closest("[data-cat]"); if (!b || b.dataset.cat === cat) return;
    cat = b.dataset.cat; renderTabs(); renderIndex(); renderNav();
    const y = box.getBoundingClientRect().top + scrollY - 120;
    if (scrollY > y) scrollTo({ top: y, behavior: "auto" });
    swapCases();
  });
  function renderTabs() {
    tabs.innerHTML = cats.map(k => `<button aria-pressed="${k === cat}" data-cat="${esc(k)}">${esc(k === "*" ? T().all : tCat(k))}</button>`).join("");
  }
  const visible = () => works.filter(c => cat === "*" || c.category === cat);

  // ---------- 顶部作品索引（一行排满，不用拖） ----------
  const idx = document.getElementById("index");
  function renderIndex() {
    idx.setAttribute("aria-label", T().jump);
    idx.innerHTML = works.map((c, i) => `<a href="#${c.id}" data-go-card="${c.id}" ${cat !== "*" && c.category !== cat ? "hidden" : ""}><span class="t"><img src="${esc(still(A[c.cover_asset_id]))}" alt="" loading="lazy"></span><span class="nm">${esc(tTitle(c))}</span></a>`).join("");
  }

  // ---------- 侧边目录：扇形卡片 / Dock ----------
  const fab = document.getElementById("fab"), fan = document.getElementById("fan"), dock = document.getElementById("dock");
  function renderNav() {
    const list = visible(), n = list.length;
    const span = Math.min(150, 14 * (n - 1)), R = 300 + Math.max(0, n - 8) * 4;
    fan.setAttribute("aria-label", T().jump);
    fan.innerHTML = list.map((c, i) => {
      const th = n > 1 ? -span / 2 + span * i / (n - 1) : 0, rad = th * Math.PI / 180;
      const x = Math.cos(rad) * R, y = Math.sin(rad) * R;
      const d = Math.round(Math.pow(i, 0.75) * 22);
      return `<a class="fcard" href="#${c.id}" data-go-card="${c.id}" style="--x:${x.toFixed(1)}px;--y:${y.toFixed(1)}px;--r:${th.toFixed(1)}deg;--d:${d}ms" tabindex="-1">
        <span class="fin"><span class="ff"><b>${String(works.indexOf(c) + 1).padStart(2, "0")}</b><i>${esc(tTitle(c))}</i></span><span class="fb"><img src="${esc(still(A[c.cover_asset_id]))}" alt="" loading="lazy"></span></span></a>`;
    }).join("");
    dock.setAttribute("aria-label", T().jump);
    dock.innerHTML = list.map(c => `<a href="#${c.id}" data-go-card="${c.id}"><img src="${esc(still(A[c.cover_asset_id]))}" alt=""><span class="tip">${esc(tTitle(c))}</span></a>`).join("");
    const sw = document.getElementById("switcher");
    sw.setAttribute("aria-label", T().jump);
    sw.innerHTML = list.map(c => `<a href="#${c.id}" data-go-card="${c.id}"><span class="t"><img src="${esc(still(A[c.cover_asset_id]))}" alt="" loading="lazy"></span><span class="nm">${esc(tTitle(c))}</span></a>`).join("");
    markCurrent();
  }
  // 灵动岛：滚动时顶栏收起，岛露出来；点岛展开成卡片切换器
  const island = document.getElementById("island"), pill = document.getElementById("pill"), sw = document.getElementById("switcher");
  function setIsland(open) {
    document.body.classList.toggle("island-open", open);
    pill.setAttribute("aria-expanded", open);
    if (open) {
      const cur = sw.querySelector(".cur");
      if (cur) sw.scrollLeft = cur.offsetLeft - (sw.clientWidth - cur.offsetWidth) / 2;
    }
  }
  pill.addEventListener("click", () => setIsland(!document.body.classList.contains("island-open")));
  addEventListener("pointerdown", e => { if (document.body.classList.contains("island-open") && !e.target.closest(".island")) setIsland(false); });
  // 在岛上往上一划也能收起
  let iy = null;
  island.addEventListener("touchstart", e => { iy = e.touches[0].clientY; }, { passive: true });
  island.addEventListener("touchend", e => { if (iy != null && iy - e.changedTouches[0].clientY > 40) setIsland(false); iy = null; });
  function setFan(open, kb) {
    document.body.classList.toggle("fan-open", open);
    fab.setAttribute("aria-expanded", open);
    fan.querySelectorAll("a").forEach(a => a.tabIndex = open ? 0 : -1);
    if (open && kb) { const cur = fan.querySelector(".cur") || fan.querySelector("a"); cur && cur.focus({ preventScroll: true }); }
  }
  fab.addEventListener("click", e => setFan(!document.body.classList.contains("fan-open"), e.detail === 0));
  addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (document.body.classList.contains("fan-open")) { setFan(false); fab.focus(); }
    if (document.body.classList.contains("island-open")) { setIsland(false); pill.focus(); }
  });
  addEventListener("pointerdown", e => { if (document.body.classList.contains("fan-open") && !e.target.closest(".fan,.fab")) setFan(false); });

  // 所有「跳到作品」统一走这里：平滑滚过去，关掉扇形
  document.addEventListener("click", e => {
    const a = e.target.closest("[data-go-card]"); if (!a) return;
    e.preventDefault();
    const el = document.getElementById(a.dataset.goCard); if (!el) return;
    setFan(false); setIsland(false);
    history.replaceState(null, "", "#" + a.dataset.goCard);
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  });

  let current = "";
  function markCurrent() {
    [fan, dock, document.getElementById("switcher")].forEach(n => n.querySelectorAll("[data-go-card]").forEach(a => a.classList.toggle("cur", a.dataset.goCard === current)));
    const c = byId.get(current); if (!c) return;
    const card = document.getElementById(current), seq = seqs.get(current) || [];
    document.getElementById("pillImg").src = still(A[c.cover_asset_id]);
    document.getElementById("pillT").textContent = tTitle(c);
    document.getElementById("pillN").textContent = seq.length > 1 && card ? `${+card.dataset.i + 1}/${seq.length}` : "";
  }

  function applyChrome() {
    document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
    document.title = T().title;
    document.getElementById("h1").textContent = T().h1;
    document.getElementById("introText").textContent = T().intro;
    document.getElementById("count").textContent = T().count(works.length, totalImgs);
    document.getElementById("footText").textContent = T().footer;
    document.getElementById("lightbox").setAttribute("aria-label", T().viewer);
    document.getElementById("lbClose").setAttribute("aria-label", T().close);
    document.getElementById("lbPrev").setAttribute("aria-label", T().prev);
    document.getElementById("lbNext").setAttribute("aria-label", T().next);
    fab.setAttribute("aria-label", T().jump);
    const lb = document.getElementById("lang");
    lb.textContent = T().lang; lb.setAttribute("aria-label", T().langLabel);
  }

  // ---------- 作品 ----------
  const box = document.getElementById("cases");
  const seqs = new Map();
  function render() {
    seqs.clear();
    box.innerHTML = visible().map(c => {
      const seq = sequence(c); seqs.set(c.id, seq);
      const start = Math.max(0, seq.findIndex(s => s.a === c.cover_asset_id));
      const steps = seq.length > 1 ? seq : [];
      const inSeq = new Set(seq.map(s => s.a));
      const rest = allAssets(c).filter(x => !inSeq.has(x));
      const links = (c.links || []).map(l => `<a href="${esc(l)}" target="_blank" rel="noopener">${/github\.io/.test(l) ? T().demo : T().article}</a>`).join("");
      const role = tRole(c), s0 = seq[start] || { a: c.cover_asset_id, cap: "" };
      return `<article class="case" id="${c.id}" data-i="${start}">
        <figure class="stage" style="--ar:${ratio(A[s0.a])}" tabindex="0">
          <div class="lens">${layer(s0.a, s0.cap, false)}</div>
          <span class="sheen" aria-hidden="true"></span>
          <div class="ctl">
            ${steps.length ? `<button class="sbtn" data-go="-1" aria-label="${esc(T().prev)}"><svg><use href="#i-prev"/></svg></button><button class="sbtn" data-go="1" aria-label="${esc(T().next)}"><svg><use href="#i-next"/></svg></button>` : ""}
            <figcaption class="cap"></figcaption>
          </div>
        </figure>
        <div class="text">
          <h2>${esc(tTitle(c))}</h2>
          <p class="meta">${esc([year(c), tCat(c.category)].filter(Boolean).join(lang === "en" ? ", " : "，"))}</p>
          <div class="body">
            <p class="desc">${esc(tNote(c))}</p>
            ${role ? `<p class="role">${esc(T().role + role)}</p>` : ""}
            ${links ? `<p class="links">${links}</p>` : ""}
            ${steps.length ? `<p class="pipe-h">${T().process}</p><ol class="pipe">${steps.map((s, i) => `<li><button data-step="${i}" aria-current="${i === start}" title="${esc(s.tip)}"><span class="t"><img src="${esc(still(A[s.a]))}" alt="" loading="lazy"></span><span class="n">${esc(s.cap)}</span></button></li>`).join("")}</ol>` : ""}
            ${rest.length ? `<details class="more"><summary>${esc(T().rest(rest.length))}</summary><ol class="pipe">${rest.map(x => `<li><button data-extra="${x}"><span class="t"><img src="${esc(still(A[x]))}" alt="" loading="lazy"></span></button></li>`).join("")}</ol></details>` : ""}
          </div>
        </div>
      </article>`;
    }).join("");
    box.querySelectorAll(".case").forEach(updateCtl);
    observe();
  }
  // 换类别：旧内容淡出，新内容淡入
  function swapCases() {
    if (reduce) { render(); return; }
    const a = box.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(8px)" }], { duration: 160, easing: "ease-out", fill: "forwards" });
    a.onfinish = () => { render(); a.cancel(); box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, easing: "ease-out" }); };
  }

  function layer(id, cap, entering, dir) {
    const a = A[id]; if (!a) return "";
    const cls = entering ? "layer in" : "layer";
    const st = entering ? ` style="--dx:${(dir || 0) * 3}%"` : "";
    return a.kind === "video"
      ? `<img class="${cls}"${st} src="${esc(a.poster)}" alt="${esc(cap)}"><button class="play" data-play="${id}"><svg><use href="#i-play"/></svg>${esc(T().play)}</button>`
      : `<img class="${cls}"${st} src="${esc(a.preview)}" alt="${esc(cap)}">`;
  }

  function updateCtl(card) {
    const seq = seqs.get(card.id) || [], i = +card.dataset.i;
    const cap = card.querySelector(".cap"), s = seq[i];
    if (s) cap.innerHTML = seq.length > 1 ? `<b>${i + 1}/${seq.length}</b>${esc(s.cap)}` : esc(s.cap);
    const [p, n] = card.querySelectorAll(".sbtn");
    if (p) { p.disabled = i <= 0; n.disabled = i >= seq.length - 1; }
    card.querySelectorAll("[data-step]").forEach(b => b.setAttribute("aria-current", +b.dataset.step === i));
    if (card.id === current) markCurrent();
  }

  // 换图：按前进/后退方向轻推进来，旧图淡出，盒子跟着新比例变
  function show(card, id, cap, dir) {
    const st = card.querySelector(".stage"), lens = st.querySelector(".lens"), a = A[id]; if (!a) return;
    lens.querySelectorAll("video, .play").forEach(n => n.remove());
    st.style.cursor = "";
    st.style.setProperty("--ar", ratio(a));
    const old = [...lens.querySelectorAll(".layer")];
    lens.insertAdjacentHTML("afterbegin", layer(id, cap, true, dir));
    const img = lens.querySelector(".layer.in:not(.on)");
    const go = () => {
      requestAnimationFrame(() => img.classList.add("on"));
      old.forEach(o => { o.style.setProperty("--dx", `${-(dir || 0) * 2}%`); o.classList.add("out"); setTimeout(() => o.remove(), reduce ? 0 : 420); });
    };
    img.complete ? go() : (img.onload = img.onerror = go);
  }

  function step(card, to) {
    const seq = seqs.get(card.id) || [], from = +card.dataset.i;
    const i = Math.max(0, Math.min(seq.length - 1, to));
    if (i === from) return;
    card.dataset.i = i; show(card, seq[i].a, seq[i].cap, Math.sign(i - from)); updateCtl(card);
  }

  box.addEventListener("click", e => {
    const play = e.target.closest("[data-play]");
    if (play) {
      e.stopPropagation();
      const a = A[play.dataset.play], lens = play.closest(".lens");
      lens.innerHTML = `<video class="layer" src="${esc(a.preview)}" poster="${esc(a.poster)}" controls autoplay muted loop playsinline></video>`;
      play.closest(".stage").style.cursor = "default";
      return;
    }
    const card = e.target.closest(".case"); if (!card) return;
    const go = e.target.closest("[data-go]");
    if (go) { e.stopPropagation(); step(card, +card.dataset.i + +go.dataset.go); return; }
    const sb = e.target.closest("[data-step]");
    if (sb) {
      step(card, +sb.dataset.step);
      const st = card.querySelector(".stage");
      if (st.getBoundingClientRect().top < 110) st.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
      return;
    }
    const ex = e.target.closest("[data-extra]");
    if (ex) { openLightbox(card, null, ex.dataset.extra); return; }
    if (e.target.closest(".stage") && !card.querySelector("video")) openLightbox(card, +card.dataset.i);
  });

  box.addEventListener("keydown", e => {
    const st = e.target.closest(".stage"); if (!st || e.target !== st) return;
    const card = st.closest(".case");
    if (e.key === "ArrowRight") { e.preventDefault(); step(card, +card.dataset.i + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); step(card, +card.dataset.i - 1); }
    if (e.key === "Enter") openLightbox(card, +card.dataset.i);
  });

  // 手机：在大图上左右滑动翻步骤，像相册
  let sx = null, sy = 0;
  box.addEventListener("touchstart", e => { if (!e.target.closest(".stage")) return; sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  box.addEventListener("touchend", e => {
    if (sx == null) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
    const card = e.target.closest(".case"); if (!card) return;
    swallow = true; setTimeout(() => swallow = false, 400);
    step(card, +card.dataset.i + (dx < 0 ? 1 : -1));
  });
  let swallow = false;
  box.addEventListener("click", e => { if (swallow && e.target.closest(".stage")) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);

  // 鼠标在大图上：图微微转向鼠标，一道柔光跟着走（像拿灯照作品）
  if (fine && !reduce) {
    let raf = 0;
    box.addEventListener("pointermove", e => {
      const st = e.target.closest(".stage"); if (!st) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = st.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        st.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
        st.style.setProperty("--my", (py * 100).toFixed(1) + "%");
        st.style.setProperty("--ry", ((px - .5) * 3).toFixed(2) + "deg");
        st.style.setProperty("--rx", ((.5 - py) * 3).toFixed(2) + "deg");
      });
    });
    box.addEventListener("pointerout", e => {
      const st = e.target.closest(".stage"); if (!st || st.contains(e.relatedTarget)) return;
      st.style.setProperty("--rx", "0deg"); st.style.setProperty("--ry", "0deg");
    });
  }

  // ---------- 大图 ----------
  const lb = document.getElementById("lightbox"), lbMedia = document.getElementById("lbMedia");
  let lbList = [], lbI = 0;
  function openLightbox(card, i, extraId) {
    const c = byId.get(card.id), seq = seqs.get(card.id) || [];
    const inSeq = new Set(seq.map(s => s.a));
    lbList = [...seq, ...allAssets(c).filter(x => !inSeq.has(x)).map(x => ({ a: x, cap: "" }))];
    lbI = extraId ? lbList.findIndex(s => s.a === extraId) : i;
    if (lbI < 0) lbI = 0;
    lbShow(0); lb.showModal();
  }
  function lbShow(dir) {
    const s = lbList[lbI], a = A[s.a]; if (!a) return;
    lbMedia.innerHTML = a.kind === "video"
      ? `<video src="${esc(a.preview)}" poster="${esc(a.poster)}" controls autoplay muted loop playsinline></video>`
      : `<img src="${esc(a.preview)}" alt="${esc(s.cap)}" style="--dx:${dir * 4}%">`;
    document.getElementById("lbCap").textContent = `${lbI + 1}/${lbList.length}${s.cap ? "  " + s.cap : ""}`;
    document.getElementById("lbPrev").hidden = lbI <= 0;
    document.getElementById("lbNext").hidden = lbI >= lbList.length - 1;
  }
  const lbGo = d => { const n = lbI + d; if (n < 0 || n >= lbList.length) return; lbI = n; lbShow(d); };
  document.getElementById("lbPrev").addEventListener("click", e => { e.stopPropagation(); lbGo(-1); });
  document.getElementById("lbNext").addEventListener("click", e => { e.stopPropagation(); lbGo(1); });
  document.getElementById("lbClose").addEventListener("click", () => lb.close());
  lb.addEventListener("click", e => { if (e.target === lb || e.target === lbMedia) lb.close(); });
  lb.addEventListener("keydown", e => { if (e.key === "ArrowRight") lbGo(1); if (e.key === "ArrowLeft") lbGo(-1); });
  let tx = null;
  lbMedia.addEventListener("touchstart", e => { tx = e.touches[0].clientX; }, { passive: true });
  lbMedia.addEventListener("touchend", e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 40) lbGo(dx < 0 ? 1 : -1); tx = null; });
  lb.addEventListener("close", () => { lbMedia.innerHTML = ""; });

  // ---------- 背景借光 + 强调色跟作品走 ----------
  const bgEl = document.querySelector(".bg");
  let bgCur = "";
  function setAmbient(id) {
    if (id === bgCur) return; bgCur = id;
    const src = still(A[id]); if (!src) return;
    if (bg === "ambient") {
      const n = document.createElement("div"); n.className = "amb"; n.style.backgroundImage = `url("${src}")`;
      bgEl.append(n);
      requestAnimationFrame(() => requestAnimationFrame(() => n.classList.add("on")));
      [...bgEl.children].slice(0, -1).forEach(o => { o.classList.remove("on"); setTimeout(() => o.remove(), 1400); });
    }
    if (pal === "adaptive") accentFrom(src);
  }
  const accCache = new Map();
  function accentFrom(src) {
    const apply = c => document.body.style.setProperty("--acc", c);
    if (accCache.has(src)) return apply(accCache.get(src));
    const im = new Image(); im.src = src;
    im.onload = () => {
      const cv = document.createElement("canvas"); cv.width = cv.height = 24;
      const x = cv.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, 24, 24);
      const d = x.getImageData(0, 0, 24, 24).data; let best = null, bs = -1;
      for (let i = 0; i < d.length; i += 4) {
        const [h, s, l] = hsl(d[i], d[i + 1], d[i + 2]);
        const score = s * (1 - Math.abs(l - .5) * 1.6);
        if (score > bs) { bs = score; best = [h, s, l]; }
      }
      const h = best ? best[0] : 165, s = best ? Math.min(.55, Math.max(.28, best[1])) : .3;
      const c = `hsl(${Math.round(h)} ${Math.round(s * 100)}% 72%)`;
      accCache.set(src, c); apply(c);
    };
  }
  function hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    if (mx === mn) return [0, 0, l];
    const dd = mx - mn, s = l > .5 ? dd / (2 - mx - mn) : dd / (mx + mn);
    let h = mx === r ? (g - b) / dd + (g < b ? 6 : 0) : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4;
    return [h * 60, s, l];
  }

  // ---------- 滚动：作品第一次进入视野时揭开；记录当前作品 ----------
  let io = null, rv = null;
  function observe() {
    if (io) io.disconnect(); if (rv) rv.disconnect();
    io = new IntersectionObserver(es => es.forEach(en => {
      if (!en.isIntersecting) return;
      current = en.target.id; markCurrent(); setAmbient(byId.get(current).cover_asset_id);
    }), { rootMargin: "-45% 0px -45% 0px" });
    rv = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add("seen"); rv.unobserve(en.target); } }), { rootMargin: "0px 0px -12% 0px" });
    box.querySelectorAll(".case").forEach(c => { io.observe(c); reduce ? c.classList.add("seen") : rv.observe(c); });
    const first = box.querySelector(".case");
    if (first && !current) setAmbient(byId.get(first.id).cover_asset_id);
  }

  // 目录按钮外圈 = 阅读进度；滚过顶部索引后按钮才出现
  const prog = document.getElementById("prog");
  function onScroll() {
    const max = document.documentElement.scrollHeight - innerHeight;
    prog.style.strokeDashoffset = String(163.4 * (1 - (max > 0 ? scrollY / max : 0)));
    const past = idx.getBoundingClientRect().bottom < 0;
    document.body.classList.toggle("past-index", past);
    const y = scrollY;
    if (!past) document.body.classList.remove("bars-hidden");
    else if (y > lastY + 6) document.body.classList.add("bars-hidden");
    else if (y < lastY - 6) document.body.classList.remove("bars-hidden");
    if (Math.abs(y - lastY) > 6) lastY = y;
  }
  let lastY = scrollY;
  addEventListener("scroll", onScroll, { passive: true });

  document.getElementById("lang").addEventListener("click", () => {
    lang = lang === "en" ? "zh" : "en";
    localStorage.setItem("bj-lang", lang);
    const y = scrollY; applyChrome(); renderTabs(); renderIndex(); render(); renderNav();
    box.querySelectorAll(".case").forEach(c => c.classList.add("seen"));
    scrollTo(0, y);
  });

  applyChrome(); renderTabs(); renderIndex(); render(); renderNav(); onScroll();
  if (location.hash.length > 1) { const el = document.getElementById(location.hash.slice(1)); if (el) { el.classList.add("seen"); el.scrollIntoView(); } }
})();

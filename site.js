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

  const params = new URLSearchParams(location.search);
  let lang = params.get("lang") || localStorage.getItem("bj-lang") || "en";
  if (!I.ui[lang]) lang = "en";
  const T = () => I.ui[lang];

  // 背景方案：?bg=studio|ambient|grid，默认 ambient（2026-12-11 BJ 选定）
  const BGS = ["studio", "ambient", "grid"];
  let bg = params.get("bg") || "ambient";
  if (!BGS.includes(bg)) bg = "ambient";
  document.body.dataset.bg = bg;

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

  // 每件作品的步骤序列：过程步骤在前，定稿（若不在步骤里）放最后
  function sequence(c) {
    const ms = (c.milestones || []).filter(m => m.asset_ids && m.asset_ids.length && A[m.asset_ids[0]]);
    const seq = ms.map(m => { const [st, out] = tStep(c, m); return { a: m.asset_ids[0], cap: st, tip: out }; });
    if (A[c.cover_asset_id] && !seq.some(s => s.a === c.cover_asset_id)) seq.push({ a: c.cover_asset_id, cap: T().final, tip: "" });
    return seq;
  }
  const ratio = a => { if (!a || !a.width || !a.height) return "4/3"; const r = Math.min(1.8, Math.max(0.68, a.width / a.height)); return r.toFixed(3); };

  const cats = ["*", ...new Set(works.map(c => c.category).filter(Boolean))];
  let cat = "*";
  const tabs = document.getElementById("tabs");
  tabs.addEventListener("click", e => {
    const b = e.target.closest("[data-cat]"); if (!b) return;
    cat = b.dataset.cat; renderTabs(); render(); renderIndex();
    const y = document.getElementById("cases").getBoundingClientRect().top + scrollY - 120;
    if (scrollY > y) scrollTo({ top: y, behavior: reduce ? "auto" : "smooth" });
  });
  function renderTabs() {
    tabs.innerHTML = cats.map(k => `<button aria-pressed="${k === cat}" data-cat="${esc(k)}">${esc(k === "*" ? T().all : tCat(k))}</button>`).join("");
  }

  const idx = document.getElementById("index");
  function renderIndex() {
    idx.setAttribute("aria-label", T().jump);
    idx.innerHTML = works.map(c => `<a href="#${c.id}" ${cat !== "*" && c.category !== cat ? "hidden" : ""}><span class="t"><img src="${esc(still(A[c.cover_asset_id]))}" alt="" loading="lazy"></span><span class="nm">${esc(tTitle(c))}</span></a>`).join("");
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
    const lb = document.getElementById("lang");
    lb.textContent = T().lang; lb.setAttribute("aria-label", T().langLabel);
  }

  const box = document.getElementById("cases");
  const seqs = new Map();
  function render() {
    seqs.clear();
    box.innerHTML = works.filter(c => cat === "*" || c.category === cat).map(c => {
      const seq = sequence(c); seqs.set(c.id, seq);
      const start = Math.max(0, seq.findIndex(s => s.a === c.cover_asset_id));
      const steps = seq.length > 1 ? seq : [];
      const inSeq = new Set(seq.map(s => s.a));
      const rest = allAssets(c).filter(x => !inSeq.has(x));
      const links = (c.links || []).map(l => `<a href="${esc(l)}" target="_blank" rel="noopener">${/github\.io/.test(l) ? T().demo : T().article}</a>`).join("");
      const role = tRole(c);
      return `<article class="case" id="${c.id}" data-i="${start}">
        <figure class="stage" style="--ar:${ratio(A[seq[start] ? seq[start].a : c.cover_asset_id])}" tabindex="0">
          ${layer(seq[start] ? seq[start].a : c.cover_asset_id, seq[start] ? seq[start].cap : "", false)}
          <div class="ctl">
            ${steps.length ? `<button class="sbtn" data-go="-1" aria-label="${esc(T().prev)}"><svg><use href="#i-prev"/></svg></button><button class="sbtn" data-go="1" aria-label="${esc(T().next)}"><svg><use href="#i-next"/></svg></button>` : ""}
            <figcaption class="cap"></figcaption>
          </div>
        </figure>
        <div class="text">
          <h2>${esc(tTitle(c))}</h2>
          <p class="meta">${esc([year(c), tCat(c.category)].filter(Boolean).join(lang === "en" ? ", " : "，"))}</p>
          <p class="desc">${esc(tNote(c))}</p>
          ${role ? `<p class="role">${esc(T().role + role)}</p>` : ""}
          ${links ? `<p class="links">${links}</p>` : ""}
          ${steps.length ? `<p class="pipe-h">${T().process}</p><ol class="pipe">${steps.map((s, i) => `<li><button data-step="${i}" aria-current="${i === start}" title="${esc(s.tip)}"><span class="t"><img src="${esc(still(A[s.a]))}" alt="" loading="lazy"></span><span class="n">${esc(s.cap)}</span></button></li>`).join("")}</ol>` : ""}
          ${rest.length ? `<details class="more"><summary>${esc(T().rest(rest.length))}</summary><ol class="pipe">${rest.map(x => `<li><button data-extra="${x}"><span class="t"><img src="${esc(still(A[x]))}" alt="" loading="lazy"></span></button></li>`).join("")}</ol></details>` : ""}
        </div>
      </article>`;
    }).join("");
    box.querySelectorAll(".case").forEach(updateCtl);
    observeAmbient();
  }

  function layer(id, cap, entering) {
    const a = A[id]; if (!a) return "";
    const cls = entering ? "layer in" : "layer";
    return a.kind === "video"
      ? `<img class="${cls}" src="${esc(a.poster)}" alt="${esc(cap)}" data-a="${id}"><button class="play" data-play="${id}"><svg><use href="#i-play"/></svg>${esc(T().play)}</button>`
      : `<img class="${cls}" src="${esc(a.preview)}" alt="${esc(cap)}" data-a="${id}">`;
  }

  function updateCtl(card) {
    const seq = seqs.get(card.id) || [], i = +card.dataset.i;
    const cap = card.querySelector(".cap"), s = seq[i];
    if (s) cap.innerHTML = seq.length > 1 ? `<b>${i + 1}/${seq.length}</b>${esc(s.cap)}` : esc(s.cap);
    const [p, n] = card.querySelectorAll(".sbtn");
    if (p) { p.disabled = i <= 0; n.disabled = i >= seq.length - 1; }
    card.querySelectorAll("[data-step]").forEach(b => b.setAttribute("aria-current", +b.dataset.step === i));
  }

  // 换图：新图模糊淡入，旧图淡出，盒子按新图比例过渡
  function show(card, id, cap) {
    const st = card.querySelector(".stage"), a = A[id]; if (!a) return;
    st.querySelectorAll("video, .play").forEach(n => n.remove());
    st.style.cursor = "";
    st.style.setProperty("--ar", ratio(a));
    const old = [...st.querySelectorAll(".layer")];
    st.insertAdjacentHTML("afterbegin", layer(id, cap, true));
    const img = st.querySelector(".layer.in:not(.on)");
    const go = () => {
      requestAnimationFrame(() => img.classList.add("on"));
      old.forEach(o => { o.classList.add("out"); setTimeout(() => o.remove(), reduce ? 0 : 450); });
    };
    img.complete ? go() : (img.onload = img.onerror = go);
    const play = st.querySelector(".play"); if (play) st.querySelector(".ctl").before(play);
  }

  function step(card, to) {
    const seq = seqs.get(card.id) || [];
    const i = Math.max(0, Math.min(seq.length - 1, to));
    if (i === +card.dataset.i && card.querySelector(".layer")) return;
    card.dataset.i = i; show(card, seq[i].a, seq[i].cap); updateCtl(card);
  }

  box.addEventListener("click", e => {
    const play = e.target.closest("[data-play]");
    if (play) {
      e.stopPropagation();
      const a = A[play.dataset.play], st = play.closest(".stage");
      st.querySelectorAll(".layer, .play").forEach(n => n.remove());
      st.insertAdjacentHTML("afterbegin", `<video class="layer" src="${esc(a.preview)}" poster="${esc(a.poster)}" controls autoplay muted loop playsinline></video>`);
      st.style.cursor = "default";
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

  // 键盘：大图获得焦点时左右键切步骤，回车看大图
  box.addEventListener("keydown", e => {
    const st = e.target.closest(".stage"); if (!st || e.target !== st) return;
    const card = st.closest(".case");
    if (e.key === "ArrowRight") { e.preventDefault(); step(card, +card.dataset.i + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); step(card, +card.dataset.i - 1); }
    if (e.key === "Enter") openLightbox(card, +card.dataset.i);
  });

  // 大图：同一作品内前后翻，键盘、滑动都能翻
  const lb = document.getElementById("lightbox"), lbMedia = document.getElementById("lbMedia");
  let lbList = [], lbI = 0;
  function openLightbox(card, i, extraId) {
    const c = byId.get(card.id), seq = seqs.get(card.id) || [];
    const inSeq = new Set(seq.map(s => s.a));
    lbList = [...seq, ...allAssets(c).filter(x => !inSeq.has(x)).map(x => ({ a: x, cap: "" }))];
    lbI = extraId ? lbList.findIndex(s => s.a === extraId) : i;
    if (lbI < 0) lbI = 0;
    lbShow(); lb.showModal();
  }
  function lbShow() {
    const s = lbList[lbI], a = A[s.a]; if (!a) return;
    lbMedia.innerHTML = a.kind === "video"
      ? `<video src="${esc(a.preview)}" poster="${esc(a.poster)}" controls autoplay muted loop playsinline></video>`
      : `<img src="${esc(a.preview)}" alt="${esc(s.cap)}">`;
    document.getElementById("lbCap").textContent = `${lbI + 1}/${lbList.length}${s.cap ? "  " + s.cap : ""}`;
    document.getElementById("lbPrev").hidden = lbI <= 0;
    document.getElementById("lbNext").hidden = lbI >= lbList.length - 1;
  }
  const lbGo = d => { const n = lbI + d; if (n < 0 || n >= lbList.length) return; lbI = n; lbShow(); };
  document.getElementById("lbPrev").addEventListener("click", e => { e.stopPropagation(); lbGo(-1); });
  document.getElementById("lbNext").addEventListener("click", e => { e.stopPropagation(); lbGo(1); });
  document.getElementById("lbClose").addEventListener("click", () => lb.close());
  lb.addEventListener("click", e => { if (e.target === lb || e.target === lbMedia) lb.close(); });
  lb.addEventListener("keydown", e => { if (e.key === "ArrowRight") lbGo(1); if (e.key === "ArrowLeft") lbGo(-1); });
  let tx = null;
  lbMedia.addEventListener("touchstart", e => { tx = e.touches[0].clientX; }, { passive: true });
  lbMedia.addEventListener("touchend", e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 40) lbGo(dx < 0 ? 1 : -1); tx = null; });
  lb.addEventListener("close", () => { lbMedia.innerHTML = ""; });

  // 作品借光背景：当前看到的作品定稿图，大幅模糊后铺在背后
  const bgEl = document.querySelector(".bg");
  let io = null, bgCur = "";
  function setAmbient(id) {
    if (bg !== "ambient" || id === bgCur) return; bgCur = id;
    const src = still(A[id]); if (!src) return;
    const n = document.createElement("div"); n.className = "amb"; n.style.backgroundImage = `url("${src}")`;
    bgEl.append(n);
    requestAnimationFrame(() => requestAnimationFrame(() => n.classList.add("on")));
    [...bgEl.children].slice(0, -1).forEach(o => { o.classList.remove("on"); setTimeout(() => o.remove(), 1400); });
  }
  function observeAmbient() {
    if (bg !== "ambient") return;
    if (io) io.disconnect();
    io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) setAmbient(byId.get(en.target.id).cover_asset_id); }), { rootMargin: "-45% 0px -45% 0px" });
    box.querySelectorAll(".case").forEach(c => io.observe(c));
    const first = box.querySelector(".case"); if (first) setAmbient(byId.get(first.id).cover_asset_id);
  }

  document.getElementById("lang").addEventListener("click", () => {
    lang = lang === "en" ? "zh" : "en";
    localStorage.setItem("bj-lang", lang);
    const y = scrollY; applyChrome(); renderTabs(); renderIndex(); render(); scrollTo(0, y);
  });

  applyChrome(); renderTabs(); renderIndex(); render();
  if (location.hash.length > 1) { const el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); }
})();

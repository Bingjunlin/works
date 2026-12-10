(() => {
  const D = window.COLLECTION, A = D.assets, I = window.I18N;
  const byId = new Map(D.cards.map(c => [c.id, c]));
  const order = (D.featured_ids && D.featured_ids.length ? D.featured_ids : D.cards.map(c => c.id));
  const works = [...new Set([...order, ...D.cards.map(c => c.id)])].map(id => byId.get(id)).filter(c => c && !c.nested_only);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const still = a => a ? (a.kind === "video" ? a.poster : a.preview) : "";
  const year = c => (c.completed_date || "").slice(0, 4);
  const stepZh = t => String(t || "").replace(/^\s*\d+\s*·\s*/, "");

  const params = new URLSearchParams(location.search);
  let lang = params.get("lang") || localStorage.getItem("bj-lang") || "en";
  if (!I.ui[lang]) lang = "en";
  const T = () => I.ui[lang];

  // 按语言取文字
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

  const cats = ["*", ...new Set(works.map(c => c.category).filter(Boolean))];
  let cat = "*";
  const tabs = document.getElementById("tabs");
  tabs.addEventListener("click", e => {
    const b = e.target.closest("[data-cat]"); if (!b) return;
    cat = b.dataset.cat; renderTabs(); render();
  });
  function renderTabs() {
    tabs.innerHTML = cats.map(k => `<button aria-pressed="${k === cat}" data-cat="${esc(k)}">${esc(k === "*" ? T().all : tCat(k))}</button>`).join("");
  }

  function applyChrome() {
    document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
    document.title = T().title;
    document.getElementById("h1").textContent = T().h1;
    document.getElementById("introText").textContent = T().intro;
    document.getElementById("count").innerHTML = T().count(works.length, totalImgs);
    document.getElementById("footText").textContent = T().footer;
    document.getElementById("lbClose").textContent = T().close;
    const lb = document.getElementById("lang");
    lb.textContent = T().lang; lb.setAttribute("aria-label", T().langLabel);
  }

  const box = document.getElementById("cases");
  function render() {
    box.innerHTML = works.filter(c => cat === "*" || c.category === cat).map(c => {
      const ms = (c.milestones || []).filter(m => m.asset_ids && m.asset_ids.length);
      const inSteps = new Set(ms.map(m => m.asset_ids[0]));
      const rest = allAssets(c).filter(x => !inSteps.has(x) && x !== c.cover_asset_id);
      const links = (c.links || []).map(l => `<a href="${esc(l)}" target="_blank" rel="noopener">${/github\.io/.test(l) ? T().demo : T().article}</a>`).join("");
      const role = tRole(c);
      return `<article class="case" id="${c.id}">
        <figure class="stage" data-a="${c.cover_asset_id}">${stageInner(c.cover_asset_id, T().final)}</figure>
        <div class="text">
          <h2>${esc(tTitle(c))}</h2>
          <p class="meta">${esc([year(c), tCat(c.category)].filter(Boolean).join(lang === "en" ? ", " : "，"))}</p>
          <p class="desc">${esc(tNote(c))}</p>
          ${role ? `<p class="role">${esc(T().role + role)}</p>` : ""}
          ${links ? `<p class="links">${links}</p>` : ""}
          ${ms.length ? `<p class="pipe-h">${T().process}</p><ol class="pipe">${ms.map(m => { const [st, out] = tStep(c, m); return `<li><button data-cap="${esc(st)}" data-a="${m.asset_ids[0]}" aria-current="${m.asset_ids[0] === c.cover_asset_id}" title="${esc(out)}"><span class="t"><img src="${esc(still(A[m.asset_ids[0]]))}" alt="" loading="lazy"></span><span class="n">${esc(st)}</span></button></li>`; }).join("")}</ol>` : ""}
          ${rest.length ? `<details class="more"><summary>${esc(T().rest(rest.length))}</summary><ol class="pipe">${rest.map(x => `<li><button data-a="${x}"><span class="t"><img src="${esc(still(A[x]))}" alt="" loading="lazy"></span></button></li>`).join("")}</ol></details>` : ""}
        </div>
      </article>`;
    }).join("");
  }

  function stageInner(id, capText) {
    const a = A[id]; if (!a) return "";
    const cap = capText ? `<figcaption>${esc(capText)}</figcaption>` : "";
    return a.kind === "video"
      ? `<img src="${esc(a.poster)}" alt="${esc(capText || "")}"><button class="play" data-play="${id}">${T().play}</button>${cap}`
      : `<img src="${esc(a.preview)}" alt="${esc(capText || "")}">${cap}`;
  }

  box.addEventListener("click", e => {
    const play = e.target.closest("[data-play]");
    if (play) {
      e.stopPropagation();
      const a = A[play.dataset.play], st = play.closest(".stage");
      st.innerHTML = `<video src="${esc(a.preview)}" poster="${esc(a.poster)}" controls autoplay muted loop playsinline></video>`;
      st.style.cursor = "default";
      return;
    }
    const step = e.target.closest(".pipe [data-a]");
    if (step) {
      const card = step.closest(".case"), st = card.querySelector(".stage");
      card.querySelectorAll(".pipe [data-a]").forEach(b => b.setAttribute("aria-current", b === step));
      st.dataset.a = step.dataset.a; st.dataset.cap = step.dataset.cap || ""; st.style.cursor = "";
      st.innerHTML = stageInner(step.dataset.a, step.dataset.cap || "");
      if (st.getBoundingClientRect().top < 56) st.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const st = e.target.closest(".stage");
    if (st && !st.querySelector("video")) openLightbox(st.dataset.a, st.dataset.cap || T().final);
  });

  const lb = document.getElementById("lightbox"), lbMedia = document.getElementById("lbMedia");
  function openLightbox(id, capText) {
    const a = A[id]; if (!a) return;
    lbMedia.innerHTML = a.kind === "video"
      ? `<video src="${esc(a.preview)}" poster="${esc(a.poster)}" controls autoplay muted loop playsinline></video>`
      : `<img src="${esc(a.preview)}" alt="${esc(capText)}">`;
    document.getElementById("lbCap").textContent = capText;
    lb.showModal();
  }
  document.getElementById("lbClose").addEventListener("click", () => lb.close());
  lb.addEventListener("click", e => { if (e.target === lb || e.target.closest(".lb-media")) lb.close(); });
  lb.addEventListener("close", () => { lbMedia.innerHTML = ""; });

  document.getElementById("lang").addEventListener("click", () => {
    lang = lang === "en" ? "zh" : "en";
    localStorage.setItem("bj-lang", lang);
    const y = scrollY; applyChrome(); renderTabs(); render(); scrollTo(0, y);
  });

  applyChrome(); renderTabs(); render();
  if (location.hash.length > 1) { const el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); }
})();

(() => {
  const D = window.COLLECTION, A = D.assets;
  const byId = new Map(D.cards.map(c => [c.id, c]));
  const order = (D.featured_ids && D.featured_ids.length ? D.featured_ids : D.cards.map(c => c.id));
  const works = [...new Set([...order, ...D.cards.map(c => c.id)])].map(id => byId.get(id)).filter(c => c && !c.nested_only);
  const esc = s => String(s ?? "").replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const still = a => a ? (a.kind === "video" ? a.poster : a.preview) : "";
  const year = c => (c.completed_date || "").slice(0, 4);
  const stepName = t => String(t || "").replace(/^\s*\d+\s*·\s*/, "");
  const labelOf = a => String(a.label || "").replace(/_/g, " ");

  const totalImgs = works.reduce((n, c) => n + allAssets(c).length, 0);
  document.getElementById("count").innerHTML = `<b>${works.length}</b>件作品，${totalImgs} 张过程图`;

  function allAssets(c) {
    const kids = (c.component_ids || []).map(x => byId.get(x)).filter(Boolean);
    return [...c.assets, ...kids.flatMap(k => k.assets)].filter((x, i, s) => A[x] && s.indexOf(x) === i);
  }

  // 类别
  const cats = ["全部", ...new Set(works.map(c => c.category).filter(Boolean))];
  let cat = "全部";
  const tabs = document.getElementById("tabs");
  tabs.innerHTML = cats.map(c => `<button aria-pressed="${c === cat}" data-cat="${esc(c)}">${esc(c)}</button>`).join("");
  tabs.addEventListener("click", e => {
    const b = e.target.closest("[data-cat]"); if (!b) return;
    cat = b.dataset.cat;
    tabs.querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", x === b));
    render();
  });

  const box = document.getElementById("cases");
  function render() {
    box.innerHTML = works.filter(c => cat === "全部" || c.category === cat).map(c => {
      const ms = (c.milestones || []).filter(m => m.asset_ids && m.asset_ids.length);
      const inSteps = new Set(ms.map(m => m.asset_ids[0]));
      const rest = allAssets(c).filter(x => !inSteps.has(x) && x !== c.cover_asset_id);
      const links = (c.links || []).map(l => `<a href="${esc(l)}" target="_blank" rel="noopener">${/github\.io/.test(l) ? "打开互动演示" : "查看公开文章"}</a>`).join("");
      return `<article class="case" id="${c.id}">
        <figure class="stage" data-a="${c.cover_asset_id}">${stageInner(c.cover_asset_id, "定稿")}</figure>
        <div class="text">
          <h2>${esc(c.title)}</h2>
          <p class="meta">${esc([year(c), c.category].filter(Boolean).join("，"))}</p>
          <p class="desc">${esc(c.note || "")}</p>
          ${c.role ? `<p class="role">负责：${esc(c.role)}</p>` : ""}
          ${links ? `<p class="links">${links}</p>` : ""}
          ${ms.length ? `<p class="pipe-h">制作过程</p><ol class="pipe">${ms.map(m => `<li><button data-cap="${esc(stepName(m.title))}" data-a="${m.asset_ids[0]}" aria-current="${m.asset_ids[0] === c.cover_asset_id}" title="${esc(m.outcome || "")}"><span class="t"><img src="${esc(still(A[m.asset_ids[0]]))}" alt="" loading="lazy"></span><span class="n">${esc(stepName(m.title))}</span></button></li>`).join("")}</ol>` : ""}
          ${rest.length ? `<details class="more"><summary>其余 ${rest.length} 张图</summary><ol class="pipe">${rest.map(x => `<li><button data-a="${x}"><span class="t"><img src="${esc(still(A[x]))}" alt="" loading="lazy"></span></button></li>`).join("")}</ol></details>` : ""}
        </div>
      </article>`;
    }).join("");
  }

  function stageInner(id, capText) {
    const a = A[id]; if (!a) return "";
    const cap = capText ? `<figcaption>${esc(capText)}</figcaption>` : "";
    return a.kind === "video"
      ? `<img src="${esc(a.poster)}" alt="${esc(labelOf(a))}"><button class="play" data-play="${id}">播放视频</button>${cap}`
      : `<img src="${esc(a.preview)}" alt="${esc(labelOf(a))}">${cap}`;
  }

  // 点过程图：在左侧大图位置切换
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
      st.dataset.a = step.dataset.a; st.style.cursor = "";
      st.innerHTML = stageInner(step.dataset.a, step.dataset.cap || "");
      if (st.getBoundingClientRect().top < 56) st.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    const st = e.target.closest(".stage");
    if (st && !st.querySelector("video")) openLightbox(st.dataset.a);
  });

  // 大图
  const lb = document.getElementById("lightbox"), lbMedia = document.getElementById("lbMedia");
  function openLightbox(id) {
    const a = A[id]; if (!a) return;
    lbMedia.innerHTML = a.kind === "video"
      ? `<video src="${esc(a.preview)}" poster="${esc(a.poster)}" controls autoplay muted loop playsinline></video>`
      : `<img src="${esc(a.preview)}" alt="${esc(labelOf(a))}">`;
    document.getElementById("lbCap").textContent = labelOf(a);
    lb.showModal();
  }
  document.getElementById("lbClose").addEventListener("click", () => lb.close());
  lb.addEventListener("click", e => { if (e.target === lb || e.target.closest(".lb-media")) lb.close(); });
  lb.addEventListener("close", () => { lbMedia.innerHTML = ""; });

  render();
  if (location.hash.length > 1) { const el = document.getElementById(location.hash.slice(1)); if (el) el.scrollIntoView(); }
})();

// games.json 레지스트리를 읽어 갤러리를 그린다.
// 카드 클릭 → 메타데이터 상세 모달, "플레이하기" → 게임 페이지로 이동.

const grid = document.getElementById("game-grid");
const filtersEl = document.getElementById("filters");

let games = [];
let activeTag = null;

async function loadGames() {
  try {
    const res = await fetch("games/games.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    games = (data.games || []).slice().sort((a, b) =>
      (b.createdAt || "").localeCompare(a.createdAt || "")
    );
    renderFilters();
    renderGrid();
  } catch (e) {
    if (location.protocol === "file:") {
      grid.innerHTML = `
        <p class="loading">
          파일을 직접 열면 브라우저 보안(policy) 때문에 <code>games.json</code>을 읽어올 수 없어요.<br>
          로컬 서버로 실행해 주세요 👇
        </p>
        <pre class="loading" style="background:#11131f;border:1px solid #3b4066;border-radius:8px;padding:12px 16px;text-align:left;">
cd ${decodeURIComponent(location.pathname.slice(0, location.pathname.length - "index.html".length))}
python -m http.server 8000
→ http://localhost:8000</pre>`;
    } else {
      grid.innerHTML = `<p class="loading">레지스트리를 불러오지 못했어요. (games/games.json)<br><small>${e.message}</small></p>`;
    }
  }
}

function allTags() {
  const set = new Set();
  games.forEach((g) => (g.tags || []).forEach((t) => set.add(t)));
  return [...set].sort();
}

function renderFilters() {
  const tags = allTags();
  filtersEl.innerHTML = "";
  if (tags.length < 2) return;
  const mk = (label, tag) => {
    const b = document.createElement("button");
    b.textContent = label;
    b.className = activeTag === tag ? "active" : "";
    b.onclick = () => {
      activeTag = tag;
      renderFilters();
      renderGrid();
    };
    filtersEl.appendChild(b);
  };
  mk("전체", null);
  tags.forEach((t) => mk(t, t));
}

function renderGrid() {
  const list = activeTag
    ? games.filter((g) => (g.tags || []).includes(activeTag))
    : games;

  grid.innerHTML = "";
  if (list.length === 0) {
    grid.innerHTML = `<p class="loading">아직 게임이 없어요. 첫 게임이 기대된다 ✨</p>`;
    return;
  }

  for (const g of list) {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      ${g.cover
        ? `<img class="cover" src="${g.cover}" alt="${esc(g.title)} 표지" loading="lazy" />`
        : `<div class="cover"></div>`}
      <div class="body">
        <h2>${esc(g.title)}</h2>
        <p class="desc">${esc(g.description || "")}</p>
        <div class="tags">${(g.tags || []).map((t) => `<span>${esc(t)}</span>`).join("")}</div>
        <div class="meta-line">
          🤖 ${esc(g.production?.model || "미기재")} · ⏱️ ${esc(g.production?.timeSpent || "?")}
        </div>
      </div>`;
    card.addEventListener("click", () => openDialog(g));
    grid.appendChild(card);
  }
}

function openDialog(g) {
  const p = g.production || {};
  const dlg = document.createElement("dialog");
  dlg.innerHTML = `
    <div class="dialog-inner">
      <h2>${esc(g.title)}</h2>
      <p class="desc" style="color:var(--muted)">${esc(g.description || "")}</p>
      <table class="meta-table">
        <tr><th>사용 모델</th><td>${esc(p.model || "미기재")}</td></tr>
        ${p.baseModel ? `<tr><th>기반 모델</th><td>${esc(p.baseModel)}</td></tr>` : ""}
        <tr>
          <th>플러그인 · 스킬</th>
          <td>${
            (p.plugins && p.plugins.length)
              ? `<div class="chips">${p.plugins.map((x) => `<span>${esc(x)}</span>`).join("")}</div>`
              : "미기재"
          }</td>
        </tr>
        <tr><th>소요 시간</th><td>${esc(p.timeSpent || "미기재")}</td></tr>
        <tr><th>제작일</th><td>${esc(g.createdAt || "미기재")}</td></tr>
        ${p.notes ? `<tr><th>메모</th><td>${esc(p.notes)}</td></tr>` : ""}
      </table>
      <div class="dialog-actions">
        <button class="close" type="button">닫기</button>
        <a class="play" href="${g.url || "#"}" ${g.url ? "" : 'aria-disabled="true"'}>플레이하기 ▶</a>
      </div>
    </div>`;
  dlg.querySelector(".close").onclick = () => dlg.close();
  document.body.appendChild(dlg);
  dlg.showModal();
  dlg.addEventListener("close", () => dlg.remove());
}

function esc(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

loadGames();
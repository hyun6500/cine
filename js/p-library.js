FILEV.library = "3.00";
/* =====================================================================
   p-library.js - 보관함
   본 작품(거르기, 정렬, 보기 방식)과 볼 작품, 묶어 보기로 가는 문
   ===================================================================== */
const LIB_SORT = { recent: "최근에 본 순", old: "오래전에 본 순", rate: "별점 높은 순", count: "많이 본 순", release: "최근 나온 순", older: "옛날에 나온 순", vote: "TMDB 평점 순", long: "긴 순", title: "제목 순" };
const LIB_RATE = [["5", "5점"], ["4.5", "4.5점 이상"], ["4", "4점 이상"], ["3.5", "3.5점 이상"], ["3", "3점 이상"], ["low", "3점 아래"], ["none", "별점 없음"]];
const LIB_KEYS = ["med", "plat", "cat", "year", "rate", "genre", "nation", "decade", "nflx", "re", "drop", "q"];
const decadeOf = w => w.year ? Math.floor(+w.year / 10) * 10 : null;
const libTabs = on => h`<div class="wrap tabs2">${seg([["lib", "본 작품"], ["wish", "볼 작품", S.wish.length || null], ["by", "묶어 보기"]], on, "tab")}</div>`;
const libTabGo = b => go("#/" + b.dataset.v, { replace: true });

function libFilter(q){
  let l = q.drop ? allWorks().filter(w => w.rows.some(r => r.status === "중도포기")) : seenWorks();
  const has = (f, v) => l = l.filter(w => f(w, v));
  if (q.med) has((w, v) => w.meds.includes(v), q.med);
  if (q.plat) has((w, v) => w.views.some(r => r.venue.brand === v || r.plat === v), q.plat);
  if (q.cat) has((w, v) => w.views.some(r => r.cat === v), q.cat);
  if (q.year) has((w, v) => v === "none" ? w.views.some(r => r.undated) : w.views.some(r => String(r.y) === v), q.year);
  if (q.rate) has((w, v) => v === "none" ? w.rate == null : w.rate != null && (v === "low" ? w.rate < 3 : v === "5" ? w.rate === 5 : w.rate >= +v), q.rate);
  if (q.genre) has((w, v) => w.genres.includes(v), q.genre);
  if (q.nation) has((w, v) => w.nations.includes(v), q.nation);
  if (q.decade) has((w, v) => String(decadeOf(w)) === v, q.decade);
  if (q.nflx) has((w, v) => w.nflx === v, q.nflx);
  if (q.re) has(w => w.seen > 1);
  if (q.q){ const s = q.q.toLowerCase(), c = isCho(q.q); has(w => w.find.includes(s) || w.dirs.concat(w.cast).some(p => p.name.toLowerCase().includes(s)) || (c && w.cho.includes(q.q))); }
  const S1 = { recent: byDesc(w => w.last || "0"), old: byAsc(w => w.first || "9"), rate: (a, b) => (b.rate ?? -1) - (a.rate ?? -1) || (a.last < b.last ? 1 : -1), count: (a, b) => b.seen - a.seen || (a.last < b.last ? 1 : -1),
    release: byDesc(w => w.released || w.year || "0"), older: byAsc(w => w.released || w.year || "9999"), vote: (a, b) => (b.votes > 200 ? b.vote : 0) - (a.votes > 200 ? a.vote : 0), long: (a, b) => b.runtime - a.runtime, title: (a, b) => a.title.localeCompare(b.title, "ko") };
  return l.sort(S1[q.sort] || S1.recent);
}
const LIB_NAME = { med: v => ({ th: "극장", ott: "집", etc: "그 밖" })[v], plat: v => v, cat: v => v, year: v => v === "none" ? "날짜 모름" : v + "년에 봄", rate: v => (LIB_RATE.find(x => x[0] === v) || [])[1], genre: v => v, nation: v => v, decade: v => v + "년대 작품", nflx: v => "넷플릭스 " + v, re: () => "여러 번 봄", drop: () => "보다 만 것", q: v => `'${v}'` };

route("lib", { tab: "lib", title: "보관함", render(el, p){
  const q = p.q, view = pref.get("libView", "grid"), list = libFilter(q), on = LIB_KEYS.filter(k => q[k]);
  const hash = o => { const x = { ...q, ...o }; Object.keys(x).forEach(k => { if (!x[k]) delete x[k]; }); const s = new URLSearchParams(x).toString(); return "#/lib" + (s ? "?" + s : ""); };
  const set = o => { setHash(p, hash(o)); p.st.n = 0; paint(p); };
  const hrs = list.reduce((a, w) => a + w.views.reduce((b, r) => b + minsOf(r), 0), 0);
  put(el, h`${head({ title: "보관함" })}${libTabs("lib")}
    <div class="bar"><div class="wrap bar-in">
      <button class="tb" data-a="filter">${ic("filter")}거르기${on.length ? h` <i>${on.length}</i>` : ""}</button>
      ${choose(Object.entries(LIB_SORT), q.sort || "recent", "data-sort", "정렬")}
      <button class="ib r" data-a="view" aria-label="보기 방식 바꾸기">${ic(view === "list" ? "grid" : "list")}</button></div></div>
    <div class="wrap">
      ${on.length ? h`<div class="tags">${on.map(k => h`<button class="tag" data-a="off" data-v="${k}">${LIB_NAME[k](q[k])}${ic("close")}</button>`)}${on.length > 1 ? h`<button class="tb" data-a="clear">모두 풀기</button>` : ""}</div>` : ""}
      <p class="count">${num(list.length)}편${hrs ? `, ${num(Math.round(hrs / 60))}시간` : ""}</p>
      ${list.length ? h`<div class="${view === "list" ? "rows" : "wall"}" data-list></div><div data-end></div>` : empty("조건에 맞는 작품이 없습니다", "거르기를 하나 풀어 보세요")}
    </div>`);
  const box = $("[data-list]", el), end = $("[data-end]", el);
  const add = () => {
    const n = p.st.n || 0, more = list.slice(n, n + 90);
    box.insertAdjacentHTML("beforeend", more.map(w => String(view === "list" ? workRow(w) : tile(w, { over: raw(`<i class="edge ${w.meds[0] || "etc"}"></i>`) }))).join(""));
    p.st.n = n + more.length;
    if (p.st.n < list.length) p.off = whenSeen(end, add, "1200px");
  };
  if (box){ const want = p.st.n || 0; p.st.n = 0; do add(); while (p.st.n < want); }
  $("[data-sort]", el).onchange = e => set({ sort: e.target.value === "recent" ? "" : e.target.value });
  acts(el, {
    tab: libTabGo, off: b => set({ [b.dataset.v]: "" }), clear: () => set(Object.fromEntries(LIB_KEYS.map(k => [k, ""]))),
    view: () => { pref.set("libView", view === "list" ? "grid" : "list"); paint(p); }, filter: () => libSheet(q, set), edit: b => editNo(b.dataset.no),
  });
}});

/* 거르기 창. 고를 때마다 몇 편이 남는지 보여 준다 */
async function libSheet(q0, done){
  const q = { ...q0 }, all = seenWorks();
  const box = document.createElement("div");
  const opt = (k, items) => h`<div class="f"><span>${{ med: "본 곳", plat: "플랫폼", cat: "분류", year: "본 해", rate: "별점", genre: "장르", nation: "나라", decade: "작품이 나온 때", nflx: "넷플릭스 평가" }[k]}</span>${pick(items, q[k], k)}</div>`;
  const draw = () => { const y = box.parentElement ? box.parentElement.scrollTop : 0; put(box, h`
    <label class="f"><span>이 안에서 찾기</span><input data-q value="${q.q || ""}" placeholder="제목, 감독, 배우"></label>
    ${opt("rate", LIB_RATE)}${opt("med", [["th", "극장"], ["ott", "집"], ["etc", "그 밖"]])}
    ${opt("plat", tally(S.views, r => r.venue.brand || r.plat).slice(0, 10).map(x => x[0]))}
    ${opt("genre", tally(all, w => w.genres).slice(0, 18).map(x => x[0]))}
    ${opt("year", [...uniq(S.views.map(r => r.y)).filter(Boolean).sort((a, b) => b - a).map(String), ...(S.views.some(r => r.undated) ? [["none", "날짜 모름"]] : [])])}
    ${opt("nation", tally(all, w => w.nations).slice(0, 12).map(x => x[0]))}
    ${opt("decade", tally(all, decadeOf).map(x => x[0]).sort((a, b) => b - a).map(d => [String(d), d + "년대"]))}
    ${opt("cat", tally(S.views, r => r.cat).map(x => x[0]))}${opt("nflx", NFLX)}
    <div class="f"><span>그 밖</span><div class="picks"><button type="button" class="pick ${q.re ? "on" : ""}" data-a="re">여러 번 본 것</button><button type="button" class="pick ${q.drop ? "on" : ""}" data-a="drop">보다 만 것</button></div></div>
    <div class="btns stick"><button class="btn main" data-a="ok">${num(libFilter(q).length)}편 보기</button><button class="btn" data-a="reset">모두 풀기</button></div>`); if (box.parentElement) box.parentElement.scrollTop = y; };
  const map = { ok: () => s.close(q), reset: () => { LIB_KEYS.forEach(k => delete q[k]); draw(); }, re: () => { q.re = q.re ? "" : "1"; draw(); }, drop: () => { q.drop = q.drop ? "" : "1"; draw(); } };
  ["med", "plat", "cat", "year", "rate", "genre", "nation", "decade", "nflx"].forEach(k => map[k] = b => { q[k] = q[k] === b.dataset.v ? "" : b.dataset.v; draw(); });
  acts(box, map);
  box.oninput = e => { if (e.target.matches("[data-q]")){ q.q = e.target.value; $("[data-a=ok]", box).textContent = num(libFilter(q).length) + "편 보기"; } };
  const s = await sheet({ title: "거르기", body: box, cls: "tall", onClose: v => { if (v) done(Object.fromEntries(LIB_KEYS.map(k => [k, v[k] || ""]))); } });
  draw();
}

/* 작품 한 줄. 오른쪽 연필로 바로 고친다 */
function workRow(w, o = {}){
  const r = (w.views && w.views[0]) || (w.rows && w.rows[0]);
  const sub = [w.year, r ? "" : w.type === "tv" ? "시리즈" : "영화", (w.dirs || []).map ? (w.dirs || []).slice(0, 1).map(p => p.name)[0] : ""].filter(Boolean).join(", ");
  const mine = r ? [w.seen > 1 ? w.seen + "번 봄" : "", r.status === "중도포기" ? "보다 말았음" : r.undated ? "날짜 모름" : isPlan(r, w.runtime) ? shortDate(r.date) + " 예매" : dot(r.date), whereLine(r).a].filter(Boolean).join(", ") : "";
  return h`<div class="hit"><a href="${workLink(w)}" class="hit-a">${po(w, "w92")}<span class="hit-m"><b>${w.title}${seasonTag(w)}</b><span>${sub}</span>${mine ? h`<span class="mine">${w.rate != null ? h`<em>${ic("star")}${rateText(w.rate)}</em>` : ""}${medDot(r.med)}${mine}</span>` : o.sub ? h`<span>${o.sub}</span>` : ""}</span></a>
    ${r && o.edit !== false ? h`<button class="ib" data-a="edit" data-no="${(w.rateRow || r).no}" aria-label="${w.title} 기록 고치기">${ic("edit")}</button>` : o.right || ""}</div>`;
}

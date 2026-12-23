FILEV.clean = "3.02";
/* =====================================================================
   p-clean.js - 정리함
   겹쳐 적힌 기록, 작품과 이어지지 않은 기록, 날짜가 이상한 기록을 찾아 준다.
   찾아 줄 뿐 스스로 고치지 않는다. 같은 영화를 이틀 뒤 다시 본 것일 수도 있기 때문이다
   ===================================================================== */
const okayed = () => new Set(pref.get("okay", []));
function okay(k){ pref.set("okay", [...okayed().add(k)].slice(-400)); }

/* 같은 작품이 사흘 안에 두 번 넘게 적힌 묶음.
   상영 시각이 둘 다 있으면 정말 두 번 본 것이라 뺀다. 다만 같은 날 상영 시간이 서로 겹치면 둘 다 볼 수 없으므로 남긴다 */
const twice = (a, b, run) => a.time && b.time && Math.abs(toDate(a.date, a.time) - toDate(b.date, b.time)) >= (run || 100) * 6e4;
function dupGroups(days = 3){
  const ok = okayed(), out = [];
  S.works.forEach(w => {
    if (w.junk) return;
    const l = w.rows.filter(r => r.date && r.status !== "중도포기").sort(byAsc(r => r.date)); let g = [];
    const cut = () => { if (g.length > 1){ const k = "dup:" + g.map(r => r.no).sort((a, b) => a - b).join("-"); if (!ok.has(k)) out.push({ k, w, l: g, same: g[0].date === g[g.length - 1].date, sure: g[0].date === g[g.length - 1].date && uniq(g.map(r => r.time).filter(Boolean)).length < 2 }); } g = []; };
    l.forEach(r => { const q = g[g.length - 1]; if (q && (dayDiff(q.date, r.date) > days || twice(q, r, w.runtime))) cut(); g.push(r); }); cut();
  });
  /* 제목이 없는 기록과 같은 날 제목이 있는 기록이 딱 하나 있으면 같은 관람일 때가 많다 */
  S.rows.filter(j => j.w && j.w.junk && j.date).forEach(j => {
    const m = S.rows.filter(r => r.w && !r.w.junk && r.date === j.date && !(j.time && r.time && j.time !== r.time)), k = m.length === 1 && "dup:" + [m[0].no, j.no].sort((a, b) => a - b).join("-");
    if (k && !ok.has(k) && !out.some(g => g.l.includes(m[0]))) out.push({ k, w: m[0].w, l: [m[0], j], same: true, sure: true, pair: true });
  });
  return out.sort((a, b) => b.sure - a.sure || b.same - a.same || (a.l[0].date < b.l[0].date ? 1 : -1));
}
/* 국내 개봉일보다 이틀 넘게 앞선 극장 기록. 시사회나 영화제일 수도, 다른 작품에 이어졌을 수도 있다 */
function earlyRows(){
  const ok = okayed();
  return S.views.filter(r => r.date && r.w.type === "movie" && r.w.released && r.w.released.length === 10 && dayDiff(r.date, r.w.released) > 2 && !ok.has("early:" + r.no) && (r.med === "th" || dayDiff(r.date, r.w.released) > 30))
    .map(r => ({ r, d: dayDiff(r.date, r.w.released) })).sort((a, b) => b.d - a.d);
}
const CLEAN = {
  dup:   { name: "겹친 기록", say: "같은 작품이 며칠 사이에 두 번 적혔거나, 제목 없는 기록이 같은 날에 하나 더 있는 경우입니다. 결제한 날과 본 날이 따로 적힌 것이 많습니다." },
  link:  { name: "작품 이어 주기", say: "TMDB 작품과 이어지지 않아 포스터, 감독, 출연 정보가 없는 기록입니다." },
  early: { name: "개봉 전 기록", say: "국내 개봉일보다 먼저 본 것으로 적힌 기록입니다. 이름이 같은 다른 작품에 이어졌거나 날짜가 틀렸을 수 있습니다. 시사회나 영화제였다면 맞다고 눌러 주세요." },
  junk:  { name: "제목 없는 기록", say: "무엇을 봤는지 남아 있지 않은 기록입니다. 생각나면 작품을 찾아 주세요." },
  nodate:{ name: "날짜 모름", say: "언제 봤는지 적지 않은 기록입니다. 달력과 해마다 통계에는 나오지 않습니다." },
};
function cleanSets(){
  return { dup: dupGroups(), link: uniq(S.rows.filter(r => r.w && !r.w.linked && !r.w.junk).map(r => r.w)), early: earlyRows(), junk: S.rows.filter(r => r.w && r.w.junk), nodate: S.rows.filter(r => r.undated) };
}
const cleanCount = () => { const c = cleanSets(); return c.dup.length + c.link.length + c.early.length; };

route("clean", { title: "정리함", render(el, p){
  const c = cleanSets(), on = CLEAN[p.args[0]] ? p.args[0] : Object.keys(CLEAN).find(k => c[k].length) || "dup", l = c[on], lim = p.st.lim || 40;
  const row = (r, extra) => h`<div class="hit"><a class="hit-a" href="${workLink(r.w)}">${po(r.w, "w92")}<span class="hit-m"><b>${r.w.title}${seasonTag(r.w)}</b><span>${[r.undated ? "날짜 모름" : dot(r.date), whereLine(r).a, r.time].filter(Boolean).join(", ")}</span>${extra || ""}</span></a><button class="btn sm" data-a="edit" data-no="${r.no}">고치기</button></div>`;
  put(el, h`${head({ title: "정리함", back: true, plain: true })}<div class="wrap">
    <div class="picks axes">${Object.entries(CLEAN).map(([k, x]) => h`<button class="pick ${k === on ? "on" : ""}" data-a="tab" data-v="${k}">${x.name} ${c[k].length}</button>`)}</div>
    <p class="note">${CLEAN[on].say}</p>
    ${!l.length ? empty("여기는 깨끗합니다") : on === "dup" ? l.slice(0, lim).map(g => h`<div class="dup">${po(g.w, "w185")}<div><a href="${workLink(g.w)}"><b>${g.w.title}${seasonTag(g.w)}</b></a>
        ${g.l.map(r => h`<p><b>${dot(r.date)} ${wdOf(r.date)}${r.time ? " " + r.time : ""}</b><span>${[r.w && r.w.junk ? `제목 '${r.title}'` : "", whereLine(r).a, whereLine(r).b, r.eps ? r.eps + "화" : ""].filter(Boolean).join(", ") || "장소 없음"}, 번호 ${r.no}</span></p>`)}
        <div class="btns"><button class="btn sm main" data-a="merge" data-v="${g.l.map(r => r.no).join(",")}">합치기</button><button class="btn sm" data-a="okay" data-v="${g.k}">따로 본 것이 맞음</button></div></div></div>`)
    : on === "link" ? h`<div class="rows">${l.slice(0, lim).map(w => workRow(w))}</div>`
    : on === "early" ? h`<div class="rows">${l.slice(0, lim).map(x => row(x.r, h`<span class="warn">국내 개봉 ${dot(x.r.w.released)}, ${x.d}일 먼저</span><button class="tb" data-a="okay" data-v="early:${x.r.no}">맞는 기록입니다</button>`))}</div>`
    : h`<div class="rows">${l.slice(0, lim).map(r => row(r))}</div>`}
    ${l.length > lim ? h`<button class="btn wide" data-a="more">${l.length - lim}건 더 보기</button>` : ""}
    ${okayed().size ? h`<p class="hint">맞다고 표시한 것 ${okayed().size}건은 숨겼습니다. <button class="tb" data-a="unokay">다시 모두 보기</button></p>` : ""}</div>`);
  acts(el, {
    tab: b => { p.st.lim = 0; setHash(p, "#/clean/" + b.dataset.v); paint(p); }, more: () => { p.st.lim = lim + 60; repaint2(p); }, edit: b => editNo(b.dataset.no),
    merge: b => doMerge(b.dataset.v.split(",").map(n => S.byNo.get(n))), okay: b => { okay(b.dataset.v); repaint2(p); }, unokay: () => { pref.set("okay", []); repaint2(p); },
  });
}});

FILEV.by = "3.02";
/* =====================================================================
   p-by.js - 묶어 보기
   감독, 배우, 장르, 극장, 나라, 시대, 시리즈로 묶어서 본다.
   사람을 누르면 본 작품과 아직 안 본 작품이 함께 나온다
   ===================================================================== */
const AXES = {
  dirs:    { name: "감독", of: w => w.dirs.map(p => p.id || "n:" + p.name), label: k => (S.people.get(k) || {}).name },
  cast:    { name: "배우", of: w => w.cast.map(p => p.id || "n:" + p.name), label: k => (S.people.get(k) || {}).name },
  genres:  { name: "장르", of: w => w.genres },
  venue:   { name: "극장", of: w => uniq(w.views.map(r => theaterOf(r.venue)).filter(Boolean)), times: 1 },
  nations: { name: "나라", of: w => w.nations },
  decade:  { name: "시대", of: w => decadeOf(w) ? [String(decadeOf(w))] : [], label: k => k + "년대", sort: (a, b) => b[0] - a[0] },
  coll:    { name: "시리즈", of: w => w.collId ? [w.collId] : [], label: k => { const w = seenWorks().find(x => x.collId === k); return w ? w.coll : k; }, min: 2 },
  plat:    { name: "플랫폼", of: w => uniq(w.views.map(r => r.venue.brand || r.plat).filter(Boolean)), times: 1 },
};
const personAxis = a => a === "dirs" || a === "cast";
function axisList(a){
  const A = AXES[a], m = new Map();
  seenWorks().forEach(w => A.of(w).forEach(k => { if (!m.has(k)) m.set(k, []); m.get(k).push(w); }));
  const count = (k, ws) => A.times ? ws.reduce((n, w) => n + w.views.filter(r => (a === "venue" ? theaterOf(r.venue) : r.venue.brand || r.plat) === k).length, 0) : showUniq(ws).length;
  return [...m].map(([k, ws]) => [k, count(k, ws), ws]).filter(x => x[1] >= (A.min || 1)).sort(A.sort || ((a, b) => b[1] - a[1] || String(A.label ? A.label(a[0]) : a[0]).localeCompare(String(A.label ? A.label(b[0]) : b[0]), "ko")));
}

route("by", { tab: "lib", title: p => p.args[1] ? byLabel(p.args[0], p.args[1]) : "묶어 보기", render(el, p){
  const a = AXES[p.args[0]] ? p.args[0] : "dirs";
  if (p.args[1]) return byOne(el, p, a, p.args[1]);
  const A = AXES[a], list = axisList(a), max = list[0] ? Math.max(...list.map(x => x[1])) : 1, q = (p.st.q || "").toLowerCase(), lab = k => (A.label ? A.label(k) : k) || k;
  const hit = q ? list.filter(x => String(lab(x[0])).toLowerCase().includes(q) || (isCho(q) && cho(lab(x[0])).includes(q))) : list, lim = p.st.lim || 40;
  put(el, h`${head({ title: "보관함" })}${libTabs("by")}
    <div class="wrap"><div class="picks axes">${Object.entries(AXES).map(([k, x]) => h`<a class="pick ${k === a ? "on" : ""}" href="#/by/${k}" data-a="axis" data-v="${k}">${x.name}</a>`)}</div>
      ${list.length > 30 ? h`<label class="sf">${ic("search")}<input type="search" value="${p.st.q || ""}" placeholder="${A.name} 이름으로 찾기" aria-label="${A.name} 찾기"></label>` : ""}
      <div class="by">${hit.slice(0, lim).map(([k, n, ws]) => h`<a href="#/by/${a}/${encodeURIComponent(k)}"><span class="by-t"><b>${lab(k)}</b><i>${n}${A.times ? "번" : "편"}</i></span>
        ${raw(`<span class="bar1"><i style="width:${n / max * 100}%"></i></span>`)}<span class="by-p">${showUniq(ws).filter(w => w.poster).sort(byDesc(w => w.last)).slice(0, 5).map(w => pimg(w.poster, "w92"))}</span></a>`)}</div>
      ${hit.length > lim ? h`<button class="btn wide" data-a="more">${hit.length - lim} 더 보기</button>` : ""}${hit.length ? "" : empty("찾는 이름이 없습니다")}</div>`);
  acts(el, { tab: libTabGo, axis: b => go("#/by/" + b.dataset.v, { replace: true }), more: () => { p.st.lim = lim + 60; const y = scrollY; paint(p); scrollTo(0, y); } });
  const inp = $("input", el); if (inp){ let t; inp.oninput = () => { clearTimeout(t); t = setTimeout(() => { p.st.q = inp.value; paint(p); const i = $("input", el); i.focus(); i.setSelectionRange(99, 99); }, 200); }; }
}});

const byLabel = (a, k) => { const A = AXES[a] || AXES.dirs; return (A.label ? A.label(k) : k) || _names.get(k) || k.replace(/^n:/, ""); };
const _names = new Map();

function byOne(el, p, a, k){
  const A = AXES[a], isP = personAxis(a), who = isP ? S.people.get(k) : null;
  const ws = isP ? showUniq(uniq(who ? [...who.dirs, ...who.cast] : [])) : seenWorks().filter(w => A.of(w).includes(k));
  const views = ws.flatMap(w => w.views).filter(r => a === "venue" ? theaterOf(r.venue) === k : a === "plat" ? (r.venue.brand || r.plat) === k : true);
  const rated = ws.filter(w => w.rate != null), hrs = views.reduce((n, r) => n + minsOf(r), 0) / 60;
  const list = ws.slice().sort(a === "venue" || a === "plat" ? byDesc(w => w.last) : byDesc(w => w.released || w.year));
  const facts = [`${ws.length}편`, views.length > ws.length ? `${views.length}번` : "", hrs >= 1 ? `${num(Math.round(hrs))}시간` : "", rated.length > 1 ? `평균 ${rateText(rated.reduce((n, w) => n + w.rate, 0) / rated.length)}점` : ""].filter(Boolean);
  const first = views.filter(r => r.date).sort(byAsc(r => r.date))[0];
  put(el, h`${head({ title: byLabel(a, k), back: true, late: true })}<div class="wrap">
    <div class="who">${isP ? h`<span class="face" data-face></span>` : ""}<div><h2>${byLabel(a, k)}</h2><p class="facts">${facts.map(x => h`<span>${x}</span>`)}</p>${first && (a === "venue" || isP) ? h`<p class="note">처음 ${isP ? "만난 날" : "간 날"} ${dot(first.date)}, ${first.title}</p>` : ""}</div></div>
    ${a === "venue" && views.length > 2 ? sec("해마다", yearBars(views)) : ""}
    ${sec("본 작품", ws.length ? h`<div class="wall">${list.map(w => tile(w, { over: raw(`<i class="edge ${w.meds[0] || "etc"}"></i>`) }))}</div>` : h`<p class="note">아직 본 작품이 없습니다.</p>`)}
    <div data-more>${isP && /^\d+$/.test(k) ? h`<div class="loading sm"><i></i></div>` : ""}</div></div>`);
  if (isP && /^\d+$/.test(k)) unseenBy(k, a, p, $("[data-more]", el), $("[data-face]", el), el);
  acts(el, { role: b => { p.st.role = b.dataset.v; paint(p); }, wish: async (b) => { const w = p.st.un[+b.dataset.i]; const on = await toggleWish(w); if (on != null && b.isConnected) b.classList.toggle("on", on); }, older: () => { p.st.lim = 999; paint(p); } });
}

/* 아직 안 본 작품. 단역이나 특별 출연은 뒤로 밀린다 */
async function unseenBy(id, a, p, box, face, el){
  try {
    const d = await tmdb(`/person/${id}`, { append_to_response: "combined_credits" }, 72);
    if (!box.isConnected || !d) return;
    if (!S.people.has(id)){ _names.set(id, d.name); $$("h1,h2", el).slice(0, 2).forEach(x => x.textContent = d.name); document.title = d.name + " | 주현 시네마테크"; }
    if (d.profile_path) put(face, pimg(d.profile_path, "w185"));
    const c = d.combined_credits || {}, dir = (c.crew || []).filter(x => x.job === "Director"), act = (c.cast || []).filter(x => !/self|본인|himself|herself/i.test(x.character || "") && !(x.genre_ids || []).some(g => g === 10767 || g === 10763));
    const role = p.st.role || (dir.length && (a === "dirs" || dir.length > act.length) ? "dir" : "act"), src = role === "dir" ? dir : act, s = new Set();
    const un = src.map(x => fromSearch(x, x.media_type)).filter(w => w.poster && !s.has(w.key) && s.add(w.key) && !(S.works.get(w.key) || {}).seen && !(S.shows.get(w.key) || []).some(x => x.seen)).sort((x, y) => (y.votes || 0) - (x.votes || 0));
    p.st.un = un; const lim = p.st.lim || 18;
    const total = new Set(src.map(x => x.media_type + x.id)).size;
    put(box, sec("아직 안 본 작품", h`${dir.length && act.length ? seg([["dir", "연출"], ["act", "출연"]], role, "role") : ""}${un.length ? h`<div class="wall">${un.slice(0, lim).map((w, i) => h`<div class="wt">${tile(w, { cap: h`<span class="tc one">${w.title}</span><span class="tc sub">${w.year || "예정"}</span>` })}<button class="ib hb ${isWished(w) ? "on" : ""}" data-a="wish" data-i="${i}" aria-label="${w.title} 볼 작품에 담기">${ic("heart")}</button></div>`)}</div>${un.length > lim ? h`<button class="btn wide" data-a="older">${un.length - lim}편 더 보기</button>` : ""}` : h`<p class="note">${role === "dir" ? "연출한" : "출연한"} 작품을 모두 봤습니다.</p>`}`,
      total ? h`<span class="more">${total}편 중 ${total - un.length}편 봄</span>` : ""));
  } catch (e){ if (box.isConnected) put(box, h`<p class="note">안 본 작품을 불러오지 못했습니다.</p>`); }
}

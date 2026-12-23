FILEV.wish = "3.02";
/* =====================================================================
   p-wish.js - 볼 작품
   담아 둔 작품을 어디서 볼 수 있는지, 언제 개봉하는지 알려 주고
   별점 높은 작품에서 이어지는 추천과 극장 소식을 붙인다
   ===================================================================== */
route("wish", { tab: "lib", title: "볼 작품", render(el, p){
  const t = today(), l = S.wish.map(x => ({ x, w: S.works.get(x.key), m: S.meta.get(x.key) }));
  put(el, h`${head({ title: "보관함" })}${libTabs("wish")}
    <div class="wrap">
      <a class="sf big" href="#/search">${ic("search")}<span>담고 싶은 작품 찾기</span></a>
      ${l.length ? h`<div class="rows wl">${l.map(({ x, w, m }) => { const k = { key: x.key, title: x.title, poster: x.poster || (m && m.poster) }; return h`<div class="hit" data-k="${x.key}"><a href="${workLink(k)}" class="hit-a">${po(k, "w185")}<span class="hit-m"><b>${x.title}</b><span>${[x.year || (m && m.year), x.dir || (m && m.dirs)].filter(Boolean).join(", ")}</span><span class="mine" data-where>${w && w.seen ? `${dot(w.last)}에 봤습니다` : ""}</span></span></a>
        <button class="ib" data-a="log" data-k="${x.key}" aria-label="${x.title} 봤어요">${ic("check")}</button><button class="ib on" data-a="off" data-k="${x.key}" aria-label="${x.title} 빼기">${ic("heart")}</button></div>`; })}</div>`
        : empty("아직 담아 둔 작품이 없습니다", "찾기나 작품 화면에서 하트를 누르면 여기에 모입니다")}
      <div data-now></div><div data-up></div><div data-rec></div></div>`);
  const by = k => S.wish.find(x => x.key === k), asWork = x => ({ key: x.key, type: x.type, id: x.id, season: "", title: x.title, year: x.year, poster: x.poster, dirs: [], genres: [], nations: [], linked: !!x.id });
  acts(el, { tab: libTabGo, log: b => openLog({ work: asWork(by(b.dataset.k)) }), off: b => toggleWish(asWork(by(b.dataset.k))) });
  l.filter(({ x, w }) => x.id && !(w && w.seen)).forEach(async ({ x }) => {
    try {
      const d = await tmdb(`/${x.type || "movie"}/${x.id}`, { append_to_response: "watch/providers,release_dates" }, 24), s = $(`.hit[data-k="${CSS.escape(x.key)}"] [data-where]`, el);
      if (!d || !s) return;
      const kr = ((d["watch/providers"] || {}).results || {}).KR || {}, on = providers(kr.flatrate), buy = providers([...(kr.rent || []), ...(kr.buy || [])]), rel = krRelease(d).date || d.release_date || d.first_air_date || "";
      put(s, on.length ? h`<em class="ok">${on.join(", ")}에서 볼 수 있음</em>` : rel > t ? h`${shortDate(rel)} 개봉, ${dayDiff(t, rel)}일 뒤` : rel >= addDays(t, -60) && (x.type || "movie") === "movie" ? h`<em class="th">${shortDate(rel)} 개봉, 극장에서</em>` : buy.length ? `${buy.join(", ")}에서 빌리기` : "지금은 볼 수 있는 곳이 없음");
    } catch (e){}
  });
  const strip = (box, title, ws, cap) => { if (ws.length && box && box.isConnected) put(box, sec(title, h`<div class="strip">${ws.map(w => tile(w, { cls: "m", cap: h`<span class="tc one">${w.title}</span><span class="tc sub">${cap(w)}</span>` }))}</div>`)); };
  const off = w => !isWished(w);
  nowPlaying().then(x => strip($("[data-now]", el), "극장에 걸린, 아직 안 본 영화", x.filter(off).slice(0, 20), w => shortDate(w.released) + " 개봉")).catch(() => {});
  upcoming().then(x => strip($("[data-up]", el), "곧 개봉", x.filter(off).slice(0, 20), w => `${shortDate(w.released)}, ${dayDiff(t, w.released)}일 뒤`)).catch(() => {});
  forYou().then(x => strip($("[data-rec]", el), "별점 높은 작품에서 이어지는 추천", x.filter(off).slice(0, 20), w => w.why)).catch(() => {});
}});

/* 별점 4점 이상(모자라면 넷플릭스 최고예요)에서 이어지는 작품 중 여러 번 겹쳐 나온 것부터 */
async function forYou(){
  const seed = [...seenWorks().filter(w => w.id && w.rate >= 4).sort(byDesc(w => w.last)).slice(0, 16), ...seenWorks().filter(w => w.id && w.rate == null && w.nflx === "최고예요").sort(byDesc(w => w.last)).slice(0, 8)].slice(0, 20), m = new Map();
  await Promise.all(seed.map(async s => {
    const d = await tmdb(`/${s.type}/${s.id}/recommendations`, {}, 168).catch(() => null);
    ((d && d.results) || []).slice(0, 14).forEach((x, i) => {
      const w = fromSearch(x, x.media_type || s.type);
      if (!w.poster || (S.works.get(w.key) || {}).seen || S.shows.has(w.key) || w.votes < 40) return;
      const o = m.get(w.key) || { ...w, score: 0, from: [] };
      o.score += (s.rate || 3.8) * (1 - i / 20); o.from.push(s.title); m.set(w.key, o);
    });
  }));
  return [...m.values()].sort((a, b) => b.from.length - a.from.length || b.score - a.score).map(w => ({ ...w, why: w.from.length > 1 ? `${w.from[0]} 외 ${w.from.length - 1}편` : w.from[0] }));
}

FILEV.home = "3.01";
/* =====================================================================
   p-home.js - 홈
   다음에 볼 표, 별점을 기다리는 작품, 이번 달, 이맘때 본 것, 해마다
   ===================================================================== */
route("home", { tab: "home", title: "", render(el, p){
  const t = today(), ym = t.slice(0, 7), y = +t.slice(0, 4);
  const plans = S.plans, last = S.views.find(r => r.date);
  const wait = waiting().slice(0, 12);
  const month = S.views.filter(r => r.date.startsWith(ym)).reverse();
  const past = onThisDay(t);
  const top = seenWorks().filter(w => w.rate >= 4).sort((a, b) => b.rate - a.rate || (a.last < b.last ? 1 : -1)).slice(0, 14);
  const re = showUniq(seenWorks()).filter(w => w.seen > 1).sort((a, b) => b.seen - a.seen || (a.last < b.last ? 1 : -1)).slice(0, 12);
  const best = seenWorks().filter(w => w.nflx === "최고예요").sort(byDesc(w => w.last));
  const ryear = +t.slice(5, 7) === 1 ? y - 1 : y;

  put(el, h`${head({ title: h`주현 시네마테크` })}
    <div class="wrap">
      <a class="sf big" href="#/search">${ic("search")}<span>제목, 배우, 감독, 극장으로 찾기</span></a>

      ${plans.length ? h`<section class="sec first"><div class="sec-h"><h2>${plans.length > 1 ? `볼 영화 ${plans.length}편` : "다음에 볼 영화"}</h2></div>
        <div class="tks">${plans.map(r => ticket(r, { poster: 1, title: 1, plan: 1, href: workLink(r.w) }))}</div></section>`
      : last ? h`<section class="sec first"><a class="hero" href="${workLink(last.w)}">${last.w.backdrop ? raw(`<img src="${IMG}w780${esc(last.w.backdrop)}" alt="">`) : ""}<span><small>마지막으로 본 작품, ${shortDate(last.date)}</small><b>${last.w.title}</b></span></a></section>` : ""}

      ${wait.length ? sec("별점을 기다리는 작품", h`<div class="strip">${wait.map(r => h`<div class="rate1" data-no="${r.no}">${tile(r.w, { cap: h`<span class="tc one">${r.w.title}</span>` })}<div data-star></div></div>`)}</div>`,
        h`<a class="more" href="#/rate">몰아서 매기기</a>`) : ""}

      ${sec(`${+ym.slice(5)}월에 본 ${month.length}편`, month.length ? h`<div class="strip tight">${month.map(r => tile(r.w, { cls: "s", cap: h`<span class="tc day">${+r.date.slice(8)}일</span>` }))}</div>` : h`<p class="note">아직 이번 달에 본 작품이 없습니다.</p>`, h`<a class="more" href="#/cal/${ym}">달력</a>`)}

      ${past.length ? sec(past[0].exact ? "몇 해 전 오늘" : "몇 해 전 이맘때", h`<div class="strip">${past.map(x => tile(x.r.w, { cls: "m", cap: h`<span class="tc one">${x.r.w.title}</span><span class="tc sub">${x.ago}년 전${x.exact ? "" : " " + shortDate(x.r.date)}</span>` }))}</div>`) : ""}

      <section class="sec"><a class="recap-ad" href="#/recap/${ryear}"><span class="mosaic">${uniq(S.views.filter(r => r.y === ryear && r.w.poster).map(r => r.w)).slice(0, 18).map(w => pimg(w.poster, "w154"))}</span><span class="recap-t"><b>${ryear}년 결산</b><span>${S.views.filter(r => r.y === ryear).length}편, ${num(Math.round(S.views.filter(r => r.y === ryear).reduce((a, r) => a + minsOf(r), 0) / 60))}시간을 돌아봅니다</span></span></a></section>

      ${sec("해마다", reel())}
      <div data-soon></div>
      ${top.length ? sec("별점이 높은 작품", h`<div class="strip">${top.map(w => tile(w))}</div>`, h`<a class="more" href="#/lib?rate=4&sort=rate">모두 보기</a>`) : ""}
      ${best.length > 3 ? sec("넷플릭스에 '최고예요'를 남긴 작품", h`<div class="strip">${best.slice(0, 14).map(w => tile(w))}</div>`, h`<a class="more" href="#/lib?nflx=${encodeURIComponent("최고예요")}">모두 보기</a>`) : ""}
      ${re.length ? sec("여러 번 본 작품", h`<div class="strip">${re.map(w => tile(w))}</div>`, h`<a class="more" href="#/lib?re=1&sort=count">모두 보기</a>`) : ""}
    </div>`);

  bindRates(el);
  whenSeen($("[data-soon]", el), () => soonSection($("[data-soon]", el)));
}});

/* 별점 줄이 붙은 카드들. 매기면 카드가 조용히 물러난다 */
function bindRates(el){
  $$(".rate1", el).forEach(c => starInput($("[data-star]", c), null, async v => {
    const r = S.byNo.get(c.dataset.no);
    if (!r || v == null) return false;
    const ok = await saveFields([r.no], { rate: String(v) }, { why: "별점을 남기려면 비밀번호가 필요합니다", quiet: true, done: `'${r.title}' ${rateText(v)}점` });
    if (ok && cur()) cur().ver = S.ver;
    return ok;
  }, { cls: "sm", label: "별점" }));
}

/* 별점 없는 작품의 가장 최근 회차. 최근에 본 것부터 */
function waiting(days = 150){
  const cut = addDays(today(), -days), s = new Set();
  return S.views.filter(r => r.date >= cut && r.w.rate == null && !r.w.junk && !s.has(r.w.key) && s.add(r.w.key));
}

/* 지난 해들의 같은 날. 하나도 없으면 사흘 앞뒤까지 */
function onThisDay(t){
  const y = +t.slice(0, 4), md = t.slice(5);
  const at = n => S.views.filter(r => r.date && r.y < y && Math.abs(dayDiff(r.y + "-" + (md === "02-29" ? "02-28" : md), r.date)) <= n);
  const a = at(0), l = a.length ? a : at(3), s = new Set();
  return l.filter(r => !s.has(r.w.key) && s.add(r.w.key)).slice(0, 14).map(r => ({ r, ago: y - r.y, exact: a.length > 0 }));
}

/* 해마다 본 편수를 필름 칸으로. 누르면 그 해 결산 */
function reel(on){
  const by = {}; S.views.forEach(r => { if (r.y){ const o = by[r.y] = by[r.y] || { th: 0, ott: 0, etc: 0, n: 0 }; o[r.med]++; o.n++; } });
  const ys = Object.keys(by).map(Number).sort((a, b) => b - a), max = Math.max(...ys.map(y => by[y].n), 1);
  return h`<div class="reel"><div class="reel-in">${ys.map(y => h`<a class="fr ${y === on ? "on" : ""}" href="#/recap/${y}" aria-label="${y}년 ${by[y].n}편">
    <span class="col">${["th", "ott", "etc"].map(m => by[y][m] ? raw(`<i class="${m}" style="height:${Math.max(2, by[y][m] / max * 84)}px"></i>`) : "")}</span><b>${by[y].n}</b><small>${y}</small></a>`)}</div></div>
    <p class="key">${medDot("th")}극장 ${medDot("ott")}집 ${medDot("etc")}그 밖</p>`;
}

/* 지금 극장에 걸렸는데 아직 안 본 영화 */
async function nowPlaying(){
  const d = await tmdb("/movie/now_playing", { region: "KR" }, 12), e = await tmdb("/movie/now_playing", { region: "KR", page: 2 }, 12).catch(() => null);
  const cut = addDays(today(), -75);
  return [...((d && d.results) || []), ...((e && e.results) || [])].map(x => fromSearch(x, "movie"))
    .filter(w => w.poster && w.released >= cut && w.released <= today() && !S.works.has(w.key)).sort((a, b) => b.pop - a.pop);
}
async function upcoming(){
  const d = await tmdb("/movie/upcoming", { region: "KR" }, 12), e = await tmdb("/movie/upcoming", { region: "KR", page: 2 }, 12).catch(() => null);
  return [...((d && d.results) || []), ...((e && e.results) || [])].map(x => fromSearch(x, "movie"))
    .filter(w => w.poster && w.released > today() && !S.works.has(w.key)).sort(byAsc(w => w.released));
}
async function soonSection(box){
  try {
    const l = (await nowPlaying()).slice(0, 14);
    if (l.length && box.isConnected) put(box, sec("극장에 걸린, 아직 안 본 영화", h`<div class="strip">${l.map(w => tile(w, { cls: "m", cap: h`<span class="tc one">${w.title}</span><span class="tc sub">${shortDate(w.released)} 개봉</span>` }))}</div>`, h`<a class="more" href="#/wish">볼 작품</a>`));
  } catch (e){}
}

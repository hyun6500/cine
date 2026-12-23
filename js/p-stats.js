FILEV.stats = "3.02";
/* =====================================================================
   p-stats.js - 통계와 한 해 결산
   편수는 본 횟수로, 사람과 장르는 작품 수로 센다. 시리즈는 시즌마다 한 편이고 사람을 셀 때만 한 작품으로 묶는다
   ===================================================================== */
const hoursOf = rs => Math.round(rs.reduce((n, r) => n + minsOf(r), 0) / 60);
const worksIn = rs => uniq(rs.map(r => r.w));
const topPeople = (ws, k) => { const u = showUniq(ws), m = new Map(); u.forEach(w => w[k].forEach(p => { const id = p.id || "n:" + p.name; if (!m.has(id)) m.set(id, [p.name, 0, id, []]); const o = m.get(id); o[1]++; o[3].push(w); })); return [...m.values()].sort((a, b) => b[1] - a[1] || (b[3][0].votes || 0) - (a[3][0].votes || 0)); };
const libLink = o => "#/lib?" + new URLSearchParams(o);
const yearsList = () => uniq(S.views.map(r => r.y).filter(Boolean)).sort((a, b) => b - a);

route("stats", { tab: "stats", title: "통계", render(el, p){
  const y = /^\d{4}$/.test(p.args[0] || "") ? +p.args[0] : 0, ys = yearsList(), rs = y ? S.views.filter(r => r.y === y) : S.views, ws = worksIn(rs), s = medSplit(rs), hrs = hoursOf(rs);
  const prev = y ? S.views.filter(r => r.y === y - 1 && (y < +today().slice(0, 4) || r.date.slice(5) <= today().slice(5))) : [];
  const g = whenGrid(rs.filter(r => r.med === "th")), rated = ws.filter(w => w.rate != null), vs = rated.filter(w => w.vote), gap = vs.length ? vs.reduce((n, w) => n + w.rate * 2 - w.vote, 0) / vs.length / 2 : 0;
  const yq = y ? { year: String(y) } : {};
  const cols = y ? Array.from({ length: 12 }, (_, i) => { const l = rs.filter(r => r.date && +r.date.slice(5, 7) === i + 1), k = medSplit(l); return { ...k, label: i + 1, say: `${i + 1}월 ${k.n}편${k.n ? ` (${medSay(k)})` : ""}`, href: k.n ? `#/cal/${y}-${pad(i + 1)}` : "" }; })
    : ys.slice().reverse().map(x => { const k = medSplit(rs.filter(r => r.y === x)); return { ...k, label: String(x).slice(2), say: `${x}년 ${k.n}편 (${medSay(k)})`, href: "#/stats/" + x }; });
  const act = topPeople(ws, "cast").slice(0, 6), dir = topPeople(ws, "dirs").slice(0, 6);
  const face = l => h`<div class="by">${l.map(([n, c, id, w]) => h`<a href="#/by/${l === act ? "cast" : "dirs"}/${encodeURIComponent(id)}"><span class="by-t"><b>${n}</b><i>${c}편</i></span><span class="by-p">${w.filter(x => x.poster).sort(byDesc(x => x.last)).slice(0, 7).map(x => pimg(x.poster, "w92"))}</span></a>`)}</div>`;
  const place = tally(rs, r => theaterOf(r.venue)).slice(0, 7), genre = tally(ws, w => w.genres).slice(0, 8), nat = tally(ws, w => w.nations[0]).slice(0, 7);
  const kind = tally(rs, r => r.cat), nf = NFLX.map(k => [k, ws.filter(w => rs.some(r => r.w === w && r.nflx === k)).length]).filter(x => x[1]);
  const again = ws.map(w => [w, y ? w.views.filter(r => r.y === y).length : w.seen]).filter(x => x[1] > 1).sort((a, b) => b[1] - a[1] || (a[0].last < b[0].last ? 1 : -1)).slice(0, 14);
  const dec = {}; ws.forEach(w => { const d = decadeOf(w); if (d) dec[Math.max(d, 1960)] = (dec[Math.max(d, 1960)] || 0) + 1; });
  const hist = Array.from({ length: 10 }, (_, i) => (i + 1) / 2).map(v => ({ v, n: rated.filter(w => w.rate === v).length }));
  const love = vs.filter(w => w.votes > 50).map(w => [w, w.rate * 2 - w.vote]).sort((a, b) => b[1] - a[1]), long = ws.filter(w => w.type === "movie" && w.runtime).sort((a, b) => b.runtime - a.runtime), oldest = ws.filter(w => w.year).sort(byAsc(w => w.year + (w.released || "")));
  put(el, h`${head({ title: "통계" })}
    <div class="yrs"><div class="wrap yrs-in">${[0, ...ys].map(x => h`<a class="${x === y ? "on" : ""}" href="#/stats${x ? "/" + x : ""}" data-a="yr" data-v="${x}">${x || "전체"}</a>`)}</div></div>
    <div class="wrap">
      <p class="lead">${y ? `${y}년에는 ` : "지금까지 "}<b>${num(rs.length)}편</b>을 <b>${num(hrs)}시간</b> 동안 봤습니다.</p>
      <p class="note">${[ws.length !== rs.length ? `작품으로는 ${num(ws.length)}편` : "", prev.length ? `지난해 ${y < +today().slice(0, 4) ? "" : "같은 때"}보다 ${Math.abs(rs.length - prev.length)}편 ${rs.length >= prev.length ? "많음" : "적음"}` : ""].filter(Boolean).join(", ")}${y ? h` <a href="#/recap/${y}">${y}년 결산 보기</a>` : ""}</p>
      ${sec("어디서 봤나", splitBar(s))}
      ${sec(y ? "달마다" : "해마다", h`${columns(cols, { nums: y ? 1 : 0 })}`)}
      ${kind.length > 1 ? sec("무엇을 봤나", hbars(kind.map(([k, n]) => [k, n, libLink({ cat: k, ...yq })]), { unit: "편", color: "#C2B6A7" })) : ""}
      ${g.n > 9 ? sec("극장에 가는 때", h`${g.html}<p class="sayline">${g.top}에 가장 자주 갑니다. 상영 시각이 적힌 ${g.n}번으로 셌습니다.</p>`) : ""}
      ${place.length ? sec("나의 극장", hbars(place.map(([k, n]) => [k, n, "#/by/venue/" + encodeURIComponent(k)]), { unit: "번" }), h`<a class="more" href="#/by/venue">모두 보기</a>`) : ""}
      ${dir.length ? sec("자주 만난 감독", face(dir), h`<a class="more" href="#/by/dirs">모두 보기</a>`) : ""}
      ${act.length ? sec("자주 만난 배우", face(act), h`<a class="more" href="#/by/cast">모두 보기</a>`) : ""}
      ${sec("장르", hbars(genre.map(([k, n]) => [k, n, libLink({ genre: k, ...yq })]), { unit: "편" }))}
      ${rated.length ? sec("내 별점", h`<div class="hist">${hist.map(x => h`<a href="${libLink({ rate: x.v >= 3 ? String(x.v) : "low", sort: "rate", ...yq })}" aria-label="${rateText(x.v)}점 ${x.n}편">${raw(`<i style="height:${x.n ? Math.max(3, x.n / Math.max(...hist.map(q => q.n), 1) * 84) : 1}px"></i>`)}<b>${x.n || ""}</b><small>${x.v % 1 ? "" : x.v}</small></a>`)}</div>
        <p class="sayline">${rated.length}편에 매겼고 평균은 ${rateText(rated.reduce((n, w) => n + w.rate, 0) / rated.length)}점입니다.${vs.length > 9 ? ` TMDB 평균보다 ${Math.abs(gap).toFixed(1)}점 ${gap < 0 ? "짠" : "후한"} 편입니다.` : ""} ${ws.length > rated.length ? h` 아직 ${num(ws.length - rated.length)}편이 남았습니다. <a href="#/rate">몰아서 매기기</a>` : ""}</p>`) : ""}
      ${love.length > 5 ? sec("남들보다 좋아한 작품", h`<div class="strip">${love.slice(0, 10).filter(x => x[1] > 0).map(([w]) => tile(w, { cls: "m", cap: h`<span class="tc one">${w.title}</span><span class="tc sub">나 ${rateText(w.rate)}, 남들 ${rateText(w.vote / 2)}</span>` }))}</div>`) : ""}
      ${love.length > 5 && love.some(x => x[1] < -1.5) ? sec("남들만큼은 아니었던 작품", h`<div class="strip">${love.slice().reverse().slice(0, 10).filter(x => x[1] < -1.5).map(([w]) => tile(w, { cls: "m", cap: h`<span class="tc one">${w.title}</span><span class="tc sub">나 ${rateText(w.rate)}, 남들 ${rateText(w.vote / 2)}</span>` }))}</div>`) : ""}
      ${nf.length > 1 ? sec("넷플릭스에 남긴 평가", hbars(nf.map(([k, n]) => [k, n, libLink({ nflx: k, ...yq })]), { unit: "편", color: "#6FA8E8" })) : ""}
      ${again.length ? sec("여러 번 본 작품", h`<div class="strip">${again.map(([w, n]) => tile(w, { cls: "m", cap: h`<span class="tc one">${w.title}</span><span class="tc sub">${n}번</span>` }))}</div>`) : ""}
      ${sec("어느 나라 작품", hbars(nat.map(([k, n]) => [k, n, libLink({ nation: k, ...yq })]), { unit: "편", color: "#C2B6A7" }))}
      ${sec("언제 나온 작품", h`<div class="hist wide">${Object.keys(dec).sort().map(d => h`<a href="${libLink({ decade: d, ...yq })}" aria-label="${d}년대 ${dec[d]}편">${raw(`<i style="height:${Math.max(3, dec[d] / Math.max(...Object.values(dec)) * 84)}px"></i>`)}<b>${dec[d]}</b><small>${d === "1960" ? "60 이전" : d.slice(2) + "년대"}</small></a>`)}</div>`)}
      ${long.length > 2 ? sec("눈에 띄는 작품", h`<dl class="facts2"><dt>가장 긴 영화</dt><dd><a href="${workLink(long[0])}">${long[0].title}</a> ${minutes(long[0].runtime)}</dd><dt>가장 짧은 영화</dt><dd><a href="${workLink(long[long.length - 1])}">${long[long.length - 1].title}</a> ${minutes(long[long.length - 1].runtime)}</dd><dt>가장 오래된 작품</dt><dd><a href="${workLink(oldest[0])}">${oldest[0].title}</a> ${oldest[0].year}년</dd></dl>`) : ""}
    </div>`);
  acts(el, { yr: b => go("#/stats" + (b.dataset.v !== "0" ? "/" + b.dataset.v : ""), { replace: true }) });
  const on = $(".yrs .on", el); if (on) on.parentElement.scrollLeft = on.offsetLeft - 120;
}});

/* ---------- 한 해 결산 ---------- */
function recapOf(y){
  const rs = S.views.filter(r => r.y === y).slice().sort((a, b) => a.date.localeCompare(b.date)), ws = worksIn(rs), s = medSplit(rs);
  const mon = tally(rs, r => +r.date.slice(5, 7)), day = tally(rs, r => r.date), th = rs.filter(r => r.med === "th");
  const best = ws.filter(w => w.rate != null).sort((a, b) => b.rate - a.rate || (b.vote || 0) - (a.vote || 0));
  return { y, rs, ws, s, hrs: hoursOf(rs), mon: mon[0], day: day[0] && day[0][1] > 1 ? day[0] : null, place: tally(th, r => theaterOf(r.venue))[0], genre: tally(ws, w => w.genres).slice(0, 3),
    act: topPeople(ws, "cast")[0], dir: topPeople(ws, "dirs")[0], best, first: rs[0], last: rs[rs.length - 1], re: showUniq(ws).map(w => [w, rs.filter(r => r.w === w).length]).filter(x => x[1] > 1).sort((a, b) => b[1] - a[1])[0],
    long: ws.filter(w => w.type === "movie").sort((a, b) => b.runtime - a.runtime)[0], old: ws.filter(w => w.year).sort(byAsc(w => w.year + (w.released || "")))[0], nations: tally(ws, w => w.nations[0]) };
}
route("recap", { tab: "stats", title: p => p.args[0] + "년 결산", render(el, p){
  const y = +p.args[0] || +today().slice(0, 4), d = recapOf(y), ys = yearsList(), n = d.rs.length, now = y === +today().slice(0, 4);
  if (!n){ put(el, h`${head({ title: `${y}년 결산`, back: true })}<div class="wrap">${empty(`${y}년에는 기록이 없습니다`)}${sec("다른 해", reel(y))}</div>`); return; }
  const W = w => h`<a href="${workLink(w)}">${w.title}</a>`, big = (a, b, c) => h`<div class="rc"><small>${a}</small><b>${b}</b>${c ? h`<span>${c}</span>` : ""}</div>`;
  put(el, h`${head({ title: `${y}년 결산`, back: true })}
    <div class="rc-top"><div class="mosaic">${d.ws.filter(w => w.poster).slice(-28).map(w => pimg(w.poster, "w185"))}</div>
      <div class="rc-h"><b>${y}</b><p>${n}편, ${num(d.hrs)}시간</p></div></div>
    <div class="wrap">
      <p class="lead">${y}년${now ? "에는 지금까지" : "에는"} <b>${n}번</b> 봤고, 그중 <b>${d.s.th}번</b>은 극장이었습니다.${d.hrs > 47 ? ` 쉬지 않고 틀면 ${Math.round(d.hrs / 24)}일이 걸립니다.` : ""}</p>
      <div class="btns"><a class="btn main" href="#/story/recap/${y}">${ic("image")}결산 이미지 만들기</a><a class="btn" href="#/stats/${y}">자세한 통계</a></div>
      ${d.best.length ? sec(`${y}년에 가장 좋았던 작품`, h`<div class="strip">${d.best.slice(0, 10).map(w => tile(w, { cap: h`<span class="tc one">${w.title}</span><span class="tc"><b class="rt">${ic("star")}${rateText(w.rate)}</b></span>` }))}</div>`) : h`<p class="alert">별점을 남긴 작품이 없어 '가장 좋았던 작품'을 고르지 못했습니다. <a href="#/rate">별점 매기기</a></p>`}
      <div class="rcs">
        ${d.mon ? big("가장 많이 본 달", `${d.mon[0]}월`, `${d.mon[1]}편`) : ""}
        ${d.place ? big("가장 자주 간 극장", d.place[0], `${d.place[1]}번`) : ""}
        ${d.dir && d.dir[1] > 1 ? big("가장 많이 본 감독", h`<a href="#/by/dirs/${encodeURIComponent(d.dir[2])}">${d.dir[0]}</a>`, d.dir[3].map(w => w.title).slice(0, 4).join(", ")) : ""}
        ${d.act && d.act[1] > 1 ? big("가장 자주 만난 배우", h`<a href="#/by/cast/${encodeURIComponent(d.act[2])}">${d.act[0]}</a>`, d.act[3].map(w => w.title).slice(0, 4).join(", ")) : ""}
        ${d.genre.length ? big("즐겨 본 장르", d.genre.map(x => x[0]).join(", "), d.genre.map(x => x[1] + "편").join(", ")) : ""}
        ${d.nations.length > 1 ? big("다녀온 나라", `${d.nations.length}곳`, d.nations.slice(0, 5).map(x => x[0]).join(", ")) : ""}
        ${d.day ? big("하루에 가장 많이 본 날", shortDate(d.day[0]), `${d.day[1]}편`) : ""}
        ${d.re ? big("여러 번 본 작품", W(d.re[0]), `${d.re[1]}번`) : ""}
        ${d.long ? big("가장 긴 영화", W(d.long), minutes(d.long.runtime)) : ""}
        ${d.old ? big("가장 오래된 작품", W(d.old), `${d.old.year}년`) : ""}
      </div>
      ${sec("처음과 마지막", h`<div class="strip two">${[d.first, d.last].map((r, i) => tile(r.w, { cls: "m", cap: h`<span class="tc one">${r.title}</span><span class="tc sub">${i ? (now ? "가장 최근" : "마지막") : "첫 작품"}, ${shortDate(r.date)}</span>` }))}</div>`)}
      ${sec("달마다", columns(Array.from({ length: 12 }, (_, i) => { const k = medSplit(d.rs.filter(r => +r.date.slice(5, 7) === i + 1)); return { ...k, label: i + 1, say: `${i + 1}월 ${k.n}편${k.n ? ` (${medSay(k)})` : ""}`, href: k.n ? `#/cal/${y}-${pad(i + 1)}` : "" }; }), { nums: 1 }))}
      ${sec(`${y}년에 본 모든 작품`, h`<div class="wall small">${d.ws.map(w => tile(w, { cap: false, size: "w185" }))}</div>`)}
      ${sec("다른 해", reel(y))}
    </div>`);
}});

FILEV.work = "3.01";
/* =====================================================================
   p-work.js - 작품 한 편
   본 작품이면 내 표들이, 안 본 작품이면 '봤어요'와 '볼 작품에 담기'가 먼저 나온다.
   검색, 홈, 달력, 통계 어디서 눌러도 이 화면으로 온다
   ===================================================================== */
route("w", { title: p => (findWork(keyFromLink(p.args[0] || "")) || {}).title || "작품", render(el, p){
  const key = keyFromLink(p.args[0] || ""), w = findWork(key);
  if (!w && S.moved.has(key)){ setTimeout(() => { if (cur() === p) go(workLink(S.moved.get(key)), { replace: true }); }, 0); return; }
  if (!w){
    const m = key.match(/^(movie|tv):(\d+)(?::(\d+))?$/);
    if (!m){ put(el, h`${head({ title: "", back: true })}<div class="wrap">${empty("작품을 찾지 못했습니다", "기록이 지워졌거나 작품 연결이 바뀌었을 수 있습니다", h`<a class="btn main" href="#/search">찾아보기</a>`)}</div>`); return; }
    put(el, h`${head({ title: "", back: true })}<div class="wrap loading"><i></i></div>`);
    fetchMeta(m[1], m[2], m[3]).then(x => { if (!p.el.isConnected) return; if (x){ p.st.w = workOf(x); _seenMeta.set(key, p.st.w); if (cur() === p) document.title = x.title + " | 주현 시네마테크"; paint(p); } else put(el, h`${head({ title: "", back: true })}<div class="wrap">${empty("TMDB에서 이 작품을 찾지 못했습니다", "번호가 바뀌었거나 지워진 작품입니다")}</div>`); })
      .catch(e => { if (p.el.isConnected) put(el, h`${head({ title: "", back: true })}<div class="wrap">${empty("작품 정보를 받지 못했습니다", e.message)}</div>`); });
    return;
  }
  const mine = w.rows && w.rows.length, logs = mine ? w.rows.slice().sort((a, b) => (b.date || "0").localeCompare(a.date || "0") || (b.time || "").localeCompare(a.time || "")) : [];
  const plans = logs.filter(r => isPlan(r, w.runtime) && r.status !== "중도포기"), past = logs.filter(r => !plans.includes(r));
  const facts = [w.year, w.type === "tv" ? (w.eps ? w.eps + "부작" : "") : minutes(w.runtime), w.nations.slice(0, 2).join(", "), w.grade].filter(Boolean);
  const wished = isWished(w);
  put(el, h`${head({ title: w.title, back: true, over: true })}
    <div class="bd">${w.backdrop ? raw(`<img src="${IMG}w1280${esc(w.backdrop)}" alt="">`) : ""}</div>
    <div class="wrap work">
      <div class="wk-top">${po(w, "w500")}
        <div class="wk-t"><h2>${w.title}${seasonTag(w)}</h2>${w.otitle && w.otitle !== w.title ? h`<p class="ot">${w.otitle}</p>` : ""}
          <p class="facts">${facts.map(x => h`<span>${x}</span>`)}</p>
          <p class="gs">${w.genres.map(g => h`<a href="#/by/genres/${encodeURIComponent(g)}">${g}</a>`)}</p></div></div>

      <div class="wk-act">
        ${mine && w.seen ? h`<div class="myrate"><span>내 별점</span><div data-star></div></div>` : ""}
        <div class="btns">
          ${mine ? h`${past.length || plans.length ? h`<button class="btn main" data-a="edit" data-no="${((w.rateRow || past[0] || plans[0])).no}">${ic("edit")}기록 고치기</button>` : ""}<button class="btn" data-a="again">${ic("plus")}${w.seen ? "또 봤어요" : "봤어요"}</button>`
            : h`<button class="btn main" data-a="again">${ic("check")}봤어요</button>`}
          ${mine && !wished ? h`<button class="btn sq" data-a="wish" aria-label="볼 작품에 담기">${ic("heart")}</button>` : h`<button class="btn ${wished ? "on" : ""}" data-a="wish" aria-pressed="${wished}">${ic("heart")}${wished ? "담아 둠" : "볼 작품"}</button>`}</div></div>

      ${!mine ? "" : !w.linked && !w.junk ? h`<p class="alert">TMDB 작품과 이어져 있지 않아 포스터와 출연 정보가 없습니다. <button class="tb" data-a="edit" data-no="${logs[0].no}">작품 이어 주기</button></p>`
        : w.junk ? h`<p class="alert">제목이 남아 있지 않은 기록입니다. <button class="tb" data-a="edit" data-no="${logs[0].no}">작품 찾아 주기</button></p>` : ""}

      ${plans.length ? sec("예매한 표", h`<div class="tks col">${plans.map(r => ticket(r, { plan: 1, a: "edit" }))}</div>`) : ""}
      ${past.length ? sec(past.length > 1 ? `내 기록 ${past.length}장` : "내 기록", h`<div class="tks col">${past.map(r => h`${r.status === "중도포기" ? h`<p class="note">보다 만 작품입니다. 통계에는 넣지 않습니다.</p>` : ""}${ticket(r, { a: "edit" })}`)}</div>
        <p class="hint">표를 누르면 고칠 수 있습니다.</p><p class="acts">${past.some(r => r.date) ? h`<button class="tb" data-a="cal">${ic("cal")}캘린더에 넣기</button>` : ""}<a class="tb" href="#/story/w/${encodeURIComponent(p.args[0])}">${ic("image")}이미지로 만들기</a>${past.length > 1 ? h`<button class="tb" data-a="merge">${ic("list")}겹친 기록 합치기</button>` : ""}</p>`) : ""}

      <div data-story>${w.overview ? h`<p class="ov">${w.overview}</p>` : ""}</div>
      ${w.dirs.length ? sec(w.type === "tv" ? "만든 사람" : "감독", h`<div class="ppl">${w.dirs.map(d => personChip(d, "dirs"))}</div>`) : ""}
      ${w.cast.length ? sec("출연", h`<div class="ppl">${w.cast.map(c => personChip(c, "cast"))}</div>`) : ""}
      <div data-more></div>
      ${w.id ? h`<p class="links"><a href="https://www.themoviedb.org/${w.type}/${w.id}" target="_blank" rel="noopener">TMDB${ic("ext")}</a><a href="https://pedia.watcha.com/ko-KR/search?query=${encodeURIComponent(w.title)}" target="_blank" rel="noopener">왓챠피디아${ic("ext")}</a></p>` : ""}
    </div>`);

  const st = $("[data-star]", el);
  if (st) starInput(st, w.rate, v => rateWork(w, v), { none: "별을 눌러 주세요", cls: "lg" });
  acts(el, {
    edit: b => editNo(b.dataset.no),
    again: () => openLog({ work: w }),
    wish: async b => { b.disabled = true; await toggleWish(w); if (b.isConnected) b.disabled = false; },
    cal: () => calSheet(past.filter(r => r.date)),
    merge: () => mergeSheet(past),
  });
  if (w.id) moreAbout(w, el);
}});

const _seenMeta = new Map();
const findWork = key => S.works.get(key) || (S.meta.has(key) ? workOf(S.meta.get(key)) : _seenMeta.get(key));

/* 이 사람 작품을 내가 몇 편 봤는지 함께 보여 준다 */
function personChip(p, role){
  const x = S.people.get(p.id || "n:" + p.name), n = x ? showUniq(uniq([...x.dirs, ...x.cast])).length : 0;
  return h`<a class="pp" href="#/by/${role}/${encodeURIComponent(p.id || "n:" + p.name)}"><b>${p.name}</b>${n > 1 ? h`<span>${n}편 봄</span>` : ""}</a>`;
}

/* 별점은 지금 작품 별점을 만든 회차에, 없으면 가장 최근 회차에 적는다 */
async function rateWork(w, v){
  const r = w.rateRow || w.views[0];
  if (!r) return false;
  const ok = await saveFields([r.no], { rate: v == null ? "" : String(v) }, { why: "별점을 남기려면 비밀번호가 필요합니다", quiet: true, done: v == null ? "별점을 지웠습니다" : `별점 ${rateText(v)}` });
  if (ok) changed();
  return ok;
}

/* TMDB 에서 줄거리, 볼 수 있는 곳, 시즌, 같은 시리즈, 비슷한 작품을 늦게 불러온다 */
async function moreAbout(w, el){
  const box = $("[data-more]", el), story = $("[data-story]", el);
  try {
    const d = await tmdb(`/${w.type}/${w.id}`, { append_to_response: "watch/providers,recommendations,videos" }, 48);
    if (!d || !box.isConnected) return;
    if (d.overview) put(story, h`<p class="ov">${d.overview}</p>`);
    freshen(w, d);
    const kr = ((d["watch/providers"] || {}).results || {}).KR || {}, on = providers(kr.flatrate), buy = providers([...(kr.rent || []), ...(kr.buy || [])]).filter(x => !on.includes(x));
    const vid = ((d.videos || {}).results || []).filter(v => v.site === "YouTube").sort((a, b) => /Trailer/.test(b.type) - /Trailer/.test(a.type))[0];
    const rec = ((d.recommendations || {}).results || []).map(x => fromSearch(x, x.media_type || w.type)).filter(x => x.poster).slice(0, 14);
    const seasons = w.type === "tv" ? (d.seasons || []).filter(s => s.season_number > 0) : [];
    put(box, h`
      ${on.length || buy.length || vid ? sec("볼 수 있는 곳", h`<p class="prov">${on.map(x => h`<b>${x}</b>`)}${buy.length ? h`<span>${on.length ? "" : ""}${buy.join(", ")}에서 빌리거나 사기</span>` : ""}${!on.length && !buy.length ? h`<span>지금 국내에서 볼 수 있는 곳을 찾지 못했습니다</span>` : ""}</p>
        ${vid ? h`<a class="btn" href="https://www.youtube.com/watch?v=${vid.key}" target="_blank" rel="noopener">${ic("play")}예고편</a>` : ""}${on.length || buy.length ? h`<p class="src">제공: JustWatch</p>` : ""}`) : ""}
      ${seasons.length > 1 ? sec("시즌", h`<div class="strip">${seasons.map(s => { const k = metaKey("tv", w.id, s.season_number), m = S.works.get(k); return tile({ key: k, title: `시즌 ${s.season_number}`, poster: s.poster_path || w.poster, rate: null, seen: 0 }, { cls: "m " + (m && m.seen ? "" : "dimmed"), cap: h`<span class="tc one">시즌 ${s.season_number}</span><span class="tc sub">${m && m.seen ? "봤음" : (s.air_date || "").slice(0, 4) || "예정"}</span>` }); })}</div>`) : ""}
      <div data-coll></div>
      ${rec.length ? sec("비슷한 작품", h`<div class="strip">${rec.map(x => { const m = S.works.get(x.key); return tile(m && m.seen ? m : x, { cls: "m", cap: h`<span class="tc one">${x.title}</span><span class="tc sub">${m && m.seen ? (m.rate != null ? `봤음, ${rateText(m.rate)}` : "봤음") : x.year}</span>` }); })}</div>`) : ""}`);
    if (d.belongs_to_collection){
      const c = await tmdb(`/collection/${d.belongs_to_collection.id}`, {}, 168), cb = $("[data-coll]", el);
      const l = ((c && c.parts) || []).map(x => fromSearch(x, "movie")).filter(x => x.poster).sort(byAsc(x => x.released || "9999"));
      if (cb && l.length > 1){ const seen = l.filter(x => (S.works.get(x.key) || {}).seen).length; put(cb, sec(c.name, h`<div class="strip">${l.map(x => { const m = S.works.get(x.key), ok = m && m.seen; return tile(ok ? m : x, { cls: "m " + (ok ? "" : "dimmed"), cap: h`<span class="tc one">${x.title}</span><span class="tc sub">${ok ? "봤음" : x.year || "예정"}</span>` }); })}</div>`, h`<span class="more">${l.length}편 중 ${seen}편 봄</span>`)); }
    }
  } catch (e){}
}
/* 포스터가 바뀌었거나, 적을 때는 없던 러닝타임이나 출연이 생겼으면 작품 정보를 새로 받아 둔다. 작품마다 한 번만 */
const _fresh = new Set();
async function freshen(w, d){
  const m = S.meta.get(w.key);
  if (!m || _fresh.has(w.key)) return;
  const late = !m.season && d.poster_path && d.poster_path !== m.poster, more = (!m.runtime && d.runtime) || (!m.cast && w.type === "movie");
  if (!late && !more) return;
  _fresh.add(w.key);
  try { const n = await fetchMeta(w.type, w.id, m.season); if (!n || !n.title) return; await learn(n); build(); keepMeta(true); if (!R.sheets.length) changed(); pushMeta(); } catch (e){}
}
const PROV = { "Netflix": "넷플릭스", "Netflix Standard with Ads": "넷플릭스", "Disney Plus": "디즈니+", "wavve": "웨이브", "Watcha": "왓챠", "TVING": "티빙", "Amazon Prime Video": "아마존프라임", "Apple TV": "애플TV", "Apple TV+": "애플TV+", "Apple TV Plus": "애플TV+", "Coupang Play": "쿠팡플레이", "Google Play Movies": "구글플레이" };
const providers = l => uniq((l || []).map(x => PROV[x.provider_name] || x.provider_name));

/* 겹친 기록 합치기. 정보가 많은 쪽을 남기고 빈칸만 채운다 */
const SRC_RANK = ["MY페이지", "예매", "Gmail", "티켓캡처", "넷플릭스", "앱입력", "가계부", "캘린더", "Weekly"];
function mergePlan(rows){
  const rank = r => { const i = SRC_RANK.findIndex(k => (r.src || "").includes(k)); return i < 0 ? 99 : i; };
  const full = r => ["plat", "place", "time", "eps", "rate", "review", "id"].filter(k => r[k]).length;
  const l = rows.slice().sort((a, b) => rank(a) - rank(b) || full(b) - full(a) || (a.date < b.date ? -1 : 1)), keep = l[0], rest = l.slice(1), f = {};
  if (isJunk(keep.title)){ const n = l.find(x => !isJunk(x.title)); if (n) f.title = n.title; }
  [["plat", "plat"], ["place", "place"], ["time", "time"], ["eps", "eps"], ["review", "review"], ["nflx", "nflx"], ["season", "season"], ["year", "year"]].forEach(([k, n]) => { if (!keep[k]){ const d = rest.find(o => o[k]); if (d) f[n] = d[k]; } });
  if (keep.rate == null){ const d = rest.find(o => o.rate != null); if (d) f.rate = String(d.rate); }
  if (!keep.id){ const d = rest.find(o => o.id); if (d){ f.tmdb = d.id; f.ntype = d.type; } }
  const join = (k, sep) => uniq(l.flatMap(x => (x[k] || "").split(sep.trim()).map(s => s.trim()).filter(Boolean))).join(sep);
  [["memo", " / "], ["note", " | "], ["src", " + "]].forEach(([k, sep]) => { const v = join(k, sep); if (v && v !== keep[k]) f[k] = v; });
  /* 상영 시각이 적힌 쪽 날짜가 실제로 본 날이다. 결제한 날과 하루 이틀 어긋나는 기록이 많다 */
  const timed = l.filter(x => x.time);
  if (l.every(x => x.eps || (x.w && x.w.type === "tv"))){ const ds = l.flatMap(x => [x.date, x.start]).filter(Boolean).sort(); f.start = ds[0]; f.date = ds[ds.length - 1]; }
  else if (timed.length === 1 && timed[0] !== keep){ f.date = timed[0].date; f.start = timed[0].date; }
  Object.keys(f).forEach(k => { if (f[k] === keep[k]) delete f[k]; });
  return { keep, rest, f };
}
async function mergeSheet(rows){
  const box = document.createElement("div");
  put(box, h`<p class="note">같은 관람이 두 번 적힌 줄을 골라 주세요. 정보가 많은 쪽을 남기고 나머지 줄은 지웁니다.</p>
    <div class="mlist">${rows.map((r, i) => h`<label class="chk line"><input type="checkbox" value="${r.no}" ${rows.length === 2 ? "checked" : ""}><span><b>${r.undated ? "날짜 모름" : dot(r.date) + " " + wdOf(r.date)}${r.time ? " " + r.time : ""}</b> ${[r.title, whereLine(r).a, whereLine(r).b].filter(Boolean).join(", ")} <small>번호 ${r.no}</small></span></label>`)}</div>
    <div class="btns stick"><button class="btn main" data-a="ok">합치기</button><button class="btn" data-close>그만두기</button></div>`);
  const s = await sheet({ title: "겹친 기록 합치기", body: box });
  acts(box, { ok: async () => {
    const l = $$("input:checked", box).map(i => S.byNo.get(i.value));
    if (l.length < 2){ toast("두 줄 이상 골라 주세요", { bad: true }); return; }
    if (await doMerge(l)) s.close();
  } });
}
async function doMerge(l){
  if (!await need("합치려면 비밀번호가 필요합니다")) return false;
  /* 가려 둔 칸(메모, 출처)도 잃지 않게 이어 붙인다. 화면에는 띄우지 않는다 */
  if (!S.priv){ try { const m = await fetchPrivate(); l = l.map(r => ({ ...r, ...(m[r.no] || {}) })); } catch (e){ toast(e.message, { bad: true }); return false; } }
  const { keep, rest, f } = mergePlan(l), after = { ...keep, ...f };
  const ok = await confirmSheet({ title: `${l.length}줄을 하나로 합칠까요`, ok: "합치기", body: h`<p><b>${dot(after.date)}${after.time ? " " + after.time : ""}</b> ${after.title}, ${after.place || after.plat || "장소 없음"}</p><p class="note">번호 ${keep.no} 줄을 남기고 ${rest.map(r => r.no).join(", ")}번 줄을 지웁니다.</p>` });
  if (!ok) return false;
  try {
    const d = await post({ action: "merge", primaryNo: String(keep.no), fields: f, deleteNos: rest.map(r => String(r.no)) });
    const H = S.raw.header, no = H.indexOf("no"), gone = new Set(rest.map(r => String(r.no)));
    const lost = S.raw.rows.filter(r => gone.has(String(r[no])));
    S.raw.rows = S.raw.rows.filter(r => !gone.has(String(r[no])));
    const shown = Object.fromEntries(Object.entries(f).filter(([k]) => S.priv || !PRIVATE_FIELDS.includes(k)));
    const old = patchRows([keep.no], shown);
    changed();
    toast("하나로 합쳤습니다", d.undo ? { act: "되돌리기", ms: 9000, fn: async () => { try { await post({ action: "undo", id: d.undo }); S.raw.rows.push(...lost); old.forEach(x => patchRows([x.no], x.fields)); changed(); toast("합치기 전으로 되돌렸습니다"); } catch (e){ toast(e.message, { bad: true }); } } } : {});
    return true;
  } catch (e){ toast("합치지 못했습니다. " + e.message, { bad: true }); return false; }
}
/* 캘린더에 뒤늦게 넣기 */
async function calSheet(rows){
  if (rows.length === 1) return calPut(rows);
  const box = document.createElement("div");
  put(box, h`<div class="mlist">${rows.map(r => h`<label class="chk line"><input type="checkbox" value="${r.no}" checked><span><b>${dot(r.date)} ${wdOf(r.date)}${r.time ? " " + r.time : ""}</b> ${calTitle(r)}</span></label>`)}</div><div class="btns"><button class="btn main" data-a="ok">캘린더에 넣기</button><button class="btn" data-close>그만두기</button></div>`);
  const s = await sheet({ title: "문화 캘린더에 넣기", body: box, cls: "small" });
  acts(box, { ok: async () => { const l = $$("input:checked", box).map(i => S.byNo.get(i.value)); await s.close(); if (l.length) calPut(l); } });
}
async function calPut(rows){
  if (!await need("캘린더에 넣으려면 비밀번호가 필요합니다")) return;
  try { const d = await addCalendar(rows.map(r => calEvent(r))); toast(d.added ? `캘린더에 ${d.added}건을 넣었습니다` : "캘린더에 이미 있는 일정입니다"); }
  catch (e){ toast("캘린더에 넣지 못했습니다. " + e.message, { bad: true }); }
}

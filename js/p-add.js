FILEV.add = "3.00";
/* =====================================================================
   p-add.js - 기록 남기기
   제목으로 찾아 적거나, 티켓 캡처와 넷플릭스 시청기록으로 여러 건을 한꺼번에 넣는다
   ===================================================================== */
route("add", { tab: "add", title: "기록 남기기", render(el, p){
  put(el, h`${head({ title: "기록 남기기" })}<div class="wrap">
    <label class="sf big">${ic("search")}<input type="search" value="${p.st.q || ""}" placeholder="무엇을 봤나요" autocomplete="off" enterkeyhint="search" aria-label="본 작품 찾기"></label>
    <div class="rows" data-out></div>
    <div data-idle>
      <div class="ways">
        <a href="#/ticket">${ic("ticket")}<span><b>티켓 캡처로 적기</b><small>예매 화면을 올리면 제목, 날짜, 극장을 읽어 옵니다</small></span></a>
        <a href="#/netflix">${ic("sheet")}<span><b>넷플릭스 시청기록 올리기</b><small>내려받은 CSV에서 새로 본 것만 골라 냅니다</small></span></a>
        <button data-a="stage" data-v="공연">${ic("stage")}<span><b>공연이나 전시 적기</b><small>달력에는 나오고 영화 통계에는 넣지 않습니다</small></span></button>
        <a href="#/rate">${ic("star")}<span><b>별점 몰아서 매기기</b><small>별점 없는 작품 ${num(seenWorks().filter(w => w.rate == null && !w.junk).length)}편</small></span></a>
      </div>
      ${S.wish.length ? sec("담아 둔 작품 가운데 본 것이 있나요", h`<div class="strip">${S.wish.map((x, i) => h`<button class="tile m" data-a="wish" data-i="${i}" aria-label="${x.title} 봤어요">${po({ title: x.title, poster: x.poster }, "w342")}<span class="tc one">${x.title}</span></button>`)}</div>`) : ""}
      <div data-now></div></div></div>`);
  const inp = $("input", el), out = $("[data-out]", el), idle = $("[data-idle]", el); let seq = 0, t, list = [];
  const run = async () => {
    const q = p.st.q = inp.value.trim(), n = ++seq; idle.hidden = !!q;
    if (!q){ put(out, ""); return; }
    try {
      const l = await searchTmdb(q); if (n !== seq) return; list = l;
      put(out, h`${l.map((w, i) => { const m = S.works.get(w.key) || (S.shows.get(w.key) || [])[0]; return h`<button class="hit" data-a="take" data-i="${i}">${po(w, "w92")}<span class="hit-m"><b>${w.title}</b><span>${[w.year, w.type === "tv" ? "시리즈" : "영화", w.otitle !== w.title ? w.otitle : ""].filter(Boolean).join(", ")}</span>${m && m.seen ? h`<span class="mine">${medDot(m.meds[0])}${m.seen}번 봄, 마지막 ${dot(m.last) || "날짜 모름"}</span>` : ""}</span></button>`; })}
        <button class="hit plainhit" data-a="hand">${ic("edit")}<span class="hit-m"><b>'${q}' 제목만 적기</b><span>TMDB에 없는 작품일 때</span></span></button>`);
    } catch (e){ if (n === seq) put(out, h`<p class="note">찾지 못했습니다. ${e.message}</p>`); }
  };
  inp.oninput = () => { clearTimeout(t); t = setTimeout(run, 280); };
  const clear = () => { p.st.q = ""; };
  acts(el, {
    take: b => openLog({ work: { ...list[+b.dataset.i], dirs: [], genres: [], nations: [], linked: true }, done: clear }),
    hand: () => openLog({ work: { key: "t:" + normT(inp.value), type: "", id: "", season: "", title: inp.value.trim(), year: "", dirs: [], genres: [], nations: [], poster: "" }, done: clear }),
    stage: b => openLog({ cat: b.dataset.v }),
    wish: b => { const x = S.wish[+b.dataset.i]; openLog({ work: { key: x.key, type: x.type, id: x.id, season: "", title: x.title, year: x.year, poster: x.poster, dirs: [], genres: [], nations: [], linked: !!x.id } }); },
    now: b => openLog({ work: { ...p.st.now[+b.dataset.i], dirs: [], genres: [], nations: [], linked: true } }),
  });
  if (p.st.q) run();
  nowPlaying().then(l => { const box = $("[data-now]", el); if (!box || !l.length) return; p.st.now = l.slice(0, 16); put(box, sec("지금 극장에 걸린 영화", h`<div class="strip">${p.st.now.map((w, i) => h`<button class="tile m" data-a="now" data-i="${i}" aria-label="${w.title} 봤어요">${po(w)}<span class="tc one">${w.title}</span></button>`)}</div>`)); }).catch(() => {});
}});

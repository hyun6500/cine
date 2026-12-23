FILEV.search = "3.00";
/* =====================================================================
   p-search.js - 찾기
   내 기록, 사람, 새 작품을 한 화면에서. 누르면 상세로 가고, 연필을 누르면 그 자리에서 고친다.
   상세에 다녀와도 찾던 말과 스크롤 자리가 그대로 남는다(화면을 지우지 않고 덮어 두기 때문)
   ===================================================================== */
function findMine(q){
  const s = q.toLowerCase().trim(), n = normT(s), c = isCho(s) ? s.replace(/\s/g, "") : "";
  const hit = [];
  allWorks().forEach(w => {
    let p = 0;
    if (c) p = w.cho.startsWith(c) ? 60 : w.cho.includes(c) ? 40 : 0;
    else if (n && w.findN === n) p = 100;
    else if (n && w.findN.startsWith(n)) p = 80;
    else if (w.find.includes(s) || (n && w.findN.includes(n))) p = 60;
    else if (w.dirs.some(x => x.name.toLowerCase().includes(s))) p = 30;
    else if (s.length > 1 && w.cast.some(x => x.name.toLowerCase().includes(s))) p = 26;
    else if (w.rows.some(r => `${r.place} ${r.plat} ${venueName(r.venue)}`.toLowerCase().includes(s))) p = 14;
    else if (w.genres.includes(q) || w.nations.includes(q)) p = 12;
    if (p) hit.push([p, w]);
  });
  return hit.sort((a, b) => b[0] - a[0] || (b[1].last || "").localeCompare(a[1].last || "")).map(x => x[1]);
}
function findPeople(q){
  const s = q.toLowerCase().trim(), c = isCho(s) ? s.replace(/\s/g, "") : "";
  if (s.length < 2) return [];
  return [...S.people.values()].filter(p => c ? cho(p.name).replace(/\s/g, "").includes(c) : p.name.toLowerCase().includes(s))
    .map(p => ({ p, n: showUniq(uniq([...p.dirs, ...p.cast])).length })).sort((a, b) => b.n - a.n).slice(0, 8);
}
const findStage = q => S.stage.filter(r => r.title.toLowerCase().includes(q.toLowerCase())).slice(0, 6);

route("search", { title: "찾기", render(el, p){
  const q = p.q.q || "";
  put(el, h`<header class="hd find"><button class="ib" data-goback aria-label="뒤로">${ic("back")}</button>
      <label class="sf">${ic("search")}<input type="search" value="${q}" placeholder="제목, 초성, 배우, 감독, 극장" autocomplete="off" enterkeyhint="search" aria-label="찾을 말"></label></header>
    <div class="wrap" data-out></div>`);
  const inp = $("input", el), out = $("[data-out]", el); let seq = 0, t1, t2;
  const draw = () => {
    const s = inp.value.trim(), n = ++seq;
    if (cur() !== p && s !== p.q.q) return;
    setHash(p, "#/search" + (s ? "?q=" + encodeURIComponent(s) : ""));
    if (!s){ put(out, startHints()); return; }
    const mine = findMine(s), ppl = findPeople(s), st = findStage(s), lim = p.st.all === s ? 999 : 12;
    put(out, h`
      ${mine.length ? h`<section class="sec"><div class="sec-h"><h2>내 기록 <i>${mine.length}</i></h2></div><div class="rows">${mine.slice(0, lim).map(w => workRow(w))}</div>
        ${mine.length > lim ? h`<button class="btn wide" data-a="all">${mine.length - lim}편 더 보기</button>` : ""}</section>` : ""}
      ${ppl.length ? sec("사람", h`<div class="ppl">${ppl.map(({ p: x, n: k }) => h`<a class="pp" href="#/by/${x.dirs.length >= x.cast.length ? "dirs" : "cast"}/${encodeURIComponent(x.key)}"><b>${x.name}</b><span>${k}편 봄</span></a>`)}</div>`) : ""}
      ${st.length ? sec("공연과 전시", h`<div class="rows">${st.map(r => h`<button class="hit plainhit" data-a="edit" data-no="${r.no}">${ic("ticket")}<span class="hit-m"><b>${r.title}</b><span>${[r.cat, dot(r.date), r.plat].filter(Boolean).join(", ")}</span></span></button>`)}</div>`) : ""}
      <section class="sec" data-new>${isCho(s) ? "" : h`<div class="sec-h"><h2>${mine.length ? "아직 안 본 작품" : "TMDB에서 찾은 작품"}</h2></div><div class="loading sm"><i></i></div>`}</section>`);
    clearTimeout(t2);
    if (!isCho(s)) t2 = setTimeout(async () => {
      const box = $("[data-new]", out);
      try {
        const l = (await searchTmdb(s)).filter(w => !(S.works.get(w.key) || {}).rows && !S.shows.has(w.key));
        if (n !== seq || !box.isConnected) return;
        p.st.l = l;
        put(box, l.length ? h`<div class="sec-h"><h2>${mine.length ? "아직 안 본 작품" : "TMDB에서 찾은 작품"}</h2></div><div class="rows">${l.slice(0, 14).map((w, i) => workRow(w, { sub: w.otitle !== w.title ? w.otitle : "",
          right: h`<button class="ib" data-a="log" data-i="${i}" aria-label="${w.title} 봤어요">${ic("plus")}</button><button class="ib ${isWished(w) ? "on" : ""}" data-a="wish" data-i="${i}" aria-label="${w.title} 볼 작품에 담기">${ic("heart")}</button>` }))}</div>`
          : mine.length ? "" : empty(`'${s}'에 맞는 작품이 없습니다`, "띄어쓰기를 바꾸거나 원제로 찾아보세요"));
      } catch (e){ if (n === seq && box.isConnected) put(box, h`<p class="note">새 작품은 찾지 못했습니다. ${e.message}</p>`); }
    }, 320);
  };
  inp.oninput = () => { clearTimeout(t1); t1 = setTimeout(draw, 110); };
  inp.onkeydown = e => { if (e.key === "Enter"){ inp.blur(); keepQuery(inp.value.trim()); } };
  out.addEventListener("click", e => { if (e.target.closest("a,button")) keepQuery(inp.value.trim()); }, true);
  acts(out, {
    edit: b => editNo(b.dataset.no), all: () => { p.st.all = inp.value.trim(); draw(); },
    log: b => openLog({ work: p.st.l[+b.dataset.i] }),
    wish: async b => { const on = await toggleWish(p.st.l[+b.dataset.i]); if (on != null && b.isConnected) b.classList.toggle("on", on); },
    say: b => { inp.value = b.dataset.v; draw(); }, forget: () => { pref.set("asked", []); draw(); },
  });
  draw();
  if (!q) setTimeout(() => inp.focus(), 50);
}, update(el, p){ const inp = $("input", el), y = window.scrollY; if (!inp) return false; inp.dispatchEvent(new Event("input")); setTimeout(() => window.scrollTo(0, y), 130); return true; } });

function keepQuery(s){ if (s.length < 2) return; pref.set("asked", uniq([s, ...pref.get("asked", [])]).slice(0, 8)); }
function startHints(){
  const asked = pref.get("asked", []), who = [...S.people.values()].map(p => [p, showUniq(uniq(p.cast)).length]).sort((a, b) => b[1] - a[1]).slice(0, 6), y = today().slice(0, 4);
  return h`${asked.length ? h`<section class="sec"><div class="sec-h"><h2>최근에 찾은 말</h2><button class="more" data-a="forget">지우기</button></div><div class="picks">${asked.map(a => h`<button class="pick" data-a="say" data-v="${a}">${a}</button>`)}</div></section>` : ""}
    ${sec("이렇게도 찾을 수 있어요", h`<div class="picks"><button class="pick" data-a="say" data-v="ㄱㅅㅊ">ㄱㅅㅊ</button><button class="pick" data-a="say" data-v="용산">용산</button><button class="pick" data-a="say" data-v="일본">일본</button><a class="pick" href="#/lib?rate=none">별점 없는 작품</a><a class="pick" href="#/lib?med=th&year=${y}">올해 극장에서 본 것</a><a class="pick" href="#/lib?drop=1">보다 만 것</a></div>`)}
    ${who.length ? sec("자주 만난 배우", h`<div class="ppl">${who.map(([p, n]) => h`<a class="pp" href="#/by/cast/${encodeURIComponent(p.key)}"><b>${p.name}</b><span>${n}편 봄</span></a>`)}</div>`) : ""}`;
}

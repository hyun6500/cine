FILEV.calendar = "3.02";
/* =====================================================================
   p-calendar.js - 달력
   하루 한 칸. 두 편이면 위아래, 세 편이면 위 하나 아래 둘, 네 편이면 넷으로 나눈다.
   [중요] 이 나누는 규칙은 css 의 .shot.n1~n4 와 story.js 의 shotRects 가 똑같이 지킨다. 한쪽을 바꾸면 다른 쪽도 맞출 것
   ===================================================================== */
const SHOT_MAX = 4;
const calRows = () => [...S.views.filter(r => r.date), ...S.plans, ...S.stage];
function shot(rs){
  return h`<span class="shot n${Math.min(rs.length, SHOT_MAX)}">${rs.slice(0, SHOT_MAX).map(r => { const w = r.w, st = !w; return h`<span class="sh ${w && w.good ? "good" : ""} ${st ? "stage" : ""}"><span>${w ? w.title : r.cat}</span>${w ? pimg(w.poster, "w185") : ""}</span>`; })}</span>`;
}

route("cal", { tab: "cal", title: "달력", render(el, p){
  const t = today(), ym = /^\d{4}-\d{2}$/.test(p.args[0] || "") ? p.args[0] : t.slice(0, 7), mode = pref.get("calView", "cal"), cat = p.st.cat || "";
  const all = calRows().filter(r => !cat || r.cat === cat), rows = all.filter(r => r.date.startsWith(ym));
  const by = {}; rows.forEach(r => (by[r.date] = by[r.date] || []).push(r)); Object.keys(by).forEach(d => by[d] = dayOrder(by[d]));
  const done = rows.filter(r => r.w && !S.plans.includes(r)), plan = rows.filter(r => S.plans.includes(r)), stage = rows.filter(r => !r.w), good = goodOf(done);
  const Y = +ym.slice(0, 4), M = +ym.slice(5), lead = new Date(Y, M - 1, 1).getDay(), days = new Date(Y, M, 0).getDate(), n = Math.ceil((lead + days) / 7) * 7;
  const move = k => { p.st.y = 0; setHash(p, "#/cal/" + k); paint(p); };
  const cats = uniq(calRows().map(r => r.cat));
  put(el, h`${head({ title: "달력", right: h`<button class="ib" data-a="mode" aria-label="${mode === "cal" ? "목록으로 보기" : "달력으로 보기"}">${ic(mode === "cal" ? "list" : "cal")}</button>` })}
    <div class="wrap">
      <div class="calh"><button class="ib" data-a="prev" aria-label="이전 달">${ic("back")}</button><button class="calm" data-a="pick"><b>${Y}년 ${M}월</b>${ic("down")}</button><button class="ib" data-a="next" aria-label="다음 달">${ic("next")}</button></div>
      <p class="calsum">${[done.length ? `${done.length}편` : "", plan.length ? `예매 ${plan.length}` : "", stage.length ? `공연과 전시 ${stage.length}` : ""].filter(Boolean).join(", ") || "기록이 없는 달입니다"}${ym !== t.slice(0, 7) ? h` <button class="tb" data-a="now">이번 달로</button>` : ""}</p>
      ${mode === "cal" ? h`<div class="calg" data-swipe>${WD.map((d, i) => h`<small class="${i === 0 ? "sun" : i === 6 ? "sat" : ""}">${d}</small>`)}${Array.from({ length: n }, (_, i) => {
          const d = i - lead + 1; if (d < 1 || d > days) return h`<span class="cell out"></span>`;
          const k = `${ym}-${pad(d)}`, rs = by[k] || [], cls = [i % 7 === 0 ? "sun" : i % 7 === 6 ? "sat" : "", rs.length ? "has" : "", k === t ? "today" : "", rs.length && rs.every(r => S.plans.includes(r)) ? "plan" : ""].join(" ");
          return rs.length ? h`<button class="cell ${cls}" data-a="day" data-d="${k}" aria-label="${M}월 ${d}일, ${rs.map(r => r.title).join(", ")}">${shot(rs)}<b>${d}</b>${rs.length > SHOT_MAX ? h`<i class="plus">+${rs.length - SHOT_MAX}</i>` : ""}</button>` : h`<span class="cell ${cls}"><b>${d}</b></span>`; })}</div>
        <div class="btns mid">${rows.length ? h`<a class="btn" href="#/story/cal/${ym}">${ic("image")}이 달을 스토리로</a>` : ""}${choose([["", "모든 분류"], ...cats.map(c => [c, c])], cat, "data-cat", "분류")}</div>
        ${good.length ? sec("좋았던 영화", h`<div class="gdl">${good.map(r => h`<a href="${workLink(r.w)}"><small>${ym.slice(5)}.${r.date.slice(8)}</small><b>${r.w.title}${seasonTag(r.w)}</b><span>${(r.w.dirs[0] || {}).name || ""}</span><i>${rateText(r.w.rate)}</i></a>`)}</div>`, h`<span class="more">별점 ${GOOD_RATE} 이상</span>`) : ""}`
      : h`<div data-tl></div><div data-end></div>`}
    </div>`);
  acts(el, {
    prev: () => move(ymAdd(ym, -1)), next: () => move(ymAdd(ym, 1)), now: () => move(t.slice(0, 7)), pick: () => monthSheet(ym, move),
    mode: () => { pref.set("calView", mode === "cal" ? "list" : "cal"); paint(p); },
    day: b => { const rs = by[b.dataset.d]; if (rs.length === 1) rs[0].w ? go(workLink(rs[0].w)) : openLog({ row: rs[0] }); else daySheet(b.dataset.d); },
    edit: b => editNo(b.dataset.no),
  });
  const c = $("[data-cat]", el); if (c) c.onchange = e => { p.st.cat = e.target.value; paint(p); };
  const sw = $("[data-swipe]", el); if (sw) swipe(sw, d => move(ymAdd(ym, d)));
  if (mode !== "cal") timeline(el, p, all.filter(r => r.date.slice(0, 7) <= ym));
}});

/* 옆으로 밀어 달 넘기기 */
function swipe(el, fn){
  let x = 0, y = 0, on = false;
  el.addEventListener("touchstart", e => { on = e.touches.length === 1; x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
  el.addEventListener("touchend", e => { if (!on) return; const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.8) fn(dx < 0 ? 1 : -1); }, { passive: true });
}

/* 달 고르기: 해마다 열두 칸, 많이 본 달이 진하다 */
async function monthSheet(ym, done){
  const m = {}; S.views.forEach(r => { if (r.date) m[r.date.slice(0, 7)] = (m[r.date.slice(0, 7)] || 0) + 1; });
  const ys = uniq([...Object.keys(m).map(k => +k.slice(0, 4)), +today().slice(0, 4), +ym.slice(0, 4)]).sort((a, b) => b - a), max = Math.max(...Object.values(m), 1);
  const s = await sheet({ title: "달 고르기", cls: "tall", body: h`<div class="mp">${ys.map(y => h`<h3>${y}년 <i>${Object.keys(m).filter(k => k.startsWith(y + "-")).reduce((a, k) => a + m[k], 0)}편</i></h3><div>${Array.from({ length: 12 }, (_, i) => { const k = `${y}-${pad(i + 1)}`, n = m[k] || 0; return raw(`<button class="${k === ym ? "on" : ""}" data-m="${k}" style="background:rgba(244,188,79,${n ? .1 + n / max * .5 : .03})"><b>${i + 1}월</b><small>${n || ""}</small></button>`); })}</div>`)}</div>` });
  s.box.onclick = async e => { const b = e.target.closest("[data-m]"); if (b){ await s.close(); done(b.dataset.m); } };
}

/* 목록으로 보기 */
function timeline(el, p, list){
  const l = list.slice().sort((a, b) => b.date.localeCompare(a.date) || dayOrder([a, b]).indexOf(b) * 2 - 1), box = $("[data-tl]", el), end = $("[data-end]", el); let i = 0, last = "";
  const add = () => {
    let out = "", c = 0;
    while (i < l.length && (c < 60 || l[i].date.slice(0, 7) === last)){
      const r = l[i++], k = r.date.slice(0, 7); c++;
      if (k !== last){ last = k; out += h`<h3 class="tlm">${ymName(k)} <i>${l.filter(x => x.w && !S.plans.includes(x) && x.date.startsWith(k)).length}편</i></h3>`; }
      out += tlRow(r);
    }
    box.insertAdjacentHTML("beforeend", out);
    if (i < l.length) p.off = whenSeen(end, add, "900px");
  };
  add(); if (!l.length) put(box, empty("이 달까지의 기록이 없습니다"));
}
function tlRow(r){
  const w = r.w, p = whereLine(r);
  return h`<div class="hit tl">${raw(`<span class="tl-d"><b>${+r.date.slice(8)}</b><small>${wdOf(r.date)}</small></span>`)}${w ? raw(`<a href="${esc(workLink(w))}" class="hit-a">`) : raw(`<button class="hit-a" data-a="edit" data-no="${esc(r.no)}">`)}${w ? po(w, "w92") : h`<span class="po np stage"><span class="pt">${r.cat}</span></span>`}<span class="hit-m"><b>${w ? w.title : r.title}${w ? seasonTag(w) : ""}</b><span>${[p.a, r.time, span(r)].filter(Boolean).join(", ")}</span>${r.rate != null ? h`<span class="mine"><em>${ic("star")}${rateText(r.rate)}</em></span>` : ""}</span>${raw(w ? "</a>" : "</button>")}<button class="ib" data-a="edit" data-no="${r.no}" aria-label="${r.title} 고치기">${ic("edit")}</button></div>`;
}

/* 하루에 여러 편 본 날. 꾹 눌러 끌면 순서가 바뀐다 */
async function daySheet(d){
  const box = document.createElement("div");
  const draw = () => { const rs = dayOrder(calRows().filter(r => r.date === d)); put(box, h`<p class="note">${rs.length > 1 ? "꾹 눌러 끌면 순서를 바꿀 수 있습니다." : ""}</p><div class="tks col srt">${rs.map(r => r.w ? ticket(r, { title: 1, poster: 1, plan: S.plans.includes(r), href: workLink(r.w) }) : ticket(r, { title: 1, a: "edit" }))}</div>`); };
  draw();
  const s = await sheet({ title: longDate(d), body: box });
  acts(box, { edit: b => editNo(b.dataset.no) });
  sortable($(".srt", box), async nos => {
    if (!await need("순서를 저장하려면 비밀번호가 필요합니다")){ draw(); return; }
    const old = nos.map(no => [no, S.byNo.get(no).ord]);
    nos.forEach((no, i) => patchRows([no], { ord: String(i + 1) }));
    changed();
    try { await post({ action: "reorder", items: nos.map((no, i) => ({ no: +no, ord: i + 1 })) }); toast("순서를 저장했습니다"); }
    catch (e){ old.forEach(([no, o]) => patchRows([no], { ord: o })); changed(); draw(); toast("순서를 저장하지 못했습니다. " + e.message, { bad: true }); }
  });
}
/* 바로 잡으면 목록을 넘길 수 없으므로 0.4초 누르고 있을 때부터 끈다 */
function sortable(list, done){
  let it = null, t = 0, drag = false, moved = false, y0 = 0;
  const end = ok => { clearTimeout(t); if (it) it.classList.remove("held"); if (drag && ok && moved) done($$("[data-no]", list).map(x => x.dataset.no)); it = null; drag = false; };
  list.addEventListener("pointerdown", e => { it = e.target.closest("[data-no]"); if (!it) return; y0 = e.clientY; moved = false; t = setTimeout(() => { drag = true; it.classList.add("held"); try { navigator.vibrate && navigator.vibrate(12); it.setPointerCapture(e.pointerId); } catch (x){} }, 400); });
  list.addEventListener("pointermove", e => {
    if (!it) return;
    if (!drag){ if (Math.abs(e.clientY - y0) > 8) end(false); return; }
    moved = true;
    const o = $$("[data-no]", list).filter(x => x !== it).find(x => { const b = x.getBoundingClientRect(); return e.clientY < b.top + b.height / 2; });
    o ? list.insertBefore(it, o) : list.appendChild(it);
  });
  list.addEventListener("touchmove", e => { if (drag) e.preventDefault(); }, { passive: false });
  list.addEventListener("pointerup", () => end(true)); list.addEventListener("pointercancel", () => end(false));
  list.addEventListener("dragstart", e => e.preventDefault()); list.addEventListener("contextmenu", e => { if (drag || t) e.preventDefault(); });
  list.addEventListener("click", e => { if (moved){ e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
}

FILEV.form = "3.00";
/* =====================================================================
   form.js - 기록 한 장을 적는 창
   새로 적기와 고치기가 같은 창을 쓴다. 고칠 때는 바뀐 칸만 보낸다.
   그래서 가려 둔 칸(메모, 좌석)이 빈값으로 덮이는 일이 없다
   ===================================================================== */

/* 자주 간 곳이 먼저 나온다. 최근 2년을 두 배로 친다 */
function platRank(){
  const cut = addDays(today(), -730), m = {};
  S.views.forEach(r => { const k = r.venue.brand || r.plat; if (k) m[k] = (m[k] || 0) + (r.date > cut ? 2 : 1); });
  const own = Object.keys(m).filter(k => THEATERS.includes(k) || OTTS.includes(k)).sort((a, b) => m[b] - m[a]);
  return uniq([...own, ...OTTS.slice(0, 9), ...THEATERS]);
}
const branchRank = brand => tally(S.rows.filter(r => r.venue.brand === brand && r.venue.branch && !r.venue.closed), r => r.venue.branch).map(x => x[0]);

function freshForm(w, o){
  return { cat: o.cat || (w && w.type === "tv" ? "시리즈" : "영화"), date: o.date || today(), nodate: !!o.nodate, start: "", time: o.time || "", eps: "", season: (w && w.season) || "",
    plat: o.plat || "", branch: "", hall: "", place: o.place || "", rate: o.rate ?? null, review: "", nflx: "", memo: "", seat: "", status: "완료", cal: false };
}
function rowForm(r){
  const v = r.venue;
  return { cat: r.cat, date: r.date, nodate: r.undated, start: r.start !== r.date ? r.start : "", time: r.time, eps: r.eps, season: r.season,
    plat: v.brand || r.plat, branch: v.branch, hall: v.hall, place: v.brand ? "" : r.place, rate: r.rate, review: r.review, nflx: r.nflx, memo: r.memo, seat: r.seat, status: r.status, cal: false };
}
const formPlace = f => THEATERS.includes(f.plat) ? (f.branch || f.hall ? [f.plat, f.branch, f.hall].filter(Boolean).join(" ") : "") : f.place.trim();

async function openLog(o){
  const r = o.row || null, edit = !!r;
  let w = edit ? (r.w || null) : o.work || null;
  const f = edit ? rowForm(r) : freshForm(w, o), base = { ...f };
  const title0 = edit ? r.title : "";
  let relink = null, more = false, seasons = null, saving = false;
  const stage = () => STAGE.includes(f.cat);

  const box = document.createElement("form");
  box.className = "log"; box.noValidate = true;
  const s = await sheet({ title: edit ? "기록 고치기" : f.date > today() ? "예매한 영화 적기" : "본 기록 적기", body: box, cls: "tall", onClose: o.onClose });

  const paint = () => {
    const theater = THEATERS.includes(f.plat), plats = platRank(), show = more ? plats : plats.slice(0, 8);
    if (f.plat && !show.includes(f.plat) && plats.includes(f.plat)) show.push(f.plat);
    const other = f.plat && !plats.includes(f.plat), future = !f.nodate && f.date && isPlan({ date: f.date, time: f.time }, w && w.runtime);
    const t = relink || w, tv = t && t.type === "tv";
    put(box, h`
      <div class="lg-w">${t ? po(t, "w185") : h`<span class="po np"><span class="pt">${title0 || "?"}</span></span>`}
        <div><b>${t ? t.title : title0 || (stage() ? "" : "작품을 골라 주세요")}</b>
          <span>${t ? [t.year, (t.dirs || []).map ? (t.dirs || []).map(p => p.name).slice(0, 2).join(", ") : ""].filter(Boolean).join(", ") : ""}</span>
          ${stage() ? h`<label class="f"><span>이름</span><input name="title" value="${f.title ?? (w ? w.title : title0)}" placeholder="공연이나 전시 이름"></label>`
            : h`<button type="button" class="tb" data-a="swap">${ic("search")}${edit ? (t && t.linked ? "작품 바꾸기" : "TMDB에서 작품 찾기") : "다른 작품 고르기"}</button>`}</div></div>
      ${relink && edit && r.w && r.w.rows.length > 1 ? h`<label class="chk"><input type="checkbox" name="all"><span>같은 작품으로 묶인 기록 ${r.w.rows.length}건을 모두 바꾸기</span></label>` : ""}

      <fieldset><legend>언제</legend>
        ${f.nodate ? "" : h`<div class="row"><label class="f"><span>${tv ? "다 본 날" : "본 날"}</span><input type="date" name="date" value="${f.date}"></label>
          ${theater || stage() || f.time ? h`<label class="f w1"><span>시각</span><input type="time" name="time" value="${f.time}"></label>` : ""}</div>
          ${edit ? "" : h`<div class="picks">${[["오늘", today()], ["어제", addDays(today(), -1)], ["그제", addDays(today(), -2)]].map(([n, d]) => h`<button type="button" class="pick ${f.date === d ? "on" : ""}" data-a="day" data-v="${d}">${n}</button>`)}</div>`}`}
        ${future ? h`<p class="note">앞으로 볼 영화로 적습니다. 상영이 끝날 때까지 통계에는 넣지 않습니다.</p>` : ""}
        <label class="chk"><input type="checkbox" name="nodate" ${f.nodate ? "checked" : ""}><span>언제 봤는지 기억나지 않음</span></label>
        ${tv ? h`<div class="row"><label class="f"><span>보기 시작한 날</span><input type="date" name="start" value="${f.start}"></label><label class="f w1"><span>본 회차</span><input name="eps" inputmode="numeric" value="${f.eps}" placeholder="${t.eps || ""}"></label></div>
          ${seasons && seasons.length > 1 ? h`<div class="f"><span>시즌</span>${pick(seasons.map(x => [x.n, `${x.n} (${x.y || "예정"})`]), f.season, "season")}</div>` : edit && f.season ? h`<label class="f w1"><span>시즌</span><input name="season" inputmode="numeric" value="${f.season}"></label>` : ""}` : ""}
      </fieldset>

      <fieldset><legend>어디서</legend>
        <div class="picks">${show.map(p => h`<button type="button" class="pick ${f.plat === p ? "on" : ""}" data-a="plat" data-v="${p}">${p}</button>`)}
          <button type="button" class="pick ${other ? "on" : ""}" data-a="other">${other ? f.plat : "직접 적기"}</button>${more ? "" : h`<button type="button" class="pick ghost" data-a="more">더 보기</button>`}</div>
        ${f.typing ? h`<label class="f"><span>본 곳</span><input name="plat" value="${f.plat}" placeholder="예: 친구 집, 비행기"></label>` : ""}
        ${theater && !SINGLE.has(f.plat) ? h`<div class="f"><span>지점</span>${pick(branchRank(f.plat).slice(0, 8), f.branch, "branch")}<input name="branch" value="${f.branch}" placeholder="다른 지점이면 적어 주세요" aria-label="지점"></div>` : ""}
        ${theater ? h`<div class="row"><label class="f"><span>상영관</span><input name="hall" value="${f.hall}" placeholder="예: 5관, IMAX관"></label>${!edit || (S.priv && verOk(S.server || "0")) ? h`<label class="f"><span>좌석</span><input name="seat" value="${f.seat}" placeholder="예: H7"></label>` : ""}</div>`
          : f.plat && !OTTS.includes(f.plat) || f.place ? h`<label class="f"><span>자세한 장소</span><input name="place" value="${f.place}"></label>` : ""}
      </fieldset>

      ${future ? "" : h`<fieldset><legend>어땠나요</legend>
        <div class="bigstar" data-star></div>
        <label class="f"><span>한 줄 감상</span><input name="review" value="${f.review}" maxlength="200" placeholder="기억하고 싶은 한 줄"></label>
        ${f.plat === "넷플릭스" || f.nflx ? h`<div class="f"><span>넷플릭스에 남긴 평가</span>${pick([["", "없음"], ...NFLX], f.nflx, "nflx")}</div>` : ""}
      </fieldset>`}

      <fieldset><legend>그 밖</legend>
        <div class="row"><label class="f"><span>분류</span><select name="cat">${[...SCOPE, ...STAGE].map(c => h`<option ${c === f.cat ? "selected" : ""}>${c}</option>`)}</select></label>
          ${stage() || future ? "" : h`<label class="f"><span>끝까지 봤나요</span><select name="status"><option value="완료" ${f.status === "중도포기" ? "" : "selected"}>봤어요</option><option value="중도포기" ${f.status === "중도포기" ? "selected" : ""}>보다 말았어요</option></select></label>`}</div>
        ${edit && !S.priv ? h`<p class="note">메모와 좌석은 가려 두었습니다. <button type="button" class="tb" data-a="priv">${ic("eye")}보기</button></p>` : h`<label class="f"><span>메모 (잠금을 풀어야 보입니다)</span><input name="memo" value="${f.memo}"></label>`}
        ${!f.nodate && f.date && !edit ? h`<label class="chk"><input type="checkbox" name="cal" ${f.cal ? "checked" : ""}><span>문화 캘린더에도 넣기</span></label>` : ""}
      </fieldset>

      <p class="err" role="alert"></p>
      <div class="btns stick"><button class="btn main">${edit ? "고치기" : "적기"}</button>${edit ? h`<button type="button" class="btn" data-a="del">${ic("trash")}지우기</button>` : h`<button type="button" class="btn" data-close>그만두기</button>`}</div>`);
    const st = $("[data-star]", box);
    if (st) starInput(st, f.rate, v => { f.rate = v; }, { none: "별을 눌러 주세요" });
  };

  box.oninput = e => { const n = e.target.name; if (!n || e.target.type === "checkbox" || e.target.tagName === "SELECT") return; f[n] = e.target.value; };
  box.onchange = e => {
    const n = e.target.name;
    if (n === "nodate" || n === "cal"){ f[n] = e.target.checked; if (n === "nodate"){ f.date = f.nodate ? "" : f.date || base.date || today(); paint(); } }
    else if (n === "cat" || n === "status"){ f[n] = e.target.value; if (n === "cat") paint(); }
    else if (n === "date" || n === "time") paint();
  };
  acts(box, {
    day: b => { f.date = b.dataset.v; paint(); },
    plat: b => { f.plat = f.plat === b.dataset.v ? "" : b.dataset.v; f.typing = false; if (f.plat !== base.plat){ f.branch = ""; f.hall = ""; } paint(); },
    other: () => { f.typing = true; if (platRank().includes(f.plat)) f.plat = ""; paint(); $("[name=plat]", box).focus(); },
    more: () => { more = true; paint(); },
    branch: b => { f.branch = f.branch === b.dataset.v ? "" : b.dataset.v; paint(); },
    nflx: b => { f.nflx = b.dataset.v; paint(); },
    season: b => { f.season = b.dataset.v; const x = seasons.find(q => String(q.n) === f.season); if (x && !edit) f.eps = String(x.e || ""); paint(); },
    priv: async () => { try { if (await showPrivate()){ const n = S.byNo.get(String(r.no)); f.memo = base.memo = n.memo; f.seat = base.seat = n.seat; paint(); } } catch (e){ toast(e.message, { bad: true }); } },
    swap: async () => {
      const p = await pickWork({ q: edit && !(w && w.linked) ? title0 : "", title: edit ? "어떤 작품인가요" : "작품 고르기" });
      if (!p) return;
      if (edit) relink = p; else w = p;
      if (p.type === "tv" && ["영화"].includes(f.cat)) f.cat = "시리즈";
      if (p.type === "movie" && ["시리즈", "드라마"].includes(f.cat)) f.cat = "영화";
      f.season = ""; seasons = null; paint(); loadSeasons();
    },
    del: async () => {
      if (!await confirmSheet({ title: "이 기록을 지울까요", bad: true, ok: "지우기", body: h`<p>${r.undated ? "날짜 모름" : longDate(r.date)}, ${r.title}</p><p class="note">지운 뒤 바로 나오는 '되돌리기'로 살릴 수 있습니다.</p>` })) return;
      if (await deleteRow(r)) s.close("deleted");
    },
  });

  async function loadSeasons(){
    const t = relink || w;
    if (!t || t.type !== "tv" || !t.id) return;
    try {
      const d = await tmdb(`/tv/${t.id}`, { append_to_response: "aggregate_credits,content_ratings" });
      seasons = (d.seasons || []).filter(x => x.season_number > 0).map(x => ({ n: x.season_number, y: (x.air_date || "").slice(0, 4), e: x.episode_count }));
      if (!edit && !f.eps && seasons.length === 1) f.eps = String(seasons[0].e || "");
      if (!edit && seasons.length > 1 && !f.season){ const done = seasons.filter(x => x.y); f.season = String((done[done.length - 1] || seasons[0]).n); f.eps = String((done[done.length - 1] || seasons[0]).e || ""); }
      paint();
    } catch (e){}
  }

  box.onsubmit = async e => {
    e.preventDefault();
    if (saving) return;
    const err = m => { $(".err", box).textContent = m; $(".err", box).scrollIntoView({ block: "center" }); };
    if (!f.nodate && !f.date) return err("본 날을 골라 주세요. 기억나지 않으면 아래 칸을 켜 주세요.");
    const name = stage() ? (f.title ?? (w ? w.title : title0)).trim() : "";
    if (stage() && !name) return err("이름을 적어 주세요.");
    if (!stage() && !w && !edit) return err("작품을 먼저 골라 주세요.");
    if (f.start && f.date && f.start > f.date) return err("시작한 날이 다 본 날보다 늦습니다.");
    const b = $(".btn.main", box);
    saving = true; b.disabled = true; b.textContent = "저장하는 중";
    try {
      if (edit) await submitEdit(name); else await submitNew(name);
    } catch (x){ err(x.message); }
    saving = false;
    if (b.isConnected){ b.disabled = false; b.textContent = edit ? "고치기" : "적기"; }
  };

  async function submitNew(name){
    if (!await need("기록을 넣으려면 비밀번호가 필요합니다")) return;
    let m = null;
    if (w && w.id && !stage()){ const k = metaKey(w.type, w.id, f.season); m = S.meta.get(k) || await fetchMeta(w.type, w.id, f.season).catch(() => null); }
    const row = {
      date: f.nodate ? "" : f.date, start: f.nodate ? "" : f.start || f.date, cat: f.cat, plat: f.plat, place: formPlace(f), title: stage() ? name : (m || w).title,
      eps: f.eps, time: f.time, src: o.src || "앱입력", memo: f.memo, seat: f.seat, rate: f.rate == null ? "" : String(f.rate), review: f.review.trim(), nflx: f.nflx,
      year: m ? m.year : (w && w.year) || "", dirT: m ? m.dirs : "", genreT: m ? m.genres : "", nation: m ? m.nations : "",
      tmdb: stage() ? "" : (w && w.id) || "", ntype: stage() ? "" : (w && w.type) || "", tmdbStatus: !stage() && w && w.id ? "앱검색확정" : "", season: f.season, status: f.nodate ? "날짜미상" : f.status,
    };
    const d = await addRows([row], { metas: [m] });
    if (!d) return;
    if (!d.added){ await s.close("dup"); toast("같은 기록이 이미 있어 넣지 않았습니다", { bad: true }); return; }
    let cal = "";
    if (f.cal && row.date){ try { const c = await addCalendar([calEvent({ ...row, w: m ? workOf(m) : w })]); cal = c && c.added ? " 캘린더에도 넣었습니다." : " 캘린더에는 이미 있었습니다."; } catch (x){ cal = " 캘린더에는 넣지 못했습니다. " + x.message; } }
    await s.close("added");
    const nr = S.byNo.get(String(d.nos[0])), to = nr && nr.w && workLink(nr.w);
    toast(`'${row.title}' 적었습니다.${cal}`, to && location.hash !== to ? { act: "보기", fn: () => go(to) } : {});
    if (o.done) o.done(nr);
  }

  async function submitEdit(name){
    const ch = {};
    [["date", "date"], ["time", "time"], ["eps", "eps"], ["cat", "cat"], ["review", "review"], ["nflx", "nflx"], ["season", "season"]].forEach(([k, n]) => { if (f[k] !== base[k]) ch[n] = f[k].trim ? f[k].trim() : f[k]; });
    if (f.start !== base.start || f.date !== base.date) ch.start = f.nodate ? "" : f.start || f.date;
    if (f.nodate !== base.nodate || f.status !== base.status){ ch.status = f.nodate ? "날짜미상" : f.status === "날짜미상" ? "완료" : f.status; if (f.nodate) ch.date = ""; }
    if (f.rate !== base.rate) ch.rate = f.rate == null ? "" : String(f.rate);
    if (f.plat !== base.plat) ch.plat = f.plat.trim();
    if (["plat", "branch", "hall", "place"].some(k => f[k] !== base[k])) ch.place = formPlace(f);
    if (S.priv){ if (f.memo !== base.memo) ch.memo = f.memo.trim(); if (f.seat !== base.seat) ch.seat = f.seat.trim(); }
    if (stage() && name !== title0) ch.title = name;
    let nos = [r.no];
    if (relink){
      const m = await fetchMeta(relink.type, relink.id, f.season).catch(() => null);
      if (m) await learn(m);
      const x = m || relink;
      const l = { title: x.title, tmdb: relink.id, ntype: relink.type, year: x.year || "", dirT: m ? m.dirs : "", genreT: m ? m.genres : "", nation: m ? m.nations : "", tmdbStatus: "앱검색확정", dir: "", genre: "" };
      const all = $("[name=all]", box) && $("[name=all]", box).checked;
      if (all){
        const rs = r.w.rows, ds = rs.map(q => q.date).filter(Boolean).sort();
        if (!await confirmSheet({ title: `기록 ${rs.length}건을 한꺼번에 바꿀까요`, ok: "모두 바꾸기", body: h`<p>모두 '${x.title}'(으)로 바꿉니다.</p><p class="note">번호 ${rs.map(q => q.no).join(", ")}<br>본 날 ${dot(ds[0])}부터 ${dot(ds[ds.length - 1])}까지</p>` })) return;
        if (!await saveFields(rs.map(q => q.no), l, { done: false, quiet: true })) return;
      } else Object.assign(ch, l);
      pushMeta();
    }
    if (!Object.keys(ch).length){ await s.close(); if (relink){ changed(); toast("고쳤습니다"); } return; }
    if (!await need("고치려면 비밀번호가 필요합니다")) return;
    await s.close("saved");
    await saveFields(nos, ch, { done: `'${ch.title || r.title}' 기록을 고쳤습니다` });
  }

  paint(); loadSeasons();
}

/* 번호로 고치기 창 열기 */
const editNo = no => { const r = S.byNo.get(String(no)); if (r) openLog({ row: r }); };

/* ---------- 작품 고르기 ----------
   TMDB 에서 찾는다. 없는 작품이면 제목만 적어 넣을 수 있다 */
function pickWork(o = {}){
  return new Promise(async ok => {
    const s = await sheet({ title: o.title || "작품 고르기", cls: "tall", onClose: v => ok(v || null), body: h`
      <div class="find"><label class="sf">${ic("search")}<input type="search" placeholder="제목으로 찾기" value="${o.q || ""}" enterkeyhint="search" aria-label="작품 제목"></label></div><div class="rows" data-out></div>` });
    const inp = $("input", s.box), out = $("[data-out]", s.box); let seq = 0, list = [];
    const run = async () => {
      const q = inp.value.trim(), n = ++seq;
      if (!q){ put(out, h`<p class="note">한국어 제목이나 원제를 적어 주세요.</p>`); return; }
      try {
        const l = await searchTmdb(q);
        if (n !== seq) return;
        list = l;
        put(out, h`${l.map((w, i) => h`<button type="button" class="hit" data-a="take" data-i="${i}">${po(w, "w92")}<span class="hit-m"><b>${w.title}</b><span>${[w.year, w.type === "tv" ? "시리즈" : "영화"].filter(Boolean).join(", ")}</span>${w.otitle && w.otitle !== w.title ? h`<span>${w.otitle}</span>` : ""}</span></button>`)}
          ${o.manual === false ? "" : h`<button type="button" class="hit plainhit" data-a="hand">${ic("edit")}<span class="hit-m"><b>'${q}' 제목만 적기</b><span>TMDB에 없는 작품일 때</span></span></button>`}`);
      } catch (e){ if (n === seq) put(out, h`<p class="note">찾지 못했습니다. ${e.message}</p>`); }
    };
    let t; inp.oninput = () => { clearTimeout(t); t = setTimeout(run, 300); };
    acts(out, {
      take: b => s.close({ ...list[+b.dataset.i], dirs: [], genres: [], nations: [], linked: true }),
      hand: () => s.close({ key: "t:" + normT(inp.value), type: "", id: "", season: "", title: inp.value.trim(), year: "", dirs: [], genres: [], nations: [], poster: "", linked: false }),
    });
    setTimeout(() => inp.focus(), 60); run();
  });
}

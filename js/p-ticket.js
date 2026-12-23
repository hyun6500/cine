FILEV.ticket = "3.00";
/* =====================================================================
   p-ticket.js - 티켓 캡처로 적기
   사진을 줄여 서버(Gemini)로 보내 읽고, TMDB 와 맞춰 본 뒤, 확인하고 저장한다.
   [중요] 사진은 읽는 데만 쓰고 어디에도 남기지 않는다. 예매번호와 이름이 찍혀 있기 때문이다
   ===================================================================== */
function shrink(file, max = 1400){
  return new Promise((ok, no) => {
    const im = new Image(), url = URL.createObjectURL(file);
    im.onload = () => { URL.revokeObjectURL(url); const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); ok({ name: file.name, mime: "image/jpeg", data: c.toDataURL("image/jpeg", .82).split(",")[1] }); };
    im.onerror = () => { URL.revokeObjectURL(url); no(new Error(`'${file.name}' 사진을 열지 못했습니다`)); };
    im.src = url;
  });
}
/* 티켓에는 연도가 없고 요일만 있다. 월, 일, 요일이 맞는 해 가운데 오늘과 가장 가까운 날을 먼저 고른다.
   예매한 표를 미리 올리기도 하므로 앞으로 두 달까지는 후보에 넣는다 */
function yearsFor(m, d, wd, now = today()){
  if (!m || !d) return [];
  const out = [], y0 = +now.slice(0, 4);
  for (let y = y0 + 1; y >= 2010; y--){
    const x = new Date(y, m - 1, d); if (x.getMonth() !== m - 1) continue;
    const s = ymdOf(x), k = dayDiff(now, s);
    if (k > 62 || (wd && WD[x.getDay()] !== wd)) continue;
    out.push([y, Math.abs(k)]);
  }
  return out.sort((a, b) => a[1] - b[1]).map(x => x[0]);
}
const TK_BRAND = b => THEATERS.find(t => normT(t) === normT(b)) || ({ "메가박스중앙": "메가박스", "롯데": "롯데시네마", "씨네큐": "씨네Q" })[b] || (b && b !== "기타" ? b : "");
function ticketOf(t, img){
  if (t.error) return { error: t.error, detail: t.detail || "", name: t.name || "", img };
  const ys = /^20\d\d$/.test(t.year) ? [+t.year] : yearsFor(+t.month, +t.day, t.weekday), date = t.month && t.day ? `${ys[0] || today().slice(0, 4)}-${pad(t.month)}-${pad(t.day)}` : "", plat = TK_BRAND(t.brand);
  const c = { title: String(t.title || "").trim(), date, ys, md: date.slice(5), wd: t.weekday || "", time: hhmm(t.time), end: hhmm(t.end_time), plat, branch: String(t.branch || "").replace(new RegExp("^" + plat + "\\s*"), "").trim(), hall: String(t.hall || "").trim(), seat: String(t.seats || "").trim(), people: +t.people || 0, name: t.name || "", w: null, on: true };
  return judge(c);
}
const tkPlace = c => [c.plat, c.branch, c.hall].filter(Boolean).join(" ");
/* 이미 적은 표인지. 날짜와 시각이 다르면 따로 본 것이다 */
function judge(c){
  if (!c.title || !c.date){ c.st = "check"; c.on = false; return c; }
  const same = r => c.w && r.id ? r.id === c.w.id : normT(r.title) === normT(c.title);
  const hit = S.rows.find(r => r.date === c.date && same(r) && (!c.time || !r.time || r.time === c.time));
  c.hit = hit ? hit.no : ""; c.st = hit ? "have" : S.rows.some(same) ? "again" : "new"; if (hit) c.on = false;
  return c;
}
const TK_STATE = { new: "새 기록", again: "다시 본 영화", have: "이미 적은 표", check: "빈칸을 채워 주세요" };

route("ticket", { tab: "add", title: "티켓 캡처로 적기", render(el, p){
  const st = p.st; st.l = st.l || [];
  const pickN = st.l.filter(c => !c.error && c.on && c.title && c.date), bad = st.l.filter(c => c.error);
  put(el, h`${head({ title: "티켓 캡처로 적기", back: true, plain: true })}<div class="wrap tkp">
    <label class="drop ${st.l.length ? "slim" : ""}">${ic("camera")}<b>${st.l.length ? "사진 더 올리기" : "예매 화면이나 티켓 사진 고르기"}</b><span>한 번에 12장까지. 사진은 읽는 데만 쓰고 저장하지 않습니다.</span><input type="file" accept="image/*" multiple></label>
    ${st.busy ? h`<p class="working" role="status"><i></i>${st.busy}</p>` : ""}
    ${st.l.map((c, i) => c.error ? h`<div class="tkc bad"><div><b>${c.name || "사진"}</b><p>${c.error}</p>${c.detail ? h`<p class="note">${c.detail}</p>` : ""}</div></div>`
      : h`<div class="tkc ${c.on ? "" : "off"}"><label class="chk"><input type="checkbox" data-on="${i}" ${c.on ? "checked" : ""} aria-label="이 표 적기"></label>${po(c.w || { title: c.title || "?" }, "w185")}
        <div class="tkc-b"><label class="f"><span>제목</span><input data-i="${i}" name="title" value="${c.title}" placeholder="제목을 읽지 못했습니다"></label>
          <p class="tkc-w">${c.find ? "TMDB에서 찾는 중" : c.w ? h`${[c.w.year, c.w.dirs && c.w.dirs[0] ? c.w.dirs[0].name : ""].filter(Boolean).join(", ")} <button class="tb" data-a="pick" data-i="${i}">바꾸기</button>` : h`<button class="tb" data-a="pick" data-i="${i}">${c.amb ? `같은 제목이 ${c.amb}편 있습니다. 골라 주세요` : "TMDB 작품과 이어 주기"}</button>`}</p>
          <div class="row"><label class="f"><span>날짜</span><input type="date" data-i="${i}" name="date" value="${c.date}"></label><label class="f w1"><span>시각</span><input type="time" data-i="${i}" name="time" value="${c.time}"></label></div>
          ${c.ys.length > 1 ? h`<div class="f"><span>어느 해인가요 (${+c.md.slice(0, 2)}월 ${+c.md.slice(3)}일${c.wd ? ` ${c.wd}요일` : ""})</span><div class="picks">${c.ys.slice(0, 5).map(y => h`<button type="button" class="pick ${c.date.slice(0, 4) === String(y) ? "on" : ""}" data-a="year" data-i="${i}" data-v="${y}">${y}</button>`)}</div></div>` : ""}
          <div class="row"><label class="f"><span>극장</span><input data-i="${i}" name="plat" value="${c.plat}"></label><label class="f"><span>지점</span><input data-i="${i}" name="branch" value="${c.branch}"></label></div>
          <div class="row"><label class="f"><span>상영관</span><input data-i="${i}" name="hall" value="${c.hall}"></label><label class="f"><span>좌석</span><input data-i="${i}" name="seat" value="${c.seat}"></label></div>
          <p class="st ${c.st}">${TK_STATE[c.st]}${c.hit ? ` (번호 ${c.hit})` : ""}${c.date > today() ? ", 앞으로 볼 표" : ""}</p></div></div>`)}
    ${bad.some(c => c.img) && !st.busy ? h`<button class="btn wide" data-a="retry">${ic("redo")}읽지 못한 ${bad.filter(c => c.img).length}장 다시 읽기</button>` : ""}
    ${st.l.some(c => !c.error) ? h`<label class="chk"><input type="checkbox" data-cal ${pref.get("tkCal", true) ? "checked" : ""}><span>문화 캘린더에도 넣기${pickN[0] ? h`<small>일정 이름은 '${calTitle({ title: pickN[0].title, plat: pickN[0].plat, place: tkPlace(pickN[0]) })}'처럼 적힙니다</small>` : ""}</span></label>
      <div class="btns stick"><button class="btn main" data-a="save" ${pickN.length && !st.busy ? "" : "disabled"}>${pickN.length ? `${pickN.length}장 적기` : "적을 표를 골라 주세요"}</button></div>` : ""}</div>`);

  $("input[type=file]", el).onchange = e => readTickets(p, [...e.target.files].slice(0, 12));
  const c0 = $("[data-cal]", el); if (c0) c0.onchange = e => pref.set("tkCal", e.target.checked);
  $$("[data-on]", el).forEach(x => x.onchange = () => { st.l[+x.dataset.on].on = x.checked; repaint2(p); });
  $$(".tkc input[data-i]", el).forEach(x => x.onchange = () => {
    const c = st.l[+x.dataset.i], was = c[x.name]; c[x.name] = x.value.trim();
    if (x.name === "title" && was !== c.title){ c.w = null; c.amb = 0; const o = judge(c); if (!was && o.st !== "have") c.on = true; matchTicket(p, c); }
    else { const on = c.on; judge(c); if (c.st !== "have" && c.st !== "check") c.on = on || !was; }
    repaint2(p);
  });
  acts(el, {
    year: b => { const c = st.l[+b.dataset.i]; c.date = `${b.dataset.v}-${c.md}`; c.on = true; judge(c); repaint2(p); },
    pick: async b => { const c = st.l[+b.dataset.i], w = await pickWork({ q: c.title, title: "어떤 영화인가요", manual: false }); if (!w) return; await useWork(c, w); repaint2(p); },
    retry: () => readAgain(p), save: b => saveTickets(p, b),
  });
}});
function repaint2(p){ if (cur() !== p) return; const y = scrollY; paint(p); scrollTo(0, y); }

async function readTickets(p, files){
  if (!files.length || !await need("티켓을 읽으려면 비밀번호가 필요합니다")) return;
  const st = p.st; st.busy = "사진을 준비하고 있습니다"; repaint2(p);
  let imgs; try { imgs = await Promise.all(files.map(f => shrink(f))); } catch (e){ st.busy = ""; repaint2(p); toast(e.message, { bad: true }); return; }
  const add = await ocrAll(p, imgs);
  dropTwins(add, st.l); st.l.push(...add); st.busy = ""; repaint2(p);
  add.forEach(c => { if (!c.error) matchTicket(p, c); });
}
/* 석 장씩 보낸다. 한 묶음이 실패해도 앞에서 읽은 것은 남긴다 */
async function ocrAll(p, imgs){
  const out = [];
  for (let i = 0; i < imgs.length; i += 3){
    const part = imgs.slice(i, i + 3);
    p.st.busy = `티켓을 읽고 있습니다 (${i + part.length}/${imgs.length}장). 한 장에 5초쯤 걸립니다`; repaint2(p);
    try { const d = await post({ action: "ocr", images: part }); part.forEach((im, k) => out.push(ticketOf((d.tickets || [])[k] || { error: "결과가 오지 않았습니다", name: im.name }, im))); }
    catch (e){ part.forEach(im => out.push(ticketOf({ error: "읽지 못했습니다. " + e.message, name: im.name }, im))); }
  }
  return out;
}
async function readAgain(p){
  if (!await need("티켓을 읽으려면 비밀번호가 필요합니다")) return;
  const st = p.st, bad = st.l.filter(c => c.error && c.img), good = st.l.filter(c => !(c.error && c.img));
  const add = await ocrAll(p, bad.map(c => c.img)); dropTwins(add, good); st.l = [...good, ...add]; st.busy = ""; repaint2(p);
  add.forEach(c => { if (!c.error) matchTicket(p, c); });
}
/* 같은 회차를 두 번 캡처했으면(예매 내역과 티켓) 하나만 고른 채로 둔다 */
function dropTwins(add, had){
  const k = c => [normT(c.title), c.date, c.time].join("|"), s = new Set(had.filter(c => !c.error).map(k)); let n = 0;
  add.forEach(c => { if (c.error || !c.title) return; if (s.has(k(c))){ c.on = false; n++; } s.add(k(c)); });
  if (n) toast(`같은 회차로 보이는 ${n}장은 빼 두었습니다`);
}
/* 제목이 똑같은 영화가 하나일 때만 저절로 잇는다. '마더'처럼 이름이 같은 다른 영화가 있기 때문이다 */
async function matchTicket(p, c){
  if (!c.title) return;
  c.find = true; repaint2(p);
  try { const l = (await searchTmdb(c.title, "movie")).filter(w => normT(w.title) === normT(c.title)); if (l.length === 1) await useWork(c, l[0]); else c.amb = l.length; } catch (e){}
  c.find = false; repaint2(p);
}
async function useWork(c, w){
  const m = await fetchMeta("movie", w.id).catch(() => null);
  c.m = m; c.w = m ? workOf(m) : { ...w, dirs: [], genres: [], nations: [] }; c.title = c.w.title; c.amb = 0;
  const on = c.on; judge(c); if (c.st !== "have" && c.st !== "check") c.on = on || c.st === "new" && !c.touched;
}
async function saveTickets(p, b){
  const l = p.st.l.filter(c => !c.error && c.on && c.title && c.date);
  if (!l.length) return;
  b.disabled = true; b.textContent = "저장하는 중";
  const rows = l.map(c => ({ date: c.date, start: c.date, cat: "영화", plat: c.plat, place: tkPlace(c), title: c.title, eps: "", time: c.time, src: "티켓캡처(앱)", memo: c.people > 1 ? c.people + "인" : "", seat: c.seat, rate: "", review: "",
    year: c.m ? c.m.year : (c.w && c.w.year) || "", dirT: c.m ? c.m.dirs : "", genreT: c.m ? c.m.genres : "", nation: c.m ? c.m.nations : "", tmdb: c.w ? c.w.id : "", ntype: c.w ? "movie" : "", tmdbStatus: c.w ? "티켓판독확정" : "", season: "", status: "완료", nflx: "" }));
  try {
    const d = await addRows(rows, { metas: l.map(c => c.m) });
    if (!d){ b.disabled = false; repaint2(p); return; }
    let cal = "";
    if ($("[data-cal]", p.el) && $("[data-cal]", p.el).checked && d.added) try { const x = await addCalendar(d.idx.map(i => calEvent({ ...rows[i], w: l[i].w }, { endTime: l[i].end, seat: l[i].seat }))); cal = x && x.added ? `, 캘린더에 ${x.added}건` : ""; } catch (e){ cal = `. 캘린더에는 넣지 못했습니다(${e.message})`; }
    p.st.l = [];
    toast(`${d.added}장을 적었습니다${d.skipped ? ` (이미 있던 ${d.skipped}장은 뺐습니다)` : ""}${cal}`, { ms: 5000 });
    go("#/", { replace: true });
  } catch (e){ toast("저장하지 못했습니다. " + e.message, { bad: true }); repaint2(p); }
}

FILEV.netflix = "3.02";
/* =====================================================================
   p-netflix.js - 넷플릭스 시청기록 올리기
   넷플릭스 계정에서 받은 CSV 를 시리즈(시즌별)와 영화로 묶고, 이미 있는 것은 빼고 보여 준다.
   보다가 이어서 본 시리즈는 새 줄을 만들지 않고 있던 줄의 회차와 날짜를 늘릴 수 있다
   ===================================================================== */
/* "제목: 시즌 2: 3화" / "제목: 리미티드 시리즈: 8화" / "제목: 5화" */
function nfTitle(t){
  const a = t.split(": ");
  for (let i = 1; i < a.length; i++){
    const m = a[i].match(/^(?:시즌|파트|Season|Part)\s*(\d+)$/i);
    if (m) return { series: a.slice(0, i).join(": "), season: +m[1], ep: a.slice(i + 1).join(": ") };
    if (/^(리미티드 시리즈|시리즈|Limited Series)$/i.test(a[i])) return { series: a.slice(0, i).join(": "), season: 1, ep: a.slice(i + 1).join(": "), limited: true };
  }
  if (a.length > 1 && /^(\d+[화회]|에피소드\s*\d+|챕터\s*\d+|제\s*\d+\s*[화회])/.test(a[a.length - 1])) return { series: a.slice(0, -1).join(": "), season: 1, ep: a[a.length - 1] };
  return null;
}
function nfDate(s){
  s = String(s || "").trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)) || (m = s.match(/^(\d{4})[.\/]\s*(\d{1,2})[.\/]\s*(\d{1,2})/)) || (m = s.match(/^(\d{2})\.\s*(\d{1,2})\.\s*(\d{1,2})/))) return `${m[1].length === 2 ? "20" + m[1] : m[1]}-${pad(m[2])}-${pad(m[3])}`;
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/))) return `${m[3].length === 2 ? "20" + m[3] : m[3]}-${pad(m[1])}-${pad(m[2])}`;
  return "";
}
function nfGroup(text){
  const t = parseCSV(text); if (!t.length) throw new Error("빈 파일입니다");
  const H = t[0].map(x => x.replace(/^\uFEFF/, "").trim().toLowerCase()), ti = H.findIndex(x => x === "title" || x === "제목"), di = H.findIndex(x => x === "date" || x === "날짜");
  if (ti < 0 || di < 0) throw new Error("제목(Title)과 날짜(Date) 칸이 없습니다. 넷플릭스 시청기록 CSV인지 확인해 주세요");
  const g = {}, out = [];
  t.slice(1).forEach(r => {
    const title = (r[ti] || "").trim(), date = nfDate(r[di]); if (!title || !date) return;
    const x = nfTitle(title);
    if (!x){ out.push({ kind: "movie", title, date, start: date, season: "", eps: "" }); return; }
    const k = normT(x.series) + "|" + x.season, o = g[k] = g[k] || { kind: "series", title: x.series, season: String(x.season), dates: [], no: [], limited: x.limited };
    o.dates.push(date); const m = (x.ep || "").match(/(\d+)\s*[화회]|(?:에피소드|챕터)\s*(\d+)/); if (m) o.no.push(+(m[1] || m[2]));
  });
  Object.values(g).forEach(o => { o.dates.sort(); out.push({ kind: "series", title: o.title, season: o.season, start: o.dates[0], date: o.dates[o.dates.length - 1], eps: String(o.no.length ? Math.max(...o.no, o.dates.length) : o.dates.length) }); });
  return out.sort(byDesc(c => c.date)).map(nfJudge);
}
/* 있던 기록과 견준다. 영화는 날짜가 다르면 다시 본 것이고, 시리즈는 회차가 늘었으면 이어 본 것이다 */
function nfJudge(c){
  const same = r => c.w ? r.id === c.w.id && r.type === c.w.type : normT(r.title) === normT(c.title), l = S.rows.filter(r => SCOPE.includes(r.cat) && same(r));
  if (c.kind === "movie"){ const d = l.find(r => r.date === c.date || (r.date && Math.abs(dayDiff(r.date, c.date)) <= 1 && r.med === "ott")); c.hit = d || l[0] || null; c.st = d ? "have" : l.length ? "again" : "new"; }
  else { const s = l.filter(r => String(r.season || 1) === c.season).sort(byDesc(r => r.date))[0]; c.hit = s || null; c.st = !s ? "new" : s.date && c.date > s.date && +c.eps > (+s.eps || 0) ? "more" : "have"; }
  if (!c.touched) c.on = c.st === "new" || c.st === "again";
  return c;
}
const NF_STATE = { new: "새 기록", again: "다시 봄", more: "이어 봄", have: "이미 있음" };

route("netflix", { tab: "add", title: "넷플릭스 시청기록", render(el, p){
  const st = p.st, l = st.l || [], show = st.show || "fresh", n = k => l.filter(c => k === "fresh" ? c.st !== "have" : c.st === k).length, list = l.map((c, i) => [c, i]).filter(([c]) => show === "all" || c.st !== "have"), on = l.filter(c => c.on);
  put(el, h`${head({ title: "넷플릭스 시청기록", back: true, plain: true })}<div class="wrap">
    <label class="drop ${l.length ? "slim" : ""}">${ic("sheet")}<b>${l.length ? "다른 파일 고르기" : "CSV 파일 고르기"}</b><span>넷플릭스 웹사이트의 계정, 프로필, 시청 기록 맨 아래 '모두 다운로드'에서 받을 수 있습니다.</span><input type="file" accept=".csv,text/csv"></label>
    ${st.err ? h`<p class="alert">${st.err}</p>` : ""}
    ${l.length ? h`${seg([["fresh", "새로 넣을 것", n("fresh")], ["all", "전체", l.length]], show, "show")}
      ${st.busy ? h`<p class="working" role="status"><i></i>${st.busy}</p>` : ""}
      ${list.length ? "" : empty("새로 본 것이 없습니다", "이 파일에 있는 작품은 모두 적혀 있습니다")}
      <div class="rows nf">${list.slice(0, st.lim || 80).map(([c, i]) => h`<div class="hit ${c.on ? "" : "off"}"><label class="chk"><input type="checkbox" data-on="${i}" ${c.on ? "checked" : ""} aria-label="${c.title} 넣기"></label>${po(c.w || { title: c.title }, "w92")}
        <span class="hit-m"><b>${c.w ? c.w.title : c.title}${c.season && c.kind === "series" ? h`<em class="sn">시즌 ${c.season}</em>` : ""}</b><span>${c.start === c.date ? dot(c.date) : `${dot(c.start)}부터 ${dot(c.date)}까지`}${c.eps ? `, ${c.eps}화` : ""}</span>
          <span class="st ${c.st}">${NF_STATE[c.st]}${c.st === "more" ? ` (${c.hit.eps || "?"}화까지 적혀 있음, 번호 ${c.hit.no})` : c.st === "again" ? ` (지난번 ${dot(c.hit.date) || "날짜 모름"})` : ""}</span></span>
        <button class="tb" data-a="pick" data-i="${i}">${c.w ? "바꾸기" : c.amb ? `${c.amb}편 중 고르기` : c.find ? "찾는 중" : "작품 찾기"}</button></div>`)}</div>
      ${list.length > (st.lim || 80) ? h`<button class="btn wide" data-a="more">${list.length - (st.lim || 80)}건 더 보기</button>` : ""}
      <div class="btns stick"><button class="btn main" data-a="save" ${on.length ? "" : "disabled"}>${on.length ? `${on.length}건 넣기` : "넣을 것을 골라 주세요"}</button></div>` : ""}</div>`);
  $("input[type=file]", el).onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { st.l = nfGroup(await f.text()); st.err = ""; } catch (x){ st.l = []; st.err = x.message; }
    paint(p); matchNetflix(p);
  };
  $$("[data-on]", el).forEach(x => x.onchange = () => { const c = l[+x.dataset.on]; c.on = x.checked; c.touched = true; repaint2(p); });
  acts(el, {
    show: b => { st.show = b.dataset.v; paint(p); }, more: () => { st.lim = (st.lim || 80) + 120; repaint2(p); },
    pick: async b => { const c = l[+b.dataset.i], w = await pickWork({ q: c.title, title: "어떤 작품인가요", manual: false }); if (!w) return; c.w = w; c.amb = 0; nfJudge(c); await nfMeta(c); repaint2(p); },
    save: b => saveNetflix(p, b),
  });
}});
async function nfMeta(c){ if (!c.w || !c.w.id) return; const m = await fetchMeta(c.w.type, c.w.id, c.kind === "series" && c.w.type === "tv" ? c.season : "").catch(() => null); if (m){ c.m = m; c.w = workOf(m); c.w.key = metaKey(m.type, m.id); } }
async function matchNetflix(p){
  const st = p.st, l = (st.l || []).filter(c => c.st !== "have" && !c.w); let k = 0;
  for (const c of l){
    if (st.l.indexOf(c) < 0) return;                       // 다른 파일로 바꿨다
    st.busy = `TMDB에서 작품을 찾고 있습니다 (${++k}/${l.length})`; c.find = true;
    try { const q = c.title.replace(/\(.*?\)/g, "").trim(), f = (await searchTmdb(q, c.kind === "series" ? "tv" : "movie")).filter(w => normT(w.title) === normT(q)); if (f.length === 1){ c.w = f[0]; nfJudge(c); if (c.st !== "have") await nfMeta(c); } else c.amb = f.length; } catch (e){}
    c.find = false; if (k % 4 === 0 || k === l.length) repaint2(p);
  }
  st.busy = ""; repaint2(p);
}
async function saveNetflix(p, b){
  const l = p.st.l.filter(c => c.on), add = l.filter(c => c.st !== "more"), more = l.filter(c => c.st === "more");
  if (more.length && !await confirmSheet({ title: `${more.length}건은 있던 기록을 늘립니다`, ok: "계속", body: h`<ul class="plain">${more.map(c => h`<li>번호 ${c.hit.no}, ${c.hit.title}: ${dot(c.hit.date)} ${c.hit.eps || "?"}화에서 ${dot(c.date)} ${c.eps}화로</li>`)}</ul>` })) return;
  if (!await need("기록을 넣으려면 비밀번호가 필요합니다")) return;
  b.disabled = true; b.textContent = "저장하는 중";
  const rows = add.map(c => ({ date: c.date, start: c.start, cat: c.kind === "series" ? "시리즈" : "영화", plat: "넷플릭스", place: "", title: c.w ? c.w.title : c.title, eps: c.eps, time: "", src: "넷플릭스CSV(앱)", memo: "", rate: "", review: "",
    year: c.m ? c.m.year : (c.w && c.w.year) || "", dirT: c.m ? c.m.dirs : "", genreT: c.m ? c.m.genres : "", nation: c.m ? c.m.nations : "", tmdb: c.w ? c.w.id : "", ntype: c.w ? c.w.type : "", tmdbStatus: c.w ? "앱검색확정" : "", season: c.kind === "series" ? c.season : "", status: "완료", nflx: "" }));
  try {
    const d = rows.length ? await addRows(rows, { metas: add.map(c => c.m) }) : { added: 0, skipped: 0 };
    if (!d){ repaint2(p); return; }
    if (more.length){ await post({ action: "update", updates: more.map(c => ({ nos: [String(c.hit.no)], fields: { date: c.date, eps: c.eps } })) }); more.forEach(c => patchRows([c.hit.no], { date: c.date, eps: c.eps })); changed(); }
    p.st.l = [];
    toast([d.added ? `${d.added}건을 넣었습니다` : "", more.length ? `${more.length}건을 늘렸습니다` : "", d.skipped ? `이미 있던 ${d.skipped}건은 뺐습니다` : ""].filter(Boolean).join(", "), { ms: 5000 });
    go("#/", { replace: true });
  } catch (e){ toast("저장하지 못했습니다. " + e.message, { bad: true }); repaint2(p); }
}

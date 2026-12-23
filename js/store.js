FILEV.store = "3.02";
/* =====================================================================
   store.js - 저장고
   시트에서 온 표(S.raw)가 원본이고, 화면이 쓰는 값은 모두 build() 가 다시 만든다.
   고칠 때도 원본 표를 고치고 build() 를 부른다. 그래야 어느 화면도 옛값을 들고 있지 않는다
   ===================================================================== */

/* ---------- 기기 저장 ----------
   같은 주소를 쓰는 다른 앱들과 localStorage 5MB 를 나눠 쓰지 않으려고 IndexedDB 에 둔다 */
const db = (() => {
  let p = null;
  const open = () => p || (p = new Promise((ok, no) => {
    const r = indexedDB.open("cine3", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kv");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  }));
  const run = (mode, f) => open().then(d => new Promise((ok, no) => {
    const q = f(d.transaction("kv", mode).objectStore("kv"));
    q.onsuccess = () => ok(q.result === undefined ? null : q.result);
    q.onerror = () => no(q.error);
  })).catch(() => null);
  return {
    get: k => run("readonly", s => s.get(k)),
    set: (k, v) => run("readwrite", s => s.put(v, k)),
    del: k => run("readwrite", s => s.delete(k)),
    clear: () => run("readwrite", s => s.clear()),
    /* TMDB 에 물어본 답은 오래되면 버린다 */
    prune: (prefix, ms) => open().then(d => { const s = d.transaction("kv", "readwrite").objectStore("kv"), q = s.openCursor(IDBKeyRange.bound(prefix, prefix + "\uffff")); q.onsuccess = () => { const c = q.result; if (!c) return; if (!c.value || Date.now() - c.value.at > ms) c.delete(); c.continue(); }; }).catch(() => {}),
  };
})();
/* 작은 설정은 localStorage. 막혀 있어도 앱은 돈다 */
const pref = {
  get(k, d){ try { const v = localStorage.getItem("cine3." + k); return v == null ? d : JSON.parse(v); } catch (e){ return d; } },
  set(k, v){ try { v == null ? localStorage.removeItem("cine3." + k) : localStorage.setItem("cine3." + k, JSON.stringify(v)); } catch (e){} },
};

const S = {
  raw: null,             // { header, rows } 시청기록 그대로
  rows: [], views: [], plans: [], drops: [], stage: [],
  works: new Map(), people: new Map(), shows: new Map(),
  wish: [], meta: new Map(), byNo: new Map(),
  ver: 0, at: 0, server: "", worksRev: "", priv: false, privAt: 0, moved: new Map(),
};

/* 앱에서 부르는 이름과 시트 칸. 서버의 FIELD_MAP 과 같다 */
const FIELDS = {
  no: "no", date: "날짜(대표)", start: "시작일", cat: "카테고리", plat: "플랫폼/상영관", place: "위치/지점", title: "제목",
  eps: "화수", time: "상영시각", src: "출처", note: "비고(원본)", memo: "메모", rate: "평점", review: "한줄평",
  year: "개봉연도", dir: "감독", genre: "장르", nation: "제작국가", grade: "관람등급(KOBIS)", dirT: "TMDB제작/감독", genreT: "TMDB장르",
  tmdb: "TMDB_ID", tmdbStatus: "TMDB매칭상태", season: "시즌", status: "관람상태", ntype: "TMDB타입", nflx: "넷플릭스평가", ord: "순서", seat: "좌석",
};
const ALIAS = { memo: /(^|\/)메모$/ };            // 시트에서 이름을 조금 바꿔도 앱이 멈추지 않게
const PRIVATE_FIELDS = ["memo", "note", "src", "seat"];
function colOf(header, f){
  const i = header.indexOf(FIELDS[f]);
  return i < 0 && ALIAS[f] ? header.findIndex(x => ALIAS[f].test(x)) : i;
}
const fieldOf = name => Object.keys(FIELDS).find(f => FIELDS[f] === name || (ALIAS[f] && ALIAS[f].test(name)));

/* ---------- 한 줄 읽기 ---------- */
function mapRow(ix, r){
  const g = f => ix[f] < 0 ? "" : String(r[ix[f]] ?? "").trim();
  const cat = g("cat"), title = g("title"), status = g("status");
  if (!title || !(SCOPE.includes(cat) || STAGE.includes(cat))) return null;
  const date = g("date").slice(0, 10), undated = !date && status === "날짜미상";
  if (!date && !undated) return null;
  const plat = g("plat"), place = g("place"), v = venueOf(plat, place);
  return {
    no: g("no"), date, undated, start: g("start").slice(0, 10) || date, cat, plat: plat || v.brand, place, title,
    eps: g("eps").replace(/\.0$/, ""), time: hhmm(g("time")), src: g("src"), note: g("note"), memo: g("memo"), seat: g("seat"),
    rate: parseRate(g("rate")), review: g("review"), year: g("year").replace(/\.0$/, ""), dir: g("dir") || g("dirT"),
    genre: g("genre") || g("genreT"), nation: g("nation"), grade: g("grade"), id: g("tmdb").replace(/\.0$/, ""),
    type: g("ntype").toLowerCase(), season: g("season").replace(/\.0$/, ""), status: status || "완료", nflx: g("nflx"), ord: g("ord"),
    venue: v, med: mediumOf(plat, place), y: date ? +date.slice(0, 4) : null, key: "",
  };
}

const gradeShort = g => !g ? "" : /전체|연소자/.test(g) ? "전체" : /12|중학/.test(g) ? "12세" : /15|고등/.test(g) ? "15세" : /청소년|18/.test(g) ? "19세" : g;

/* 아직 끝나지 않은 상영인지. 날짜가 앞날이거나, 오늘인데 끝날 시각이 안 지났으면 '관람 예정' */
function isPlan(r, run, now = new Date()){
  if (!r.date) return false;
  const t = ymdOf(now);
  if (r.date !== t) return r.date > t;
  if (!r.time) return false;
  return now < new Date(toDate(r.date, r.time).getTime() + (run || 120) * 6e4);
}

/* ---------- 다시 묶기 ---------- */
function build(){
  S.ver++;
  S.rows = []; S.views = []; S.plans = []; S.drops = []; S.stage = []; S.byNo = new Map();
  S.works = new Map(); S.people = new Map(); S.shows = new Map();
  if (!S.raw) return;
  const H = S.raw.header, ix = {};
  Object.keys(FIELDS).forEach(f => ix[f] = colOf(H, f));
  const all = S.raw.rows.map(r => mapRow(ix, r)).filter(Boolean);

  /* 같은 작품인데 한 줄에만 번호가 있으면 이어 준다. 원문 제목과 시즌이 똑같을 때만 */
  const t2 = {};
  all.forEach(r => { if (r.id && !isJunk(r.title)) t2[rawT(r.title) + "|" + r.season] = r; });
  all.forEach(r => {
    if (!r.id && !isJunk(r.title) && SCOPE.includes(r.cat)){ const o = t2[rawT(r.title) + "|" + r.season]; if (o){ r.id = o.id; r.type = o.type; } }
    if (r.id && !r.type) r.type = S.meta.has("movie:" + r.id) || !S.meta.has("tv:" + r.id) ? "movie" : "tv";
    r.key = r.id ? metaKey(r.type, r.id, r.season) : isJunk(r.title) ? "r:" + r.no : "t:" + normT(r.title) + (r.season ? ":" + r.season : "");
  });

  const groups = new Map();
  all.forEach(r => {
    S.rows.push(r); S.byNo.set(String(r.no), r);
    if (STAGE.includes(r.cat)){ S.stage.push(r); return; }
    if (!groups.has(r.key)) groups.set(r.key, []);
    groups.get(r.key).push(r);
  });
  groups.forEach((rows, key) => S.works.set(key, makeWork(key, rows)));

  S.works.forEach(w => w.rows.forEach(r => {
    r.w = w;
    (r.status === "중도포기" ? S.drops : isPlan(r, w.runtime) ? S.plans : S.views).push(r);
  }));
  S.works.forEach(sumWork);
  const recent = (a, b) => (b.date || "0").localeCompare(a.date || "0") || (b.time || "").localeCompare(a.time || "") || b.no - a.no;
  S.views.sort(recent); S.stage.sort(recent); S.drops.sort(recent); S.rows.sort(recent);
  S.plans.sort((a, b) => recent(b, a));

  S.works.forEach(w => {
    if (w.type === "tv" && w.id){ const k = "tv:" + w.id; S.shows.set(k, (S.shows.get(k) || []).concat(w)); }
    if (!w.seen) return;
    w.dirs.forEach(p => person(p).dirs.push(w));
    w.cast.forEach(p => person(p).cast.push(w));
  });
}
function person(p){
  const k = p.id || "n:" + p.name;
  if (!S.people.has(k)) S.people.set(k, { key: String(k), id: p.id || "", name: p.name, dirs: [], cast: [] });
  return S.people.get(k);
}
const pairs = (names, ids) => { const i = split(ids); return split(names).map((n, k) => ({ id: i[k] || "", name: n })); };

/* 작품 하나. 꾸러미(작품정보)가 있으면 그쪽 값이 먼저다 */
function makeWork(key, rows){
  const m = S.meta.get(key), r = rows.slice().sort(byDesc(x => x.date))[0] || {};
  const w = m ? workOf(m) : {
    key, type: r.type || "", id: r.id || "", season: r.season || "", title: r.title, otitle: "", year: r.year, released: "", runtime: 0, eps: 0,
    genres: genresOf(r.genre), nations: nationsOf(r.nation), dirs: pairs(r.dir), cast: [], poster: "", backdrop: "", grade: gradeShort(r.grade),
    vote: "", votes: 0, coll: "", collId: "", lang: "",
  };
  if (m && !w.dirs.length) w.dirs = pairs((rows.find(x => x.dir) || {}).dir);
  if (!w.grade) w.grade = gradeShort((rows.find(x => x.grade) || {}).grade);
  w.rows = rows; w.linked = !!w.id; w.junk = isJunk(r.title);
  w.cat = r.cat;
  return w;
}
function workOf(m){
  return {
    key: m.key, type: m.type, id: String(m.id), season: String(m.season || ""), title: m.title, otitle: m.otitle, year: String(m.year || ""), released: m.released || "",
    runtime: +m.runtime || 0, eps: +m.eps || 0, genres: split(m.genres), nations: split(m.nations), dirs: pairs(m.dirs, m.dirIds), cast: pairs(m.cast, m.castIds),
    poster: m.poster || "", backdrop: m.backdrop || "", grade: m.grade || "", vote: m.vote === "" ? "" : +m.vote, votes: +m.votes || 0,
    coll: m.coll || "", collId: String(m.collId || ""), lang: m.lang || "", rows: [], linked: true, overview: m.overview || "",
  };
}
/* 회차들을 모아 작품 값을 만든다. 별점은 매긴 회차 가운데 가장 높은 것 */
function sumWork(w){
  const v = w.rows.filter(r => r.status !== "중도포기" && !isPlan(r, w.runtime)).sort(byDesc(x => x.date));
  w.views = v; w.seen = v.length;
  w.last = (v[0] || {}).date || ""; w.first = ((v.filter(r => r.date).pop()) || {}).date || "";
  w.rateRow = v.filter(r => r.rate != null).sort((a, b) => b.rate - a.rate || (a.date < b.date ? 1 : -1))[0] || null;
  w.rate = w.rateRow ? w.rateRow.rate : null;
  w.nflx = (v.find(r => r.nflx) || {}).nflx || ""; w.review = (v.find(r => r.review) || {}).review || "";
  w.good = w.rate != null && w.rate >= GOOD_RATE;
  w.dropped = !v.length && w.rows.some(r => r.status === "중도포기");
  w.planned = w.rows.filter(r => r.status !== "중도포기" && isPlan(r, w.runtime));
  w.meds = uniq(v.map(r => r.med));
  w.find = [w.title, w.otitle].join(" ").toLowerCase(); w.findN = normT(w.title); w.cho = cho(w.title).replace(/\s/g, "");
}
/* 실제로 본 시간(분). 시리즈는 본 회차 x 회차 길이 */
const minsOf = r => { const w = r.w; if (!w || !w.runtime) return 0; return w.type === "tv" ? (+r.eps || w.eps || 1) * w.runtime : w.runtime; };
const allWorks = () => [...S.works.values()];
const seenWorks = () => allWorks().filter(w => w.seen);
/* 사람별로 셀 때 시즌은 한 작품으로 본다 */
const showUniq = ws => { const s = new Set(); return ws.filter(w => { const k = w.type === "tv" && w.id ? "tv:" + w.id : w.key; if (s.has(k)) return false; s.add(k); return true; }); };

/* 하루 안의 순서: 손으로 정한 순서, 상영 시각, 적은 차례 */
function dayOrder(rs){
  return rs.slice().sort((a, b) => {
    const x = a.ord ? +a.ord : 1e3, y = b.ord ? +b.ord : 1e3;
    return x - y || (a.time || "~").localeCompare(b.time || "~") || a.no - b.no;
  });
}
/* 한 달에서 좋았던 영화. 두 번 봤으면 먼저 본 날 */
function goodOf(rows){
  const s = new Set();
  return rows.slice().sort(byAsc(r => r.date)).filter(r => r.w && r.w.good && !s.has(r.w.key) && s.add(r.w.key));
}

/* ---------- 읽어 오기 ---------- */
/* 같은 작품이면 나중에 받은 것을 남긴다 */
function putMeta(m){ const c = S.meta.get(m.key); if (!c || String(m.at || "") >= String(c.at || "")) S.meta.set(m.key, m); }
function applyMeta(t){
  if (!t) return;
  const cols = t.cols || t.header.map(n => (META_COLS.find(c => c[1] === n) || [])[0]);
  t.rows.forEach(r => { const m = {}; cols.forEach((c, i) => { if (c) m[c] = r[i]; }); if (m.key) putMeta(m); });
}
function applyWish(t){
  if (!t) return;
  const g = (r, n) => { const i = t.header.indexOf(n); return i < 0 ? "" : String(r[i] ?? "").trim(); };
  S.wish = t.rows.map(r => ({
    key: g(r, "key"), added: g(r, "추가일"), title: g(r, "제목"), year: g(r, "개봉연도"), dir: g(r, "감독"), genre: g(r, "장르"), nation: g(r, "제작국가"),
    id: g(r, "TMDB_ID").replace(/\.0$/, ""), type: g(r, "TMDB타입").toLowerCase(), poster: g(r, "포스터"), memo: g(r, "메모"),
  })).filter(w => w.title);
}
function applyPack(p){
  if (p.log) S.raw = { header: p.log.header.map(x => String(x).trim()), rows: p.log.rows };
  if (p.works) applyMeta(p.works);
  if (p.wish) applyWish(p.wish);
  if (p.server) S.server = p.server;
  if (p.worksRev != null) S.worksRev = p.worksRev;
  if (p.at) S.at = p.at;
  build();
}
/* 비공개 칸은 기기에 남기지 않는다 */
function savePack(){
  if (!S.raw) return;
  const H = S.raw.header, hide = PRIVATE_FIELDS.map(f => colOf(H, f)).filter(i => i >= 0);
  const rows = S.raw.rows.map(r => { const x = r.slice(); hide.forEach(i => x[i] = ""); return x; });
  db.set("pack", { log: { header: H, rows }, wish: wishTable(), server: S.server, worksRev: S.worksRev || "", at: S.at });
}
const WISH_HEAD = ["key", "추가일", "제목", "개봉연도", "감독", "장르", "제작국가", "TMDB_ID", "TMDB타입", "포스터", "메모"];
const wishTable = () => ({ header: WISH_HEAD, rows: S.wish.map(w => [w.key, w.added, w.title, w.year, w.dir, w.genre, w.nation, w.id, w.type, w.poster, w.memo]) });

/* 새로 알게 된 작품 정보. 기기에 담고, 쓸 수 있을 때 시트에도 보낸다 */
async function learn(m){
  if (!m) return;
  S.meta.set(m.key, m);
  const own = (await db.get("ownMeta")) || {};
  own[m.key] = m; await db.set("ownMeta", own);
}

/* 앱에 함께 실린 작품 정보(data/works.json). 처음 여는 기기에서도 포스터가 바로 나온다 */
async function loadSeed(){
  const kept = await db.get("meta");
  if (kept && kept.v === VERSION) applyMeta(kept);
  else try { const r = await fetch(`data/works.json?v=${VERSION}`); if (r.ok){ applyMeta(await r.json()); keepMeta(); } } catch (e){}
  const own = await db.get("ownMeta");
  if (own) Object.values(own).forEach(putMeta);
}

let _kept = 0;
function keepMeta(force){
  if (!force && S.meta.size === _kept) return;
  _kept = S.meta.size;
  const cols = META_COLS.map(c => c[0]);
  db.set("meta", { v: VERSION, cols, rows: [...S.meta.values()].map(m => cols.map(c => m[c] ?? "")) });
}

async function getJson(params){
  let t;
  try { t = await (await fetch(CONFIG.APPS_SCRIPT_URL + "?" + new URLSearchParams(params))).text(); }
  catch (e){ throw new Error("서버에 닿지 못했습니다. 인터넷 연결을 확인해 주세요"); }
  try { return JSON.parse(t); } catch (e){ throw new Error("서버가 표 대신 다른 화면을 돌려줬습니다"); }
}
async function getSheet(name){
  const d = await getJson({ action: "rows", sheet: name });
  if (!d.ok) throw new Error(d.error || "시트를 읽지 못했습니다");
  return { header: d.header, rows: d.rows };
}
/* 서버가 3.0 이상이면 한 번에, 아니면 탭마다 나란히 읽는다 */
async function fetchPack(){
  const at = Date.now();
  if (!CONFIG.APPS_SCRIPT_URL){
    const get = async n => { const r = await fetch(`https://docs.google.com/spreadsheets/d/${CONFIG.SHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(n)}`); const t = await r.text(); if (!r.ok || /^\s*</.test(t)) throw new Error("시트를 읽지 못했습니다"); const c = parseCSV(t); return { header: c[0], rows: c.slice(1) }; };
    const [log, wish] = await Promise.all([get(CONFIG.SHEET_NAME), get(WISH_SHEET).catch(() => null)]);
    return { log, wish, at };
  }
  if (verOk(S.server || "0")){
    const d = await getJson({ action: "boot", w: S.meta.size ? S.worksRev || "" : "" });
    if (d.ok) return { log: d.log, works: d.works, wish: d.wish, server: d.version, worksRev: d.worksRev, at };
  }
  const [log, wish, works, ping] = await Promise.all([
    getSheet(CONFIG.SHEET_NAME), getSheet(WISH_SHEET).catch(() => null), getSheet(META_SHEET).catch(() => null), getJson({ action: "ping" }).catch(() => ({})),
  ]);
  return { log, wish, works, server: ping.version || "", at };
}
const verOk = (v, want = SERVER_WANT) => { const a = String(v).split(".").map(Number), b = want.split(".").map(Number); return a[0] > b[0] || (a[0] === b[0] && (a[1] || 0) >= (b[1] || 0)); };

/* 시트를 새로 읽는다. 달라졌을 때만 true */
let _refreshing = null;
function refresh(){
  return _refreshing || (_refreshing = (async () => {
    try {
      const p = await fetchPack();
      const sig = x => JSON.stringify([x.raw && x.raw.rows, x.wish.map(w => w.key + w.memo), S.meta.size, x.server]);
      const keepPriv = S.priv ? privMap() : null, before = sig(S);
      applyPack(p);
      if (keepPriv) putPriv(keepPriv);
      savePack(); keepMeta();
      return sig(S) !== before;
    } finally { _refreshing = null; }
  })());
}

/* ---------- 비공개 칸 ----------
   평소에는 서버가 이 칸들을 비워서 보낸다. 잠금을 풀고 '비공개 보기'를 켰을 때만 따로 받아 덧입힌다 */
function privMap(){
  const H = S.raw.header, no = H.indexOf("no"), ci = PRIVATE_FIELDS.map(f => [f, colOf(H, f)]).filter(x => x[1] >= 0), m = {};
  S.raw.rows.forEach(r => { const v = {}; let any = false; ci.forEach(([f, i]) => { if (r[i]){ v[f] = r[i]; any = true; } }); if (any) m[r[no]] = v; });
  return m;
}
function putPriv(m){
  const H = S.raw.header, no = H.indexOf("no");
  S.raw.rows.forEach(r => { const v = m[r[no]]; if (v) Object.keys(v).forEach(f => { const i = colOf(H, f); if (i >= 0) r[i] = v[f]; }); });
  build();
}
async function fetchPrivate(){
  const d = await post({ action: "private" }), fs = (d.cols || []).map(fieldOf), m = {};
  Object.entries(d.map || {}).forEach(([no, a]) => { m[no] = {}; fs.forEach((f, i) => { if (f && a[i]) m[no][f] = a[i]; }); });
  return m;
}
async function showPrivate(){
  if (!await need("비공개 칸을 보려면 비밀번호가 필요합니다")) return false;
  const m = await fetchPrivate();
  S.priv = true; S.privAt = Date.now();
  putPriv(m);
  return true;
}
function hidePrivate(){
  if (!S.priv) return;
  S.priv = false;
  const H = S.raw.header, hide = PRIVATE_FIELDS.map(f => colOf(H, f)).filter(i => i >= 0);
  S.raw.rows.forEach(r => hide.forEach(i => r[i] = ""));
  build();
}

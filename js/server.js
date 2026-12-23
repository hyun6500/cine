FILEV.server = "3.00";
/* =====================================================================
   server.js - Apps Script 와 이야기하기
   잠금, 쓰기, 되돌리기. 비밀번호는 코드에 없고 서버가 확인한다.
   Code.gs 가 아직 2.26 이어도 보고, 적고, 고치는 일은 된다
   ===================================================================== */

/* ---------- 잠금 ----------
   3.0 서버: 비밀번호를 한 번 보내고 받은 출입증(session)만 기기에 둔다. 서버에서 언제든 거둘 수 있다
   2.26 서버: 비밀번호를 탭이 열려 있는 동안만 들고 있고, 10분 동안 쓰지 않으면 잠근다 */
const AUTH_IDLE = 10 * 6e4;
let auth = null;
(function(){
  try { auth = JSON.parse(localStorage.getItem("cine3.auth") || sessionStorage.getItem("cine3.auth") || "null"); } catch (e){}
  if (auth && auth.exp < Date.now()) auth = null;
})();
const unlocked = () => !!auth && Date.now() < auth.exp;
function saveAuth(){
  try {
    localStorage.removeItem("cine3.auth"); sessionStorage.removeItem("cine3.auth");
    if (auth) (auth.keep ? localStorage : sessionStorage).setItem("cine3.auth", JSON.stringify(auth));
  } catch (e){}
}
function touchAuth(){ if (auth && !auth.keep){ auth.exp = Date.now() + (auth.session ? 60 * 6e4 : AUTH_IDLE); saveAuth(); } }
async function lock(){
  if (auth && auth.session) rawPost({ action: "logout" }).catch(() => {});
  auth = null; saveAuth(); hidePrivate(); changed();
}
setInterval(() => { if (auth && !unlocked()){ auth = null; saveAuth(); hidePrivate(); changed(); } }, 2e4);

/* 앱을 벗어나 있던 시간이 길면 비공개 칸을 다시 가린다. 휴대폰을 건넬 때를 위해서다 */
document.addEventListener("visibilitychange", () => {
  if (document.hidden) S.privAt = Date.now();
  else if (S.priv && Date.now() - S.privAt > 3 * 6e4){ hidePrivate(); changed(); }
});

async function rawPost(body){
  if (!CONFIG.APPS_SCRIPT_URL) throw new Error("js/config.js 에 APPS_SCRIPT_URL 이 비어 있습니다");
  const cred = auth ? (auth.session ? { session: auth.session } : { token: auth.pw }) : {};
  let t;
  try { t = await (await fetch(CONFIG.APPS_SCRIPT_URL, { method: "POST", body: JSON.stringify({ ...cred, ...body }) })).text(); }
  catch (e){ throw new Error("서버에 닿지 못했습니다. 인터넷 연결을 확인해 주세요"); }
  try { return JSON.parse(t); } catch (e){ throw new Error("서버 응답을 읽지 못했습니다. 잠시 뒤 다시 해 주세요"); }
}
/* 쓰기는 줄을 세워 하나씩 보낸다. 2.26 서버는 표를 통째로 읽고 다시 써서, 둘이 겹치면 앞의 것이 지워질 수 있다 */
const SERIAL = ["update", "delete", "merge", "add", "bulk", "reorder", "wishAdd", "wishDel", "wishSet", "undo", "works"];
let _busy = 0, _line = Promise.resolve();
async function post(body){
  busy(1);
  try {
    const send = () => rawPost(body), run = SERIAL.includes(body.action) ? _line.then(send) : send();
    if (SERIAL.includes(body.action)) _line = run.catch(() => {});
    const d = await run;
    if (!d.ok){
      if (d.code === "auth" || /토큰이 일치하지/.test(d.error || "")){ auth = null; saveAuth(); }
      throw new Error(d.error || "저장하지 못했습니다");
    }
    touchAuth();
    return d;
  } finally { busy(-1); }
}
function busy(n){ _busy += n; document.body.classList.toggle("saving", _busy > 0); }

async function login(pw, keep){
  if (verOk(S.server || "0")){
    const d = await rawPost({ action: "login", pw, keep: !!keep });
    if (!d.ok) throw new Error(d.error || "비밀번호가 맞지 않습니다");
    auth = { session: d.session, exp: keep ? d.exp : Date.now() + 60 * 6e4, keep: !!keep };
  } else {
    const d = await rawPost({ action: "auth", token: pw });
    if (!d.ok) throw new Error(/토큰/.test(d.error || "") ? "비밀번호가 맞지 않습니다" : d.error);
    auth = { pw, exp: Date.now() + AUTH_IDLE, keep: false };
  }
  saveAuth();
}

/* 쓰기 직전에 부른다. 풀려 있으면 바로 지나가고, 아니면 비밀번호를 묻는다 */
let _needing = null;
function need(why){
  if (unlocked()){ touchAuth(); return Promise.resolve(true); }
  return _needing || (_needing = askPassword(why).finally(() => { _needing = null; }));
}

/* ---------- 원본 표 고치기 ---------- */
function patchRows(nos, fields){
  const H = S.raw.header, no = H.indexOf("no"), want = new Set(nos.map(String)), old = [], keys = nos.map(n => [String(n), (S.byNo.get(String(n)) || {}).key]);
  S.raw.rows.forEach(r => {
    if (!want.has(String(r[no]))) return;
    const o = {};
    Object.keys(fields).forEach(f => { const i = colOf(H, f); if (i < 0) return; o[f] = String(r[i] ?? ""); r[i] = fields[f] == null ? "" : String(fields[f]); });
    old.push({ no: String(r[no]), fields: o });
  });
  build(); savePack();
  /* 작품을 바꿔 이으면 열쇠가 달라진다. 옛 주소로 열린 화면이 새 작품을 따라가게 적어 둔다 */
  keys.forEach(([n, k]) => { const x = S.byNo.get(n); if (k && x && x.key !== k && !S.works.has(k)) S.moved.set(k, x.key); });
  return old;
}
const changed = () => { if (typeof onChange === "function") onChange(); };

/* 몇 줄의 몇 칸을 고친다. 화면을 먼저 바꾸고, 실패하면 되돌린다 */
async function saveFields(nos, fields, o = {}){
  if (!await need(o.why || "고치려면 비밀번호가 필요합니다")) return false;
  const old = patchRows(nos, fields);
  if (!o.quiet) changed();
  try {
    const d = await post({ action: "update", updates: [{ nos: nos.map(String), fields }] });
    if (o.done !== false) toast(o.done || "고쳤습니다", { act: "되돌리기", fn: () => undoUpdate(old, d.undo) });
    return true;
  } catch (e){
    old.forEach(x => patchRows([x.no], x.fields));
    changed();
    toast("고치지 못했습니다. " + e.message, { bad: true });
    return false;
  }
}
async function undoUpdate(old, id){
  try {
    if (id) await post({ action: "undo", id });
    else await post({ action: "update", updates: old.map(x => ({ nos: [x.no], fields: x.fields })) });
    old.forEach(x => patchRows([x.no], x.fields));
    changed(); toast("되돌렸습니다");
  } catch (e){ toast("되돌리지 못했습니다. " + e.message, { bad: true }); }
}

/* 새 줄 넣기. 같은 요청이 두 번 가도 한 번만 적히도록 요청마다 이름을 붙인다 */
const reqId = p => `${p}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
function pushLocal(rows, nos){
  const H = S.raw.header;
  rows.forEach((p, k) => {
    const r = H.map(() => "");
    const v = { ...p, no: nos[k], start: p.start || p.date, status: p.status || "완료" };
    if (!S.priv) PRIVATE_FIELDS.forEach(f => delete v[f]);
    Object.keys(v).forEach(f => { const i = FIELDS[f] ? colOf(H, f) : -1; if (i >= 0) r[i] = v[f] == null ? "" : String(v[f]); });
    S.raw.rows.push(r);
  });
  build(); savePack();
}
async function addRows(rows, o = {}){
  if (!await need("기록을 넣으려면 비밀번호가 필요합니다")) return null;
  /* 2.26 서버는 좌석 칸을 모른다. 버려지지 않게 메모에 함께 적는다 */
  if (!verOk(S.server || "0")) rows = rows.map(({ seat, ...r }) => seat ? { ...r, memo: [r.memo, "좌석 " + seat].filter(Boolean).join(", ") } : r);
  const metas = (o.metas || []).filter(Boolean);
  for (const m of metas) await learn(m);
  const d = await post({ action: rows.length > 1 ? "bulk" : "add", rows, works: metas, reqId: o.reqId || reqId("add"), dedupe: true });
  const idx = d.savedIdx || rows.map((_, i) => i);
  const nos = d.nos || idx.map((_, i) => d.firstNo + i);
  pushLocal(idx.map(i => rows[i]), nos);
  changed();
  return { added: d.added, skipped: d.skipped || 0, nos, idx };
}
async function deleteRow(r){
  if (!await need("지우려면 비밀번호가 필요합니다")) return false;
  const H = S.raw.header, no = H.indexOf("no"), at = S.raw.rows.findIndex(x => String(x[no]) === String(r.no)), keep = S.raw.rows[at].slice();
  try {
    /* 2.26 서버에는 되살리기가 없어 앱이 줄을 다시 적는다. 가려 둔 칸도 함께 되살리려고 지우기 전에 받아 둔다 */
    const priv = verOk(S.server || "0") ? {} : (await fetchPrivate())[r.no] || {};
    const d = await post({ action: "delete", nos: [String(r.no)] });
    S.raw.rows.splice(at, 1); build(); savePack(); changed();
    toast(`'${r.title}' 기록을 지웠습니다`, { act: "되돌리기", ms: 9000, fn: async () => {
      try {
        if (d.undo){ await post({ action: "undo", id: d.undo }); S.raw.rows.push(keep); build(); savePack(); }
        else {
          const p = {}; Object.keys(FIELDS).forEach(f => { const i = colOf(H, f); if (i >= 0 && f !== "no") p[f] = priv[f] || keep[i]; });
          const a = await post({ action: "add", rows: [p], reqId: reqId("undel") }); pushLocal([p], [a.firstNo]);
        }
        changed(); toast("지운 기록을 되살렸습니다");
      } catch (e){ toast("되살리지 못했습니다. " + e.message, { bad: true }); }
    } });
    return true;
  } catch (e){ toast("지우지 못했습니다. " + e.message, { bad: true }); return false; }
}

/* ---------- 볼 작품(찜) ---------- */
const isWished = w => S.wish.some(x => x.key === wishKey(w));
const wishKey = w => w.id ? metaKey(w.type, w.id) : "t:" + normT(w.title);
async function toggleWish(w){
  const key = wishKey(w), on = S.wish.find(x => x.key === key);
  if (!await need("볼 작품을 바꾸려면 비밀번호가 필요합니다")) return null;
  try {
    if (on){
      await post({ action: "wishDel", keys: [key] });
      S.wish = S.wish.filter(x => x.key !== key); savePack(); changed();
      toast(`'${w.title}' 볼 작품에서 뺐습니다`);
      return false;
    }
    const m = S.meta.get(key);
    const x = { key, added: today(), title: w.title, year: w.year || "", dir: m ? m.dirs : (w.dirs || []).map ? (w.dirs || []).map(p => p.name).join(", ") : "", genre: m ? m.genres : [].concat(w.genres || []).join(", "),
      nation: m ? m.nations : [].concat(w.nations || []).join(", "), id: w.id || "", type: w.type || "", poster: w.poster || "", memo: "" };
    await post({ action: "wishAdd", rows: [{ ...x, tmdb: x.id, ntype: x.type }] });
    S.wish.unshift(x); savePack(); changed();
    toast(`'${w.title}' 볼 작품에 담았습니다`);
    return true;
  } catch (e){ toast("바꾸지 못했습니다. " + e.message, { bad: true }); return null; }
}

/* ---------- 캘린더 ----------
   Apps Script 가 내 계정으로 돌기 때문에 앱에는 아무 권한도 남지 않는다 */
function calEvent(r, x = {}){
  const w = r.w || {}, d = [];
  d.push([r.cat, w.year || r.year].filter(Boolean).join(" "));
  const dir = (w.dirs || []).map(p => p.name).join(", ") || r.dirT;
  if (dir) d.push("감독 " + dir);
  if (r.place) d.push(r.place);
  if (x.seat || r.seat) d.push("좌석 " + (x.seat || r.seat));
  if (r.rate) d.push("별점 " + rateText(parseRate(r.rate)));
  if (r.tmdb || w.id) d.push(`https://www.themoviedb.org/${r.ntype || w.type || "movie"}/${r.tmdb || w.id}`);
  d.push("주현 시네마테크에서 등록");
  return { title: calTitle(r), date: r.date, time: r.time || "", endTime: x.endTime || "", mins: w.runtime ? w.runtime + 10 : 130, location: r.place || r.plat || "", desc: d.filter(Boolean).join("\n") };
}
async function addCalendar(events){
  const l = events.filter(e => e && e.title && e.date);
  if (!l.length) return null;
  const d = await post({ action: "calAdd", events: l });
  if (d.failed && d.failed.length) throw new Error(d.failed[0]);
  return d;
}

/* 새로 알게 된 작품 정보를 시트에 채워 둔다. 3.0 서버이고 잠금이 풀려 있을 때만, 조용히 */
async function pushMeta(){
  if (!unlocked() || !verOk(S.server || "0")) return;
  const own = (await db.get("ownMeta")) || {}, l = Object.values(own);
  if (!l.length) return;
  try { await rawPost({ action: "works", works: l }); await db.del("ownMeta"); } catch (e){}
}

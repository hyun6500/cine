FILEV.router = "3.02";
/* =====================================================================
   router.js - 화면 옮기기
   화면마다 주소가 있다(#/w/movie-496243). 새로고침, 뒤로가기, 링크 보내기가 그대로 된다.

   [중요] 2.26 까지는 '닫고 곧바로 다른 창 열기'에서 새 창이 닫혔다. history.back() 은 나중에 실행되는데
   그사이 pushState 로 연 새 칸이 먼저 생기고, 뒤늦은 뒤로가기가 그 새 칸을 닫았기 때문이다.
   그래서 여기서는 두 가지를 지킨다
     1) 뒤로 가는 중이면(R.wait) 끝날 때까지 기다린 뒤에 연다
     2) 창이 열린 채 다른 화면으로 갈 때는 뒤로 갔다 가지 않고, 창이 차지한 칸을 새 화면으로 바꾼다
   history 를 직접 부르지 말고 go(), back(), sheet() 만 쓴다
   ===================================================================== */

const R = { defs: {}, stack: [], sheets: [], seq: Date.now(), wait: null, done: null };
const route = (name, def) => { R.defs[name] = def; };
const cur = () => R.stack[R.stack.length - 1];

function parseHash(s){
  s = String(s || "").replace(/^#\/?/, "");
  const [p, qs] = s.split("?");
  const dec = x => { try { return decodeURIComponent(x); } catch (e){ return x; } };
  const seg = p.split("/").filter(Boolean).map(dec);
  return { name: seg[0] || "home", args: seg.slice(1), q: Object.fromEntries(new URLSearchParams(qs || "")) };
}
const link = (name, ...a) => "#/" + [name, ...a].filter(x => x !== "" && x != null).map(encodeURIComponent).join("/");
/* 작품 열쇠에는 콜론이 들어 있어 주소에서는 붙임표로 쓴다 */
const workLink = w => "#/w/" + encodeURIComponent((w.key || w).replace(/^(movie|tv):/, "$1-").replace(/^(tv-\d+):/, "$1-"));
const keyFromLink = s => /^(movie|tv)-\d+/.test(s) ? s.replace(/^(movie|tv)-(\d+)(?:-(\d+))?$/, (m, t, i, n) => t + ":" + i + (n ? ":" + n : "")) : s;

function startRouter(){
  history.scrollRestoration = "manual";
  const id = ++R.seq;
  history.replaceState({ id, sheet: 0 }, "");
  openPage(id);
}

function openPage(id){
  const was = cur();
  if (was){ was.y = window.scrollY; was.el.hidden = true; }
  const p = { id, hash: location.hash, ...parseHash(location.hash), y: 0, ver: -1, st: {}, el: document.createElement("section") };
  p.def = R.defs[p.name] || R.defs.home;
  p.el.className = "page p-" + (R.defs[p.name] ? p.name : "home");
  document.getElementById("pages").appendChild(p.el);
  R.stack.push(p);
  if (R.stack.length > 12){ const x = R.stack.shift(); x.el.remove(); }     // 아주 오래된 화면은 버린다. 돌아가면 새로 그린다
  paint(p);
  window.scrollTo(0, 0);
  afterShow(p);
}
function paint(p){
  p.ver = S.ver;
  p.off && p.off(); p.off = null;
  try { p.def.render(p.el, p); }
  catch (e){ console.error("[cine]", p.name, e); p.el.innerHTML = String(h`${head({ title: "문제가 생겼습니다", back: true })}<div class="wrap"><p class="note">이 화면을 그리지 못했습니다. ${e.message}</p></div>`); }
}
function showPage(p){
  p.el.hidden = false;
  if (p.ver !== S.ver) paint(p);
  window.scrollTo(0, p.y || 0);
  afterShow(p);
}
function afterShow(p){
  const tab = [...R.stack].reverse().find(x => x.def.tab);
  document.querySelectorAll("#tabs [data-tab]").forEach(b => b.classList.toggle("on", b.dataset.tab === (p.def.tab || (tab && tab.def.tab))));
  document.body.dataset.bare = p.def.bare ? "1" : "";
  const t = typeof p.def.title === "function" ? p.def.title(p) : p.def.title;
  document.title = (t ? t + " | " : "") + "주현 시네마테크";
}
/* 데이터가 바뀌면 지금 화면만 다시 그린다. 뒤에 깔린 화면은 돌아갔을 때 그린다 */
function repaint(){
  const p = cur();
  if (!p) return;
  const y = window.scrollY;
  if (p.def.update && p.def.update(p.el, p) !== false) p.ver = S.ver; else paint(p);
  window.scrollTo(0, y);
}
const onChange = () => repaint();

async function go(hash, o = {}){
  if (R.wait) await R.wait;
  if (R.sheets.length){
    if (R.sheets.length > 1) await back(R.sheets.length - 1);
    const s = R.sheets.pop();
    if (s) s.drop();
    const id = ++R.seq;
    history.replaceState({ id, sheet: 0 }, "", hash);
    openPage(id);
    return;
  }
  if (!o.replace && cur() && (location.hash || "#/") === hash){ window.scrollTo({ top: 0, behavior: "smooth" }); return; }
  const id = ++R.seq;
  if (o.replace){ const x = R.stack.pop(); if (x) x.el.remove(); history.replaceState({ id, sheet: 0 }, "", hash); }
  else history.pushState({ id, sheet: 0 }, "", hash);
  openPage(id);
}
/* 같은 화면 안에서 주소만 바꾼다(검색어, 달). 뒤로가기 칸은 늘지 않는다.
   부른 화면이 이미 뒤로 물러났으면 아무 일도 하지 않는다. 늦게 끝난 검색이 다음 화면의 주소를 덮어쓰면 안 된다 */
function setHash(p, hash){
  if (R.sheets.length || !p || p !== cur()) return;
  history.replaceState({ id: p.id, sheet: 0 }, "", hash);
  p.hash = hash; Object.assign(p, parseHash(hash));
}
function back(n = 1){
  if (R.wait) return R.wait.then(() => back(n));
  R.wait = new Promise(ok => { R.done = ok; history.go(-n); setTimeout(ok, 900); }).then(() => { R.wait = null; R.done = null; });
  return R.wait;
}
const goBack = () => R.stack.length > 1 || R.sheets.length ? back() : go("#/", { replace: true });

window.addEventListener("popstate", e => {
  const st = e.state;
  if (!st || !st.id){                                  // 주소창에 직접 적었거나 밖에서 온 링크
    while (R.sheets.length) R.sheets.pop().drop();
    const id = ++R.seq;
    history.replaceState({ id, sheet: 0 }, "");
    openPage(id);
  } else {
    while (R.sheets.length > (st.sheet || 0)) R.sheets.pop().drop();
    const i = R.stack.findIndex(p => p.id === st.id);
    if (i < 0) openPage(st.id);
    else if (i < R.stack.length - 1){ R.stack.splice(i + 1).forEach(p => { p.off && p.off(); p.el.remove(); }); showPage(R.stack[i]); }
  }
  if (R.done) R.done();
});

document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest('a[href^="#/"]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  e.preventDefault();
  go(a.getAttribute("href"));
});

/* ---------- 창(아래에서 올라오는 판) ----------
   const s = await sheet({ title, body, onClose }); s.close(값) 은 다 닫힌 뒤에 끝난다 */
async function sheet(o){
  if (R.wait) await R.wait;
  const el = document.createElement("div");
  el.className = "veil " + (o.cls || "");
  el.innerHTML = String(h`<div class="sheet" role="dialog" aria-modal="true" aria-label="${o.title || "창"}">
    <div class="sheet-h"><h2>${o.title || ""}</h2><button class="ib" data-close aria-label="닫기">${ic("close")}</button></div>
    <div class="sheet-b">${o.body instanceof Raw ? o.body : ""}</div></div>`);
  if (o.body instanceof Element) el.querySelector(".sheet-b").appendChild(o.body);
  const was = document.activeElement;
  const s = {
    el, box: el.querySelector(".sheet-b"), result: undefined,
    drop(){
      el.classList.add("out"); setTimeout(() => el.remove(), 180);
      if (!R.sheets.length) document.body.classList.remove("locked");
      if (was && was.focus && document.contains(was)) was.focus({ preventScroll: true });
      if (o.onClose) o.onClose(s.result);
    },
    close(v){ const i = R.sheets.indexOf(s); if (i < 0) return Promise.resolve(); s.result = v; return back(R.sheets.length - i); },
  };
  /* 바깥을 눌러 닫는 것은 누르기 시작한 곳도 바깥일 때만. 창을 연 손가락이 떨어지며 생긴 click 에 닫히지 않게 한다 */
  let out = false;
  el.addEventListener("pointerdown", e => { out = e.target === el; });
  el.addEventListener("click", e => { if ((e.target === el && out) || e.target.closest("[data-close]")) s.close(); out = false; });
  document.body.appendChild(el);
  document.body.classList.add("locked");
  R.sheets.push(s);
  history.pushState({ id: cur().id, sheet: R.sheets.length }, "");
  return s;
}
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && R.sheets.length){ e.preventDefault(); R.sheets[R.sheets.length - 1].close(); }
});

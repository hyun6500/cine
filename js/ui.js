FILEV.ui = "3.02";
/* =====================================================================
   ui.js - 여러 화면이 함께 쓰는 부품
   아이콘, 포스터, 종이 표, 별점, 알림, 확인 창, 비밀번호 창
   ===================================================================== */
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => [...(el || document).querySelectorAll(s)];
const put = (el, x) => { el.innerHTML = x instanceof Raw ? x.s : hval(x); return el; };
/* 화면 하나의 누르기를 한 곳에서 받는다. <button data-a="이름"> 이면 acts.이름(버튼, 이벤트) */
function acts(el, map){
  el.onclick = e => {
    const b = e.target.closest("[data-a]");
    if (!b || !el.contains(b) || !map[b.dataset.a]) return;
    if (b.tagName === "A") e.preventDefault();
    map[b.dataset.a](b, e);
  };
}

/* ---------- 아이콘: 24 격자, 선 ---------- */
const ICON = {
  home: '<rect x="3" y="10.5" width="12.5" height="9" rx="1.6"/><path d="m15.5 14 5.5-2.8v8L15.5 16.5"/><circle cx="6.2" cy="6.6" r="2.6"/><circle cx="12.6" cy="6.6" r="2.6"/>',
  lib: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="7.4" r="1.9"/><circle cx="7.9" cy="14.3" r="1.9"/><circle cx="16.1" cy="14.3" r="1.9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  stats: '<path d="M5 20v-7M12 20V5M19 20V10"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m20 20-4.3-4.3"/>',
  set: '<path d="M4 7.5h9M18 7.5h2M4 16.5h2M11 16.5h9"/><circle cx="15.5" cy="7.5" r="2.3"/><circle cx="8.5" cy="16.5" r="2.3"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="m9 5 7 7-7 7"/>', down: '<path d="m6 9.5 6 6 6-6"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  heart: '<path d="M12 20s-7.5-4.7-7.5-10A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.5 10c0 5.3-7.5 10-7.5 10z"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>',
  ticket: '<path d="M3 8V6h18v2.8a3.2 3.2 0 0 0 0 6.4V18H3v-2.8a3.2 3.2 0 0 0 0-6.4zM14.5 6v2M14.5 11v2M14.5 16v2"/>',
  camera: '<path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z"/><circle cx="12" cy="13" r="3.3"/>',
  stage: '<path d="M3 4h18M4.5 4v8.5c0 3-.5 5-1.5 7M19.5 4v8.5c0 3 .5 5 1.5 7M8.5 4c0 5-1.5 8-4 10M15.5 4c0 5 1.5 8 4 10M8 20h8"/>',
  file: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>',
  star: '<path d="m12 3.8 2.5 5.3 5.8.7-4.3 4 1.1 5.8L12 16.7l-5.1 2.9L8 13.8l-4.3-4 5.8-.7z"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
  hide: '<path d="M4 4l16 16M9.5 5.9A9.8 9.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.7M6.2 7.5A16.5 16.5 0 0 0 2.5 12S6 18.5 12 18.5c1.4 0 2.7-.4 3.8-.9"/>',
  lock: '<rect x="5" y="10.5" width="14" height="9.5" rx="1.8"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  open: '<rect x="5" y="10.5" width="14" height="9.5" rx="1.8"/><path d="M8 10.5V8a4 4 0 0 1 7.7-1.5"/>',
  share: '<path d="M12 15V4M8 7.5 12 3.5l4 4M5 12v8h14v-8"/>', save: '<path d="M12 4v11M8 11.5l4 4 4-4M5 16v4h14v-4"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  grid: '<path d="M4 4h4.5v6H4zM9.8 4h4.5v6H9.8zM15.6 4H20v6h-4.4zM4 14h4.5v6H4zM9.8 14h4.5v6H9.8zM15.6 14H20v6h-4.4z"/>',
  list: '<path d="M4 6.5h3v4H4zM10 8.5h10M4 14h3v4H4zM10 16h10"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>', ext: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/>', check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  redo: '<path d="M20 5v5h-5M19.5 10A8 8 0 1 0 20 14"/>', person: '<circle cx="12" cy="8.2" r="3.7"/><path d="M4.5 20c.8-4 3.8-6 7.5-6s6.7 2 7.5 6"/>',
  pin: '<path d="M12 21s6.5-6.2 6.5-11a6.5 6.5 0 0 0-13 0c0 4.8 6.5 11 6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.2l3.3 2"/>', broom: '<path d="M14 4l-3.5 8.5M7 12l9 3.5-2 5.5H4.5c1.8-2.2 2.3-5 2.5-9z"/>',
  image: '<rect x="4" y="3.5" width="16" height="17" rx="2"/><circle cx="9" cy="9" r="1.7"/><path d="m4.5 18 5-5 3.5 3.5 2.5-2.5 4 4"/>',
  sheet: '<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M4 9.5h16M4 14.7h16M10 4v16"/>', film: '<rect x="3" y="5" width="18" height="14" rx="1.5"/><path d="M7 5v14M17 5v14M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4"/>',
};
const ic = (n, c) => raw(`<svg class="ic${c ? " " + c : ""}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n] || ""}</svg>`);

/* ---------- 머리글 ---------- */
function head(o){
  return h`<header class="hd ${o.over ? "over" : o.late ? "late" : ""}">
    ${o.back ? h`<button class="ib" data-goback aria-label="뒤로">${ic("back")}</button>` : ""}
    <h1>${o.title || ""}</h1>
    <div class="hd-r">${o.right || ""}
      ${o.plain ? "" : h`<a class="ib" href="#/search" aria-label="찾기">${ic("search")}</a><a class="ib" href="#/settings" aria-label="설정">${ic("set")}</a>`}</div>
  </header>`;
}
document.addEventListener("click", e => { if (e.target.closest && e.target.closest("[data-goback]")) goBack(); });
/* 내려가면 머리글에 바탕을 깐다. 작품 화면은 배경 그림을 지난 뒤에 제목이 나온다 */
window.addEventListener("scroll", () => { const x = document.querySelector(".page:not([hidden]) .hd"); if (x) x.classList.toggle("solid", window.scrollY > (x.classList.contains("over") ? 210 : x.classList.contains("late") ? 90 : 6)); }, { passive: true });

const sec = (title, body, more) => body ? h`<section class="sec"><div class="sec-h"><h2>${title}</h2>${more || ""}</div>${body}</section>` : "";
const empty = (t, d, b) => h`<div class="empty"><p>${t}</p>${d ? h`<span>${d}</span>` : ""}${b || ""}</div>`;
const seg = (items, on, name) => h`<div class="seg" role="tablist">${items.map(([v, t, n]) => h`<button role="tab" aria-selected="${String(v) === String(on)}" class="${String(v) === String(on) ? "on" : ""}" data-a="${name}" data-v="${v}">${t}${n != null ? h` <i>${num(n)}</i>` : ""}</button>`)}</div>`;
const pick = (items, on, name) => h`<div class="picks">${items.map(x => { const [v, t] = Array.isArray(x) ? x : [x, x]; return h`<button type="button" class="pick ${String(v) === String(on ?? "") ? "on" : ""}" data-a="${name}" data-v="${v}">${t}</button>`; })}</div>`;

/* ---------- 포스터 ----------
   글자를 먼저 깔고 그림이 그 위를 덮는다. 그림을 못 받아도 무슨 작품인지는 보인다 */
const pimg = (p, size = "w342") => p ? raw(`<img src="${IMG}${size}${esc(p)}" alt="" loading="lazy" decoding="async" onload="this.classList.add('ld')" onerror="this.remove()">`) : "";
const po = (w, size, x) => h`<span class="po ${w.poster ? "" : "np"}"><span class="pt">${w.title}</span>${pimg(w.poster, size)}${x || ""}</span>`;
const seasonTag = w => w.season ? h`<em class="sn">시즌 ${w.season}</em>` : "";
const tile = (w, o = {}) => h`<a class="tile ${o.cls || ""}" href="${workLink(w)}" aria-label="${w.title}${w.season ? " 시즌 " + w.season : ""}">${po(w, o.size, o.over)}${o.cap === false ? "" : o.cap || (w.rate != null || w.seen > 1 ? h`<span class="tc">${w.rate != null ? h`<b class="rt">${ic("star")}${rateText(w.rate)}</b>` : ""}${w.seen > 1 ? h`<i>${w.seen}번</i>` : ""}</span>` : "")}</a>`;
/* 고르는 목록. 글자 너비만큼만 자리를 차지하게 하고 진짜 select 는 그 위에 투명하게 겹친다 */
const choose = (items, on, attr, label) => h`<label class="sel"><span>${(items.find(x => String(x[0]) === String(on)) || items[0])[1]}</span>${raw(`<select ${attr} aria-label="${esc(label)}">`)}${items.map(([k, t]) => h`<option value="${k}" ${String(k) === String(on) ? "selected" : ""}>${t}</option>`)}${raw("</select>")}${ic("down")}</label>`;
const medDot = m => h`<i class="md ${m}"></i>`;

/* ---------- 별점 ---------- */
const STAR5 = "M12 2.6l2.8 6 6.5.8-4.8 4.5 1.3 6.5L12 17.2l-5.8 3.2 1.3-6.5L2.7 9.4l6.5-.8z";
const star5 = () => Array.from({ length: 5 }, (_, i) => `<path transform="translate(${i * 24} 0)" d="${STAR5}"/>`).join("");
let _sid = 0;
const stars = (v, cls) => { const id = "s" + ++_sid; return raw(`<svg class="stars ${cls || ""}" viewBox="0 0 120 24" role="img" aria-label="${v == null ? "별점 없음" : "별점 " + rateText(v)}"><defs><clipPath id="${id}"><rect width="${(v || 0) * 24}" height="24"/></clipPath></defs><g class="off">${star5()}</g><g class="on" clip-path="url(#${id})">${star5()}</g></svg>`); };

/* 손가락으로 훑어 매기는 별점. 반 칸까지 잡힌다. 같은 값을 다시 누르면 지운다.
   화면을 넘기다 스친 것은 매기지 않는다: css 의 touch-action 이 넘기기를 브라우저에 맡기고, 그때 pointercancel 이 온다 */
function starInput(box, v, onPick, o = {}){
  let now = v == null ? null : +v;
  box.classList.add("starin");
  put(box, h`${stars(now, o.cls)}<output class="${now == null ? "none" : ""}">${now == null ? (o.none ?? "") : rateText(now)}</output>`);
  const svg = $("svg", box), rect = $("clipPath rect", box), out = $("output", box);
  svg.setAttribute("role", "slider"); svg.setAttribute("tabindex", "0"); svg.setAttribute("aria-valuemin", "0"); svg.setAttribute("aria-valuemax", "5"); svg.setAttribute("aria-label", o.label || "별점");
  const show = x => { rect.setAttribute("width", (x || 0) * 24); out.className = x == null ? "none" : ""; out.textContent = x == null ? (o.none ?? "") : rateText(x); svg.setAttribute("aria-valuenow", x || 0); svg.setAttribute("aria-valuetext", x == null ? "별점 없음" : rateText(x) + "점"); };
  const at = e => { const b = svg.getBoundingClientRect(); return clamp(Math.ceil((e.clientX - b.left) / b.width * 10) / 2, .5, 5); };
  let down = null;
  const commit = async x => { const was = now; now = x; show(now); if (onPick && await onPick(now) === false){ now = was; show(now); } };
  svg.onpointerdown = e => { e.preventDefault(); down = { x: e.clientX, v: at(e) }; svg.setPointerCapture(e.pointerId); show(down.v); };
  svg.onpointermove = e => { if (down){ down.v = at(e); if (Math.abs(e.clientX - down.x) > 6) down.moved = true; show(down.v); } };
  /* 톡 누른 것은 click 이 온 뒤에 처리한다. pointerup 에서 바로 비밀번호 창을 열면, 뒤따라온 click 이 그 창 위에 떨어져 창이 닫힌다 */
  let tap = null;
  svg.onpointerup = () => { if (!down) return; const d = down; down = null; if (d.moved) commit(d.v); else tap = d.v; };
  svg.onpointercancel = () => { down = null; show(now); };
  svg.onclick = e => { e.stopPropagation(); e.preventDefault(); if (tap == null) return; const v = tap; tap = null; commit(v === now ? null : v); };
  svg.onkeydown = e => { const d = { ArrowRight: .5, ArrowUp: .5, ArrowLeft: -.5, ArrowDown: -.5 }[e.key]; if (d){ e.preventDefault(); commit(clamp((now || 0) + d, 0, 5) || null); } };
  show(now);
  return { get: () => now, set: x => { now = x; show(x); } };
}

/* ---------- 종이 표 ----------
   관람 기록 하나가 표 한 장이다. 극장은 누런 종이, 집에서 본 것은 푸른 종이.
   앞으로 볼 표는 성하고, 다녀온 표에는 검표 구멍이 있다 */
function when(r){
  if (r.undated) return { d: "언젠가", s: "", t: "" };
  const y = r.date.slice(0, 4);
  return { d: `${+r.date.slice(5, 7)}.${+r.date.slice(8)}`, s: `${y} ${wdOf(r.date)}`, t: r.time };
}
function whereLine(r){
  const v = r.venue;
  if (v.brand) return { a: venueName(v), b: [v.hall, S.priv && r.seat ? "좌석 " + r.seat : ""].filter(Boolean).join(", ") };
  return { a: r.plat || (r.place ? r.place : r.med === "etc" ? "어디서 봤는지 모름" : ""), b: r.plat ? r.place : "" };
}
function span(r){
  if (r.eps && r.start && r.start !== r.date) return `${dot(r.start.slice(2))}부터 ${r.eps}화`;
  if (r.eps) return `${r.eps}화`;
  return r.start && r.start !== r.date ? `${dot(r.start.slice(2))}부터` : "";
}
function countdown(r, now = new Date()){
  const d = dayDiff(ymdOf(now), r.date);
  if (d > 1) return `${d}일 뒤`;
  if (d === 1) return "내일";
  if (!r.time) return "오늘";
  const m = Math.round((toDate(r.date, r.time) - now) / 6e4);
  return m > 90 ? `${Math.round(m / 60)}시간 뒤` : m > 0 ? `${m}분 뒤` : "상영 중";
}
/* o.poster: 왼쪽에 포스터, o.title: 제목 줄, o.plan: 앞으로 볼 표 */
function ticket(r, o = {}){
  const w = r.w || { title: r.title }, t = when(r), p = whereLine(r);
  const tag = o.href ? "a" : "button";
  return h`${raw(`<${tag} class="tk ${r.med === "ott" ? "sky" : ""} ${o.plan ? "" : "used"} ${o.poster ? "has-po" : ""}" ${o.href ? `href="${esc(o.href)}"` : 'type="button"'} data-a="${o.a || ""}" data-no="${esc(r.no)}">`)}
    ${o.poster ? po(w, "w185") : ""}
    <span class="tk-m">${o.title ? h`<strong>${w.title}${seasonTag(w)}</strong>` : ""}
      <span class="tk-w">${p.a}</span>${p.b ? h`<span class="tk-h">${p.b}</span>` : ""}${span(r) ? h`<span class="tk-h">${span(r)}</span>` : ""}
      ${o.plan ? "" : r.rate != null ? h`<span class="tk-r">${stars(r.rate, "ink")}<b>${rateText(r.rate)}</b></span>` : ""}
      ${r.review ? h`<q>${r.review}</q>` : ""}
      ${S.priv && r.memo ? h`<span class="tk-p">${ic("lock")}${r.memo}</span>` : ""}</span>
    <span class="tk-s">${o.plan ? h`<em>${countdown(r)}</em>` : ""}<b class="${t.d.length > 5 ? "sm" : ""}">${t.d}</b><small>${t.s}</small>${t.t ? h`<small class="tm">${t.t}</small>` : ""}</span>
  ${raw(`</${tag}>`)}`;
}

/* ---------- 알림 ---------- */
function toast(msg, o = {}){
  const box = $("#toasts"), t = document.createElement("div");
  t.className = "toast" + (o.bad ? " bad" : "");
  put(t, h`<span>${msg}</span>${o.act ? h`<button>${o.act}</button>` : ""}`);
  const off = () => { t.classList.add("out"); setTimeout(() => t.remove(), 200); };
  if (o.act) $("button", t).onclick = () => { off(); o.fn(); };
  while (box.children.length > 1) box.firstChild.remove();
  box.appendChild(t);
  setTimeout(off, o.ms || (o.act ? 7000 : o.bad ? 6000 : 3000));
}

/* ---------- 확인 창과 비밀번호 창 ---------- */
function confirmSheet(o){
  return new Promise(async ok => {
    const s = await sheet({ title: o.title, cls: "small", onClose: v => ok(!!v), body: h`<div class="say">${o.body || ""}</div>
      <div class="btns"><button class="btn ${o.bad ? "bad" : "main"}" data-ok>${o.ok || "계속"}</button><button class="btn" data-close>${o.no || "그만두기"}</button></div>` });
    $("[data-ok]", s.el).onclick = () => s.close(true);
    $("[data-ok]", s.el).focus();
  });
}
function askPassword(why){
  return new Promise(async ok => {
    const can = verOk(S.server || "0");
    const s = await sheet({ title: "편집 잠금 풀기", cls: "small", onClose: v => ok(!!v), body: h`<form class="say">
      <p>${why || "고치거나 적으려면 비밀번호가 필요합니다"}.</p>
      <label class="f"><span>비밀번호</span><input type="password" name="pw" autocomplete="current-password" required></label>
      ${can ? h`<label class="chk"><input type="checkbox" name="keep" ${pref.get("keep", true) ? "checked" : ""}><span>이 기기에서 30일 동안 풀어 두기</span></label>` : h`<p class="note">10분 동안 쓰지 않으면 다시 잠깁니다.</p>`}
      <p class="err" role="alert"></p>
      <div class="btns"><button class="btn main">풀기</button><button type="button" class="btn" data-close>그만두기</button></div></form>` });
    const f = $("form", s.el), b = $(".btn.main", f);
    setTimeout(() => f.pw.focus(), 60);
    f.onsubmit = async e => {
      e.preventDefault();
      b.disabled = true; b.textContent = "확인하는 중"; $(".err", f).textContent = "";
      try { const keep = !!(f.keep && f.keep.checked); await login(f.pw.value, keep); if (f.keep) pref.set("keep", keep); await s.close(true); pushMeta(); }
      catch (x){ $(".err", f).textContent = x.message; f.pw.select(); }
      b.disabled = false; b.textContent = "풀기";
    };
  });
}

/* 화면에 들어올 때 한 번 부른다(더 그리기, 늦게 불러오기) */
function whenSeen(el, fn, margin = "600px"){
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)){ io.disconnect(); fn(); } }, { rootMargin: margin });
  io.observe(el);
  return () => io.disconnect();
}

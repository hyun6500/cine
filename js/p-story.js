FILEV.story = "3.01";
/* =====================================================================
   p-story.js - 스토리 이미지
   1080 x 1920 캔버스에 표 한 장, 포스터 묶음, 한 달 달력, 한 해 결산을 그려 PNG 로 내보낸다.
   [중요] 달력에서 하루를 나누는 shotRects 는 css 의 .shot.n1~n4 와 같은 규칙이다. 한쪽을 바꾸면 다른 쪽도 맞출 것
   ===================================================================== */
const SW = 1080, SH = 1920;
const ST_KIND = [["one", "표 한 장"], ["4", "4편"], ["9", "9편"], ["12", "12편"], ["16", "16편"], ["cal", "한 달"], ["recap", "한 해"]];
const ST_COLS = { 4: 2, 9: 3, 12: 3, 16: 4 };
const F_T = "Hahmlet, serif", F_B = "'Pretendard Variable', Pretendard, sans-serif", F_N = "'Barlow Condensed', sans-serif";
const C = { room: "#14100E", seat: "#272019", rail: "#3A3029", screen: "#F6F0E6", dim: "#C2B6A7", faint: "#978A7C", lamp: "#F4BC4F", ink: "#2A211A", ink2: "#6A5A48", paper: ["#F0E4CC", "#E3D3B3"], sky: ["#D6E3F3", "#BFD2EA"] };

/* ---------- 그림 받기 ----------
   화면의 <img> 가 받아 둔 같은 주소에는 CORS 머리글이 없어 캔버스가 막힌다. 꼬리표를 붙여 따로 받는다 */
const _im = new Map();
function loadImg(path, size){
  if (!path) return Promise.resolve(null);
  const u = IMG + size + path + "?cine=1";
  if (!_im.has(u)) _im.set(u, new Promise(ok => { const im = new Image(); im.crossOrigin = "anonymous"; im.onload = () => ok(im); im.onerror = () => { _im.delete(u); ok(null); }; im.src = u; }));
  return _im.get(u);
}
function rr(g, x, y, w, h, r){ g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : (g.moveTo(x + r, y), g.arcTo(x + w, y, x + w, y + h, r), g.arcTo(x + w, y + h, x, y + h, r), g.arcTo(x, y + h, x, y, r), g.arcTo(x, y, x + w, y, r), g.closePath()); }
function cover(g, im, x, y, w, h){ const s = Math.max(w / im.width, h / im.height), a = im.width * s, b = im.height * s; g.drawImage(im, x + (w - a) / 2, y + (h - b) / 2, a, b); }
function fit(g, t, w){ t = String(t || ""); if (g.measureText(t).width <= w) return t; while (t.length > 1 && g.measureText(t + "...").width > w) t = t.slice(0, -1); return t.trimEnd() + "..."; }
/* 두 줄까지. 낱말 사이에서 끊고, 안 되면 글자에서 끊는다 */
function lines(g, t, w, max = 2){
  const out = []; let l = "";
  String(t || "").split(/(\s+)/).forEach(x => { if (g.measureText(l + x).width <= w || !l){ l += x; return; } out.push(l.trim()); l = x.trim(); });
  if (l.trim()) out.push(l.trim());
  if (out.length > max){ out.splice(max - 1, out.length, out.slice(max - 1).join(" ")); }
  return out.map(x => fit(g, x, w));
}
const T = (g, s, x, y, font, color, align = "left") => { g.font = font; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y); return g.measureText(s).width; };
const _star = typeof Path2D !== "undefined" ? new Path2D(STAR5) : null;
function starRow(g, v, x, y, s, on = C.lamp, off = "rgba(255,240,220,.18)"){
  for (let i = 0; i < 5; i++){
    g.save(); g.translate(x + i * s, y); g.scale(s / 24, s / 24); g.fillStyle = off; g.fill(_star);
    const k = clamp(v - i, 0, 1); if (k){ g.beginPath(); g.rect(0, 0, 24 * k, 24); g.clip(); g.fillStyle = on; g.fill(_star); } g.restore();
  }
}
/* 포스터 칸. 그림이 없으면 제목을 적는다 */
async function poster(g, w, x, y, W, H, size, r = 4){
  const im = await loadImg(w.poster, size);
  g.save(); rr(g, x, y, W, H, r); g.clip();
  if (im) cover(g, im, x, y, W, H);
  else { g.fillStyle = C.seat; g.fillRect(x, y, W, H); const f = Math.max(13, W * .11); g.font = `600 ${f}px ${F_T}`; const l = lines(g, w.title, W * .84, 3); l.forEach((s, i) => T(g, s, x + W / 2, y + H / 2 + (i - (l.length - 1) / 2) * f * 1.35 + f * .35, g.font, C.dim, "center")); }
  g.restore();
}

/* ---------- 바탕 ---------- */
function room(g){
  g.fillStyle = C.room; g.fillRect(0, 0, SW, SH);
  const b = g.createRadialGradient(SW * .5, -120, 40, SW * .5, -120, 1500);
  b.addColorStop(0, "rgba(244,206,130,.20)"); b.addColorStop(.45, "rgba(244,206,130,.05)"); b.addColorStop(1, "rgba(244,206,130,0)");
  g.fillStyle = b; g.fillRect(0, 0, SW, SH);
}
function headText(g, o, sub){
  let y = 120; const t = (o.title || "").trim();
  if (t){ y = 150; T(g, fit(Object.assign(g, { font: `600 68px ${F_T}` }), t, SW - 120), SW / 2, y, `600 68px ${F_T}`, C.screen, "center"); y += 56; }
  if (sub){ T(g, sub, SW / 2, y, `500 30px ${F_B}`, C.dim, "center"); y += 20; }
  return y + 30;
}
const foot = g => T(g, "주현 시네마테크", SW / 2, SH - 62, `500 27px ${F_T}`, C.faint, "center");

/* ---------- 종이 표 ---------- */
function paperTicket(g, r, x, y, W, H){
  const cut = W - 260, n = 20, c = r.med === "ott" ? C.sky : C.paper;
  g.save();
  g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = 34; g.shadowOffsetY = 14;
  const p = new Path2D(); p.moveTo(x + 8, y); p.lineTo(x + cut - n, y); p.arc(x + cut, y, n, Math.PI, 0, true); p.lineTo(x + W - 8, y); p.quadraticCurveTo(x + W, y, x + W, y + 8); p.lineTo(x + W, y + H - 8); p.quadraticCurveTo(x + W, y + H, x + W - 8, y + H); p.lineTo(x + cut + n, y + H); p.arc(x + cut, y + H, n, 0, Math.PI, true); p.lineTo(x + 8, y + H); p.quadraticCurveTo(x, y + H, x, y + H - 8); p.lineTo(x, y + 8); p.quadraticCurveTo(x, y, x + 8, y);
  const f = g.createLinearGradient(x, y, x + W, y + H); f.addColorStop(0, c[0]); f.addColorStop(1, c[1]); g.fillStyle = f; g.fill(p); g.restore();
  g.save(); g.strokeStyle = "rgba(42,33,26,.38)"; g.lineWidth = 3; g.setLineDash([3, 11]); g.lineCap = "round"; g.beginPath(); g.moveTo(x + cut, y + n + 14); g.lineTo(x + cut, y + H - n - 10); g.stroke(); g.restore();
  return cut;
}

async function drawOne(g, o){
  const w = o.works[0]; if (!w) return;
  const r = w.rateRow || w.views[0] || w.rows[0] || { med: "th", undated: true, venue: {} }, v = w.rate, rv = w.review;
  const im = await loadImg(w.backdrop, "w1280");
  if (im){ g.save(); g.globalAlpha = .34; cover(g, im, 0, 0, SW, 1050); g.globalAlpha = 1; const f = g.createLinearGradient(0, 0, 0, 1060); f.addColorStop(0, "rgba(20,16,14,.35)"); f.addColorStop(1, C.room); g.fillStyle = f; g.fillRect(0, 0, SW, 1062); g.restore(); }
  g.font = `600 62px ${F_T}`; const tl = lines(g, w.title, 610, 2);
  const H = 128 + tl.length * 76 + 56 + (o.star && v != null ? 74 : 0) + (rv ? 66 : 0) + 48, y = SH - 150 - H, ph = Math.min(1230, y - 130 + 70), pw = ph / 1.5;
  g.save(); g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 60; g.shadowOffsetY = 26; g.fillStyle = C.seat; g.fillRect((SW - pw) / 2, 120, pw, ph); g.restore();
  await poster(g, w, (SW - pw) / 2, 120, pw, ph, "w780", 5);
  const x = 60, W = SW - 120, cut = paperTicket(g, r, x, y, W, H); let yy = y + 100;
  g.font = `600 62px ${F_T}`; tl.forEach(s => { T(g, s, x + 52, yy, `600 62px ${F_T}`, C.ink); yy += 76; }); yy -= 16;
  T(g, fit(Object.assign(g, { font: `500 30px ${F_B}` }), [w.year, w.dirs.slice(0, 2).map(d => d.name).join(", ")].filter(Boolean).join(", "), cut - 100), x + 52, yy, `500 30px ${F_B}`, C.ink2); yy += 56;
  if (o.star && v != null){ starRow(g, v, x + 50, yy - 30, 50, "#B8432F", "rgba(42,33,26,.16)"); T(g, rateText(v), x + 316, yy + 10, `600 52px ${F_N}`, C.ink); yy += 74; }
  if (rv){ T(g, fit(Object.assign(g, { font: `500 34px ${F_T}` }), rv, cut - 100), x + 52, yy + 8, `500 34px ${F_T}`, C.ink); yy += 66; }
  const t = whereLine(r); T(g, fit(Object.assign(g, { font: `600 30px ${F_B}` }), [t.a, t.b].filter(Boolean).join(", "), cut - 100), x + 52, y + H - 46, `600 30px ${F_B}`, C.ink2);
  const q = when(r), cx = x + cut + 130; T(g, q.d, cx, y + H / 2 + 18, `600 ${q.d.length > 4 ? 82 : 96}px ${r.undated ? F_T : F_N}`, C.ink, "center"); T(g, q.s, cx, y + H / 2 + 66, `500 28px ${F_B}`, C.ink2, "center"); if (q.t) T(g, q.t, cx, y + H / 2 - 82, `600 44px ${F_N}`, C.ink2, "center");
}

async function drawWall(g, o, y0){
  const cols = ST_COLS[o.kind], ws = o.works.slice(0, +o.kind), n = Math.max(1, Math.ceil(ws.length / cols)), gap = cols > 3 ? 18 : 22, cap = (o.name ? (cols > 3 ? 34 : 40) : 0) + (o.star ? (cols > 3 ? 32 : 40) : 0) + 14, bot = SH - 130;
  let W = (SW - 80 - gap * (cols - 1)) / cols; const need = (W * 1.5 + cap) * n + gap * (n - 1); if (need > bot - y0) W = ((bot - y0 - gap * (n - 1)) / n - cap) / 1.5;
  const H = W * 1.5, gw = W * cols + gap * (cols - 1), gh = (H + cap) * n + gap * (n - 1), x0 = (SW - gw) / 2, yy = y0 + Math.max(0, (bot - y0 - gh) / 2);
  await Promise.all(ws.map(w => loadImg(w.poster, "w500")));
  for (let i = 0; i < ws.length; i++){
    const last = Math.floor(i / cols) === n - 1, k = last ? ws.length - (n - 1) * cols : cols, w = ws[i], x = x0 + (gw - (W * k + gap * (k - 1))) / 2 + (i % cols) * (W + gap), y = yy + Math.floor(i / cols) * (H + cap + gap);
    await poster(g, w, x, y, W, H, "w500");
    let c = y + H + (cols > 3 ? 30 : 36);
    if (o.name){ T(g, fit(Object.assign(g, { font: `600 ${cols > 3 ? 23 : 27}px ${F_B}` }), w.title, W), x + W / 2, c, `600 ${cols > 3 ? 23 : 27}px ${F_B}`, C.screen, "center"); c += cols > 3 ? 32 : 38; }
    if (o.star && w.rate != null){ const s = cols > 3 ? 23 : 28; starRow(g, w.rate, x + W / 2 - s * 2.5, c - s * .86, s); }
  }
}

/* 하루 칸을 편수에 맞춰 나눈다. 두 편은 위아래, 세 편은 위 하나 아래 둘, 네 편은 넷으로 */
function shotRects(n, x, y, w, h, g = 2){
  if (n <= 1) return [[x, y, w, h]];
  const a = (w - g) / 2, b = (h - g) / 2;
  if (n === 2) return [[x, y, w, b], [x, y + b + g, w, b]];
  if (n === 3) return [[x, y, w, b], [x, y + b + g, a, b], [x + a + g, y + b + g, a, b]];
  return [[x, y, a, b], [x + a + g, y, a, b], [x, y + b + g, a, b], [x + a + g, y + b + g, a, b]];
}
async function drawCal(g, o, y0){
  const ym = o.ym, Y = +ym.slice(0, 4), M = +ym.slice(5), rs = S.views.filter(r => r.date.startsWith(ym)), by = {}; rs.forEach(r => (by[r.date] = by[r.date] || []).push(r));
  const lead = new Date(Y, M - 1, 1).getDay(), days = new Date(Y, M, 0).getDate(), wk = Math.ceil((lead + days) / 7), good = goodOf(rs), gap = 8, bot = SH - 120, full = (SW - 72 - gap * 6) / 7;
  await Promise.all(rs.map(r => loadImg(r.w.poster, "w342")));
  /* 달력이 주인공이다. 목록을 넣느라 칸을 80% 아래로 줄이지 않고 목록 줄을 줄인다 */
  let k = 1, n = 0; const room2 = m => bot - y0 - 46 - (m ? 118 + m * 58 + (good.length > m ? 40 : 0) : 0), need = full * 1.5 * wk + gap * (wk - 1);
  for (n = Math.min(good.length, 8); n >= 0; n--){ k = Math.min(1, room2(n) / need); if (k >= .8 || !n) break; }
  const W = full * k, H = W * 1.5, gw = W * 7 + gap * 6, gh = H * wk + gap * (wk - 1), x0 = (SW - gw) / 2, listH = n ? 118 + n * 58 : 0; let y = y0 + Math.max(0, (bot - y0 - 46 - gh - listH) / 2);
  WD.forEach((d, i) => T(g, d, x0 + i * (W + gap) + W / 2, y + 26, `500 23px ${F_B}`, i === 0 ? "#E2816F" : i === 6 ? "#86B9F2" : C.faint, "center")); y += 46;
  for (let d = 1; d <= days; d++){
    const i = lead + d - 1, x = x0 + (i % 7) * (W + gap), cy = y + Math.floor(i / 7) * (H + gap), l = dayOrder(by[`${ym}-${pad(d)}`] || []);
    if (!l.length){ g.fillStyle = "rgba(255,240,220,.035)"; rr(g, x, cy, W, H, 5); g.fill(); if (o.name) T(g, d, x + 11, cy + 33 * k, `600 ${27 * k}px ${F_N}`, "#5B5047"); continue; }
    const use = l.slice(0, SHOT_MAX), rc = shotRects(use.length, x, cy, W, H);
    g.save(); rr(g, x, cy, W, H, 5); g.clip(); g.fillStyle = C.room; g.fillRect(x, cy, W, H);
    for (let j = 0; j < use.length; j++) await poster(g, use[j].w, ...rc[j], "w342", 0);
    if (o.name){ const f = g.createLinearGradient(0, cy, 0, cy + H * .34); f.addColorStop(0, "rgba(16,12,10,.82)"); f.addColorStop(1, "rgba(16,12,10,0)"); g.fillStyle = f; g.fillRect(x, cy, W, H * .34); }
    g.strokeStyle = C.lamp; g.lineWidth = 7 * k; use.forEach((r, j) => { if (r.w.good){ const [a, b, c, e] = rc[j], q = 3.5 * k; g.strokeRect(a + q, b + q, c - q * 2, e - q * 2); } });
    g.restore();
    if (o.name) T(g, d, x + 11, cy + 33 * k, `600 ${29 * k}px ${F_N}`, "#fff");
    if (l.length > SHOT_MAX){ rr(g, x + W - 46, cy + 8, 38, 30, 15); g.fillStyle = C.lamp; g.fill(); T(g, "+" + (l.length - SHOT_MAX), x + W - 27, cy + 31, `600 25px ${F_N}`, C.room, "center"); }
  }
  if (!n) return;
  let ly = y + gh + 78; T(g, "좋았던 영화", x0, ly, `600 38px ${F_T}`, C.lamp); T(g, `별점 ${GOOD_RATE} 이상 ${good.length}편`, x0 + gw, ly, `500 25px ${F_B}`, C.faint, "right"); ly += 62;
  good.slice(0, n).forEach(r => {
    const w = r.w, rt = rateText(w.rate); T(g, rt, x0 + gw, ly, `600 36px ${F_N}`, C.lamp, "right"); T(g, `${+r.date.slice(8)}일`, x0, ly, `500 26px ${F_B}`, C.faint);
    const dir = fit(Object.assign(g, { font: `500 26px ${F_B}` }), (w.dirs[0] || {}).name || "", gw * .28), dw = g.measureText(dir).width; T(g, dir, x0 + gw - 74, ly, `500 26px ${F_B}`, C.dim, "right");
    T(g, fit(Object.assign(g, { font: `600 31px ${F_B}` }), w.title, gw - 90 - 74 - dw - 26), x0 + 88, ly, `600 31px ${F_B}`, C.screen); ly += 58;
  });
  if (good.length > n) T(g, `그 밖에 ${good.length - n}편`, x0 + 88, ly - 6, `500 25px ${F_B}`, C.faint);
}

async function drawRecap(g, o){
  const d = recapOf(o.year), ps = d.ws.filter(w => w.poster).slice(-35), cols = 7, W = SW / cols, H = W * 1.5, rowsN = Math.min(5, Math.ceil(ps.length / cols));
  await Promise.all(ps.map(w => loadImg(w.poster, "w185")));
  for (let i = 0; i < ps.length; i++) await poster(g, ps[i], (i % cols) * W, Math.floor(i / cols) * H, W - 2, H - 2, "w185", 0);
  const mh = rowsN * H, f = g.createLinearGradient(0, 0, 0, mh + 4); f.addColorStop(0, "rgba(20,16,14,.45)"); f.addColorStop(.55, "rgba(20,16,14,.72)"); f.addColorStop(1, C.room); g.fillStyle = f; g.fillRect(0, 0, SW, mh + 6);
  let y = Math.max(560, mh - 250); T(g, String(o.year), SW / 2, y, `600 330px ${F_N}`, C.screen, "center");
  y += 92; T(g, `${d.rs.length}편을 ${num(d.hrs)}시간 동안 봤습니다`, SW / 2, y, `600 50px ${F_T}`, C.lamp, "center"); y += 74;
  const fs = [["극장에서", `${d.s.th}번`], d.place && ["자주 간 극장", `${d.place[0]} ${d.place[1]}번`], d.dir && d.dir[1] > 1 && ["많이 본 감독", `${d.dir[0]} ${d.dir[1]}편`], d.act && d.act[1] > 1 && ["자주 만난 배우", `${d.act[0]} ${d.act[1]}편`], d.genre[0] && ["즐겨 본 장르", d.genre.map(x => x[0]).join(", ")], d.mon && ["많이 본 달", `${d.mon[0]}월 ${d.mon[1]}편`]].filter(Boolean);
  const best = d.best.slice(0, 5), left = SH - 130 - y - (best.length ? 470 : 0), step = clamp(left / fs.length, 54, 78);
  fs.forEach(([a, b]) => { y += step; T(g, a, 110, y, `500 31px ${F_B}`, C.faint); T(g, fit(Object.assign(g, { font: `600 35px ${F_B}` }), b, 640), SW - 110, y, `600 35px ${F_B}`, C.screen, "right"); });
  if (best.length){
    y += 96; T(g, "가장 좋았던 작품", 110, y, `600 38px ${F_T}`, C.lamp); y += 34; const n = best.length, bw = Math.min(170, (SW - 220 - 18 * (n - 1)) / n);
    for (let i = 0; i < n; i++){ const x = 110 + i * (bw + 18), w = best[i]; await poster(g, w, x, y, bw, bw * 1.5, "w342"); if (o.star) starRow(g, w.rate, x + bw / 2 - 57, y + bw * 1.5 + 14, 23); }
  }
}

/* ---------- 화면 ---------- */
let _drawSeq = 0;
async function drawStory(cv, o){
  const my = ++_drawSeq, buf = document.createElement("canvas"); buf.width = SW; buf.height = SH; const g = buf.getContext("2d");
  const words = [o.title, ...o.works.flatMap(w => [w.title, w.review, ...w.dirs.map(d => d.name)]), "주현 시네마테크 좋았던 영화 가장 작품 월요일 별점 이상 편을 시간 동안 봤습니다 언젠가"].join("");
  await Promise.all([`600 60px Hahmlet`, `500 30px Hahmlet`, `600 30px 'Pretendard Variable'`, `500 30px 'Pretendard Variable'`].map(f => document.fonts.load(f, words).catch(() => {})).concat(document.fonts.load(`600 60px 'Barlow Condensed'`, "0123456789.:+").catch(() => {})));
  room(g);
  const ds = o.works.map(w => w.last).filter(Boolean).sort(), sub = o.kind === "cal" ? (() => { const l = S.views.filter(r => r.date.startsWith(o.ym)); return l.length ? `${l.length}편, ${uniq(l.map(r => r.date)).length}일` : "기록이 없는 달입니다"; })() : o.works.length ? `${o.works.length}편${ds.length > 1 ? `, ${dot(ds[0])}부터 ${dot(ds[ds.length - 1])}까지` : ""}` : "작품을 골라 주세요";
  if (o.kind === "one") await drawOne(g, o); else if (o.kind === "recap") await drawRecap(g, o); else { const y = headText(g, o, sub); o.kind === "cal" ? await drawCal(g, o, y) : await drawWall(g, o, y); }
  foot(g);
  if (my !== _drawSeq || !cv.isConnected) return false;
  cv.getContext("2d").drawImage(buf, 0, 0); cv.dataset.done = my;
  return true;
}

route("story", { title: "스토리 이미지", render(el, p){
  const st = p.st;
  if (!st.kind){
    const [a, b] = p.args;
    if (a === "cal"){ st.kind = "cal"; st.ym = b || today().slice(0, 7); st.title = ymName(st.ym); }
    else if (a === "recap"){ st.kind = "recap"; st.year = +b || +today().slice(0, 4); }
    else if (a === "w"){ st.kind = "one"; st.keys = [keyFromLink(b)]; }
    else { st.kind = "9"; st.keys = uniq(S.views.filter(r => !r.w.junk).map(r => r.w.key)).slice(0, 9); st.title = "요즘 본 것들"; }
    st.star = true; st.name = true; st.keys = st.keys || []; st.ym = st.ym || today().slice(0, 7); st.year = st.year || +today().slice(0, 4);
  }
  const wall = ST_COLS[st.kind], cap = st.kind === "one" ? 1 : +st.kind || 0;
  const o = () => ({ ...st, works: st.kind === "recap" || st.kind === "cal" ? [] : st.keys.map(k => S.works.get(k)).filter(Boolean).slice(0, cap) });
  put(el, h`${head({ title: "스토리 이미지", back: true, plain: true })}<div class="wrap story">
    <div class="st-p"><canvas width="${SW}" height="${SH}" aria-label="만들어질 이미지 미리 보기"></canvas><div class="btns mid"><button class="btn main" data-a="share">${ic("share")}공유하기</button><button class="btn" data-a="save">${ic("save")}저장하기</button></div></div>
    <div class="st-o"><div class="f"><span>모양</span>${pick(ST_KIND, st.kind, "kind")}</div>
      ${wall || st.kind === "cal" ? h`<label class="f"><span>제목</span><input data-title value="${st.title || ""}" maxlength="24" placeholder="비워 두면 제목 없이 그립니다"></label>` : ""}
      ${st.kind === "cal" ? h`<div class="f"><span>달</span><div class="stp"><button class="ib" data-a="ym" data-v="-1" aria-label="이전 달">${ic("back")}</button><b>${ymName(st.ym)}</b><button class="ib" data-a="ym" data-v="1" aria-label="다음 달">${ic("next")}</button></div></div>` : ""}
      ${st.kind === "recap" ? h`<div class="f"><span>해</span>${pick(yearsList().slice(0, 12), st.year, "year")}</div>` : ""}
      <div class="f"><span>함께 넣기</span><div class="picks"><button class="pick ${st.star ? "on" : ""}" data-a="star">별점</button>${st.kind === "one" || st.kind === "recap" ? "" : h`<button class="pick ${st.name ? "on" : ""}" data-a="name">${st.kind === "cal" ? "날짜" : "작품 이름"}</button>`}</div></div>
      ${cap ? h`<div class="f"><span>작품 ${Math.min(st.keys.length, cap)}/${cap}${st.keys.length ? h` <button class="tb" data-a="none">모두 빼기</button>` : ""}</span><label class="sf">${ic("search")}<input type="search" data-q value="${st.q || ""}" placeholder="제목으로 찾기" aria-label="작품 찾기"></label><div class="wall small pickw" data-pool></div></div>` : ""}</div></div>`);
  const cv = $("canvas", el), draw = () => drawStory(cv, o()).catch(e => { console.error("[cine] story", e); toast("이미지를 그리지 못했습니다", { bad: true }); });
  const pool = () => { const box = $("[data-pool]", el); if (!box) return; const q = (st.q || "").toLowerCase(), l = seenWorks().filter(w => !w.junk && (!q || w.find.includes(q) || (isCho(q) && w.cho.includes(q)))).sort(byDesc(w => w.last)), on = st.keys.map(k => S.works.get(k)).filter(Boolean);
    put(box, h`${uniq([...(q ? [] : on), ...l]).slice(0, 60).map(w => { const i = st.keys.indexOf(w.key); return h`<button class="tile ${i >= 0 ? "on" : ""}" data-a="take" data-k="${w.key}" aria-pressed="${i >= 0}" aria-label="${w.title}">${po(w, "w185", i >= 0 ? h`<b class="ord">${i + 1}</b>` : "")}</button>`; })}`); };
  pool(); draw();
  const ti = $("[data-title]", el); let t; if (ti) ti.oninput = () => { st.title = ti.value; clearTimeout(t); t = setTimeout(draw, 250); };
  const qi = $("[data-q]", el); if (qi) qi.oninput = () => { st.q = qi.value; clearTimeout(t); t = setTimeout(pool, 180); };
  const file = () => `시네마테크 ${st.kind === "cal" ? st.ym : st.kind === "recap" ? st.year : (o().works[0] || { title: "" }).title.replace(/[^\p{L}\p{N} ]/gu, "").slice(0, 20)}.png`, blob = () => new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error("이미지를 만들지 못했습니다")), "image/png"));
  const save = async () => { try { saveBlob(await blob(), file()); toast("이미지를 저장했습니다"); } catch (e){ toast(e.message, { bad: true }); } };
  acts(el, {
    kind: b => { const v = b.dataset.v; if (v === "cal" && st.kind !== "cal") st.title = ymName(st.ym); else if (st.kind === "cal" && v !== "cal") st.title = "요즘 본 것들"; st.kind = v; repaint2(p); },
    ym: b => { st.ym = ymAdd(st.ym, +b.dataset.v); if (/^\d{4}년 \d+월$/.test(st.title) || !st.title) st.title = ymName(st.ym); repaint2(p); }, year: b => { st.year = +b.dataset.v; repaint2(p); },
    star: () => { st.star = !st.star; repaint2(p); }, name: () => { st.name = !st.name; repaint2(p); }, none: () => { st.keys = []; repaint2(p); },
    take: b => { const k = b.dataset.k, i = st.keys.indexOf(k); if (i >= 0) st.keys.splice(i, 1); else if (cap === 1) st.keys = [k]; else if (st.keys.length >= cap){ toast(`${cap}편까지 고를 수 있습니다. 하나를 빼거나 모양을 바꿔 주세요`); return; } else st.keys.push(k); repaint2(p); },
    save, share: async () => { try { const f = new File([await blob()], file(), { type: "image/png" }); if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f] }); else save(); } catch (e){ if (e.name !== "AbortError") save(); } },
  });
}});

FILEV.viz = "3.01";
/* =====================================================================
   viz.js - 그래프 조각
   가로 막대는 한 겹짜리 띠에 그러데이션을 직접 적어 그린다. 예전에 옛 CSS 가 남은 휴대폰에서
   막대가 비어 보인 일이 세 번 있었다. 값은 늘 글자로 함께 보여 준다
   ===================================================================== */
const VC = { th: "#F4BC4F", ott: "#6FA8E8", etc: "#8C8075", red: "#E2573F" };
const track = (pct, c = VC.th, hgt = 7) => { const p = clamp(Math.round(pct * 10) / 10, 1.5, 100); return raw(`<span class="trk" style="display:block;width:100%;height:${hgt}px;border-radius:99px;background:linear-gradient(to right,${c} 0%,${c} ${p}%,rgba(255,240,220,.09) ${p}%,rgba(255,240,220,.09) 100%)"></span>`); };

/* 순위 막대. items: [이름, 수, 링크, 보탬말] */
function hbars(items, o = {}){
  const max = Math.max(...items.map(x => x[1]), 1);
  return h`<div class="hb">${items.map(x => { const inner = h`<span class="hb-t"><b>${x[0]}</b><i>${num(x[1])}${o.unit || ""}</i></span>${track(x[1] / max * 100, o.color)}`; return x[2] ? h`<a href="${x[2]}">${inner}</a>` : h`<div>${inner}</div>`; })}</div>`;
}
/* 세로 기둥. cols: { k, label, th, ott, etc, n, say } 를 누르면 아래 줄에 값이 나온다 */
function columns(cols, o = {}){
  const max = Math.max(...cols.map(c => c.n), 1), H = o.h || 110, best = cols.reduce((a, c) => c.n > a.n ? c : a, cols[0]);
  return h`<div class="cols" data-cols style="--k:${cols.length}">${cols.map(c => h`<button type="button" data-say="${c.say}" ${c.href ? raw(`data-href="${esc(c.href)}"`) : ""} aria-label="${c.say}">
    <span class="col" style="height:${H}px">${["th", "ott", "etc"].map(m => c[m] ? raw(`<i class="${m}" style="height:${Math.max(2, c[m] / max * (H - 16))}px"></i>`) : "")}${c.n && (o.nums || c === best) ? h`<b>${c.n}</b>` : ""}</span><small>${c.label}</small></button>`)}</div><p class="sayline" data-line>${best.say}</p>`;
}
document.addEventListener("click", e => {
  const b = e.target.closest && e.target.closest("[data-cols] button");
  if (!b) return;
  const wrap = b.closest("[data-cols]"), line = wrap.nextElementSibling;
  $$("button", wrap).forEach(x => x.classList.toggle("on", x === b));
  put(line, h`${b.dataset.say}${b.dataset.href ? h` <a href="${b.dataset.href}">보기</a>` : ""}`);
});
const medSplit = rs => ({ th: rs.filter(r => r.med === "th").length, ott: rs.filter(r => r.med === "ott").length, etc: rs.filter(r => r.med === "etc").length, n: rs.length });
const medSay = s => [s.th ? `극장 ${s.th}` : "", s.ott ? `집 ${s.ott}` : "", s.etc ? `그 밖 ${s.etc}` : ""].filter(Boolean).join(", ");
function yearBars(rs){
  const ys = uniq(rs.map(r => r.y).filter(Boolean)).sort((a, b) => a - b), all = []; for (let y = ys[0]; y <= ys[ys.length - 1]; y++) all.push(y);
  return columns(all.map(y => { const s = medSplit(rs.filter(r => r.y === y)); return { ...s, label: String(y).slice(2), say: `${y}년 ${s.n}번`, href: "" }; }), { h: 84 });
}
/* 셋으로 나눈 띠. 가늘게 갈라지는 틈을 둔다 */
function splitBar(s){
  const t = s.n || 1, parts = [["th", "극장", s.th], ["ott", "집", s.ott], ["etc", "그 밖", s.etc]].filter(x => x[2]);
  return h`<div class="split">${parts.map(([m, , n]) => raw(`<i style="flex:${n};background:${VC[m]}"></i>`))}</div><div class="split-k">${parts.map(([m, t2, n]) => h`<span>${medDot(m)}${t2} <b>${num(n)}</b> <small>${Math.round(n / t * 100)}%</small></span>`)}</div>`;
}
/* 요일 x 때. 진할수록 많이 */
const SLOTS = [["아침", 0, 12], ["낮", 12, 17], ["저녁", 17, 21], ["밤", 21, 30]];
function whenGrid(rs){
  const l = rs.filter(r => r.time && r.date), g = {}; let max = 1, top = null;
  l.forEach(r => { const hh = +r.time.slice(0, 2), x = hh < 4 ? hh + 24 : hh, s = SLOTS.findIndex(q => x >= q[1] && x < q[2]), d = (toDate(r.date).getDay() + 6) % 7, k = d + "-" + s; g[k] = (g[k] || 0) + 1; if (g[k] > max || !top){ max = Math.max(max, g[k]); top = [d, s]; } });
  const W = ["월", "화", "수", "목", "금", "토", "일"];
  return { n: l.length, top: top ? `${W[top[0]]}요일 ${SLOTS[top[1]][0]}` : "", html: h`<div class="wg"><span></span>${W.map(x => h`<small>${x}</small>`)}${SLOTS.map((s, i) => h`<small>${s[0]}</small>${W.map((_, d) => { const n = g[d + "-" + i] || 0; return raw(`<i style="background:rgba(244,188,79,${n ? .14 + n / max * .78 : .05});color:${n / max > .55 ? "#1C1408" : n / max > .2 ? "#F6F0E6" : "#C2B6A7"}">${n || ""}</i>`); })}`)}</div>` };
}

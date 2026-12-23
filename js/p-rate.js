FILEV.rate = "3.01";
/* =====================================================================
   p-rate.js - 별점 몰아서 매기기
   한 편씩 크게 보여 주고, 별을 누르면 바로 다음 작품으로 넘어간다.
   매긴 값은 모아서 보낸다. 한 편마다 서버를 기다리면 손이 멈추기 때문이다
   ===================================================================== */
const RATE_FROM = { recent: "최근에 본 것부터", th: "극장에서 본 것", nflx: "넷플릭스에 평가한 것", re: "여러 번 본 것", old: "오래된 것부터" };
const _rateQ = new Map();                  // 아직 보내지 않은 별점: 번호 -> 값
let _rateT = 0;
function queueRate(no, v){
  _rateQ.set(String(no), v == null ? "" : String(v));
  clearTimeout(_rateT); _rateT = setTimeout(flushRates, 1500);
}
async function flushRates(){
  clearTimeout(_rateT);
  if (!_rateQ.size) return;
  const l = [..._rateQ]; _rateQ.clear();
  try { await post({ action: "update", updates: l.map(([no, rate]) => ({ nos: [no], fields: { rate } })) }); savePack(); }
  catch (e){ l.forEach(([no, r]) => { if (!_rateQ.has(no)) _rateQ.set(no, r); }); toast(`별점 ${l.length}건을 아직 저장하지 못했습니다. ${e.message}`, { act: "다시 보내기", fn: flushRates, bad: true, ms: 12000 }); }
}
window.addEventListener("beforeunload", e => { if (_rateQ.size){ flushRates(); e.preventDefault(); e.returnValue = ""; } });
document.addEventListener("visibilitychange", () => { if (document.hidden) flushRates(); });

function rateList(from, skip){
  let l = seenWorks().filter(w => w.rate == null && !w.junk && !skip.includes(w.key));
  if (from === "th") l = l.filter(w => w.meds.includes("th"));
  if (from === "nflx") l = l.filter(w => w.nflx);
  if (from === "re") l = l.filter(w => w.seen > 1);
  return l.sort(from === "old" ? byAsc(w => w.last || "0") : byDesc(w => w.last || "0"));
}

route("rate", { title: "별점 매기기", render(el, p){
  const st = p.st, from = st.from || "recent"; st.done = st.done || []; st.skip = st.skip || [];
  const list = rateList(from, st.skip.map(x => x.key)), all = seenWorks().filter(w => !w.junk), left = all.filter(w => w.rate == null).length, w = st.now ? S.works.get(st.now) : list[0];
  put(el, h`${head({ title: "별점 매기기", back: true, plain: true })}<div class="wrap rate">
    <div class="rate-h">${choose(Object.entries(RATE_FROM), from, "data-from", "어떤 작품부터")}<span>${num(left)}편 남음</span></div>
    ${track((all.length - left) / (all.length || 1) * 100, VC.th, 4)}
    ${!w ? empty("남은 작품이 없습니다", from === "recent" ? "모든 작품에 별점을 매겼습니다" : "다른 순서로 바꿔 보세요") : h`<div class="rate-c">
      <a href="${workLink(w)}">${po(w, "w500")}</a>
      <h2>${w.title}${seasonTag(w)}</h2>
      <p class="facts">${[w.year, w.dirs.slice(0, 2).map(d => d.name).join(", ")].filter(Boolean).map(x => h`<span>${x}</span>`)}</p>
      <p class="note">${[w.last ? dot(w.last) + "에 봄" : "", whereLine(w.views[0]).a, w.nflx ? `넷플릭스 '${w.nflx}'` : ""].filter(Boolean).join(", ")}</p>
      <div class="bigstar" data-star></div>
      <div class="btns mid"><button class="btn" data-a="prev" ${st.done.length ? "" : "disabled"}>이전 작품</button><button class="btn" data-a="skip">건너뛰기</button></div></div>`}
    </div>`);
  $("[data-from]", el).onchange = e => { st.from = e.target.value; st.now = ""; paint(p); };
  const sb = $("[data-star]", el);
  if (sb) starInput(sb, w.rate, async v => {
    if (!await need("별점을 남기려면 비밀번호가 필요합니다")) return false;
    const r = w.rateRow || w.views[0];
    patchRows([r.no], { rate: v == null ? "" : String(v) }); queueRate(r.no, v);
    if (v == null){ paint(p); return true; }
    if (!st.done.includes(w.key)) st.done.push(w.key);
    sb.closest(".rate-c").classList.add("gone");
    setTimeout(() => { st.now = ""; if (cur() === p) paint(p); }, 260);
    return true;
  }, { cls: "xl", none: "별을 누르면 다음으로 넘어갑니다" });
  acts(el, {
    skip: () => { st.skip.push(w); st.done.push(w.key); st.now = ""; paint(p); },
    prev: () => { const k = st.done.pop(); st.skip = st.skip.filter(x => x.key !== k); st.now = k; paint(p); },
  });
}});

FILEV.main = "3.02";
/* =====================================================================
   main.js - 시작
   기기에 담아 둔 것으로 먼저 그리고, 그사이 시트를 새로 읽어 달라진 것만 고친다
   ===================================================================== */
const TABS = [["home", "#/", "home", "홈"], ["lib", "#/lib", "lib", "보관함"], ["add", "#/add", "plus", "기록"], ["cal", "#/cal", "cal", "달력"], ["stats", "#/stats", "stats", "통계"]];

(async function boot(){
  put($("#tabs"), h`${TABS.map(([k, href, i, t]) => h`<a href="${href}" data-tab="${k}" class="${k === "add" ? "add" : ""}">${ic(i)}<span>${t}</span></a>`)}`);
  /* 이미 보고 있는 탭을 누르면 맨 위로, 다른 탭이면 그 탭의 첫 화면으로 */
  $("#tabs").addEventListener("click", e => { const a = e.target.closest("a"); if (a && a.classList.contains("on") && cur() && (location.hash || "#/").split("?")[0] === a.getAttribute("href")){ e.preventDefault(); e.stopPropagation(); window.scrollTo({ top: 0, behavior: "smooth" }); } });

  /* 2.26 이 휴대폰에 남긴 것 정리. '따로 본 것이 맞음' 표시는 옮겨 온다 */
  try {
    const was = JSON.parse(localStorage.getItem("dupIgnore") || "[]");
    if (was.length) pref.set("okay", uniq([...pref.get("okay", []), ...was.map(k => "dup:" + String(k).split("-").sort((a, b) => a - b).join("-"))]));
    ["dupIgnore", "pc3", "pc2", "pc"].forEach(k => localStorage.removeItem(k)); sessionStorage.removeItem("cineAuth");
  } catch (e){}

  const seed = loadSeed(), pack = await db.get("pack");
  let shown = false;
  const show = () => { if (shown) return; shown = true; document.body.classList.remove("booting"); startRouter(); };
  if (pack && pack.log){ await seed; applyPack(pack); show(); }
  try {
    const p = refresh(); await seed;
    const diff = await p;
    if (!shown){ build(); show(); } else if (diff) repaint();
    if (S.raw) pushMeta();
    setTimeout(() => db.prune("tmdb:", 14 * 864e5), 8000);
  } catch (e){
    console.error("[cine] boot", e);
    if (!shown){ $("#boot p").textContent = "기록을 불러오지 못했습니다. " + e.message; const b = $("#boot button"); b.hidden = false; b.onclick = () => location.reload(); }
    else toast("새 내용을 받지 못해 담아 둔 기록을 보여 드립니다", { bad: true });
  }
})();

/* 오래 떠나 있다가 돌아오면 다시 읽는다. 적는 중에는 건드리지 않는다 */
document.addEventListener("visibilitychange", async () => {
  if (document.hidden || !S.at || Date.now() - S.at < 10 * 6e4 || R.sheets.length || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName)) return;
  try { if (await refresh() && !R.sheets.length) repaint(); } catch (e){}
});
/* 날짜가 바뀌거나 상영이 끝나면 '볼 영화'가 '본 영화'로 넘어간다 */
setInterval(() => { if (document.hidden || !S.raw || R.sheets.length) return; const n = S.plans.length; if (!n) return; if (S.plans.some(r => !isPlan(r, r.w.runtime))){ build(); repaint(); } else if ((cur() || {}).name === "home" && !/INPUT/.test((document.activeElement || {}).tagName)) $$(".tk em", cur().el).forEach((e, i) => { if (S.plans[i]) e.textContent = countdown(S.plans[i]); }); }, 6e4);

FILEV.settings = "3.02";
/* =====================================================================
   p-settings.js - 설정
   잠금, 비공개 칸, 데이터, 버전. 문제가 생겼을 때 먼저 보는 곳
   ===================================================================== */
const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return !t ? "아직 읽지 않음" : m < 1 ? "방금" : m < 60 ? m + "분 전에" : m < 1440 ? Math.round(m / 60) + "시간 전에" : Math.round(m / 1440) + "일 전에"; };
/* 파일이 섞여 올라갔는지. 모든 파일이 같은 버전이어야 한다 */
function fileCheck(){
  const want = $$("script[src*='js/']").map(s => s.getAttribute("src").match(/js\/([\w-]+)\.js/)[1]).filter(n => n !== "config"), name = n => n.replace(/^p-/, ""), miss = want.filter(n => FILEV[name(n)] !== VERSION);
  return { n: want.length - miss.length, all: want.length, miss, css: getComputedStyle(document.documentElement).getPropertyValue("--ver").trim().replace(/"/g, "") };
}
route("settings", { title: "설정", render(el, p){
  const f = fileCheck(), n = cleanCount(), left = auth ? Math.max(0, auth.exp - Date.now()) : 0, mix = f.miss.length || f.css !== VERSION;
  put(el, h`${head({ title: "설정", back: true, plain: true })}<div class="wrap set">
    ${sec("편집 잠금", h`<div class="line"><span>${ic(unlocked() ? "open" : "lock")}</span><p><b>${unlocked() ? "풀려 있습니다" : "잠겨 있습니다"}</b><small>${unlocked() ? (auth.keep ? `이 기기에서 ${Math.ceil(left / 864e5)}일 더 풀려 있습니다` : `${Math.ceil(left / 6e4)}분 동안 쓰지 않으면 다시 잠깁니다`) : "보는 것은 누구나, 적고 고치는 것은 비밀번호를 아는 사람만 할 수 있습니다"}</small></p>
        <button class="btn sm" data-a="${unlocked() ? "lock" : "unlock"}">${unlocked() ? "잠그기" : "풀기"}</button></div>
      <div class="line"><span>${ic(S.priv ? "eye" : "hide")}</span><p><b>비공개 칸 ${S.priv ? "보는 중" : "가려 둠"}</b><small>${verOk(S.server || "0") ? "메모, 좌석, 출처는" : "메모는"} 평소에 서버가 비워서 보냅니다. 앱을 3분 넘게 떠나 있으면 다시 가립니다</small></p><button class="btn sm" data-a="priv">${S.priv ? "가리기" : "보기"}</button></div>`)}
    ${sec("기록 돌보기", h`<a class="line" href="#/clean"><span>${ic("broom")}</span><p><b>정리함</b><small>${n ? `살펴볼 기록이 ${n}건 있습니다` : "살펴볼 기록이 없습니다"}</small></p>${ic("next")}</a>
      ${verOk(S.server || "0") ? h`<a class="line" href="#/history"><span>${ic("redo")}</span><p><b>최근에 바꾼 것</b><small>적고, 고치고, 지운 것을 보고 되돌립니다</small></p>${ic("next")}</a>` : ""}
      <a class="line" href="#/rate"><span>${ic("star")}</span><p><b>별점 몰아서 매기기</b><small>별점 없는 작품 ${num(seenWorks().filter(w => w.rate == null && !w.junk).length)}편</small></p>${ic("next")}</a>
      <a class="line" href="#/story"><span>${ic("image")}</span><p><b>스토리 이미지 만들기</b><small>고른 작품이나 한 달을 이미지 한 장으로</small></p>${ic("next")}</a>`)}
    ${sec("데이터", h`<div class="line"><span>${ic("redo")}</span><p><b>${num(S.rows.length)}건</b><small>${ago(S.at)} 시트에서 읽었습니다</small></p><button class="btn sm" data-a="reload">새로 읽기</button></div>
      <div class="line"><span>${ic("save")}</span><p><b>내 기록 내려받기</b><small>엑셀에서 열리는 CSV 파일로 받습니다${S.priv ? ". 비공개 칸도 들어갑니다" : ". 비공개 칸은 빠집니다"}</small></p><button class="btn sm" data-a="csv">받기</button></div>
      <a class="line" href="https://docs.google.com/spreadsheets/d/${CONFIG.SHEET_ID}/edit" target="_blank" rel="noopener"><span>${ic("sheet")}</span><p><b>구글 시트 열기</b><small>내 계정으로만 열립니다</small></p>${ic("ext")}</a>
      <div class="line"><span>${ic("trash")}</span><p><b>이 기기에 담아 둔 것 비우기</b><small>화면이 이상할 때 써 보세요. 시트의 기록은 그대로 있습니다</small></p><button class="btn sm" data-a="wipe">비우기</button></div>`)}
    ${sec("버전", h`<div class="ver"><p><b>v${VERSION}</b> (${f.n}/${f.all})</p><p>${mix ? h`<span class="warn">파일이 섞여 있습니다: ${[...f.miss, f.css !== VERSION ? "style.css" : ""].filter(Boolean).join(", ")}. 강력 새로고침을 해 보고, 그대로면 파일을 다시 올려 주세요</span>` : "모든 파일이 같은 버전입니다"}</p>
      <p>서버 ${S.server ? "v" + S.server : "확인하지 못함"}${S.server && !verOk(S.server) ? h`<span class="warn"> 새 Code.gs(v${SERVER_WANT})를 배포하면 되돌리기, 오래 풀어 두기, 빠른 읽기를 쓸 수 있습니다</span>` : ""}</p></div>`)}
    <p class="src">이 앱은 TMDB의 API를 쓰지만 TMDB가 보증하거나 인증한 것은 아닙니다. 볼 수 있는 곳 정보는 JustWatch가 제공합니다.</p></div>`);
  acts(el, {
    unlock: async () => { if (await need("적고 고치려면 비밀번호가 필요합니다")) changed(); }, lock: async () => { await lock(); paint(p); toast("잠갔습니다"); },
    priv: async () => { try { if (S.priv) hidePrivate(); else if (!await showPrivate()) return; paint(p); } catch (e){ toast(e.message, { bad: true }); } },
    reload: async b => { b.disabled = true; b.textContent = "읽는 중"; try { const d = await refresh(); toast(d ? "새 내용을 불러왔습니다" : "이미 최신입니다"); } catch (e){ toast("읽지 못했습니다. " + e.message, { bad: true }); } paint(p); },
    csv: () => { const H = S.raw.header, hide = S.priv ? [] : PRIVATE_FIELDS.map(x => colOf(H, x)), keep = H.map((_, i) => i).filter(i => !hide.includes(i)), q = v => /[",\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v;
      saveBlob(new Blob(["\uFEFF" + [H, ...S.raw.rows].map(r => keep.map(i => q(String(r[i] ?? ""))).join(",")).join("\r\n")], { type: "text/csv" }), `시청기록 ${today()}.csv`); },
    wipe: async () => { if (!await confirmSheet({ title: "이 기기에 담아 둔 것을 비울까요", ok: "비우고 새로 읽기", body: h`<p>시트에서 처음부터 다시 읽습니다. 기록은 지워지지 않습니다.</p>` })) return; await db.clear(); location.reload(); },
  });
}});
/* ---------- 최근에 바꾼 것 ---------- */
route("history", { title: "최근에 바꾼 것", render(el, p){
  const l = p.st.l;
  put(el, h`${head({ title: "최근에 바꾼 것", back: true, plain: true })}<div class="wrap">${!l ? h`<div class="loading sm"><i></i></div>` : !l.length ? empty("아직 바꾼 것이 없습니다", "이 앱에서 적거나 고치면 여기에 남습니다")
    : l.map(x => h`<div class="his ${x.undone ? "off" : ""}"><div><b>${x.what}${x.count > 1 ? ` ${x.count}${x.what === "넣기" || x.what === "지우기" ? "건" : "칸"}` : ""}</b><small>${x.at.slice(0, 16)}${x.undone ? ", 되돌림" : ""}</small></div>
      <ul>${x.items.slice(0, 5).map(i => h`<li><b>${i.title || "번호 " + i.no}</b> ${i.col === "(줄 전체)" ? (x.what === "넣기" ? "새로 적음" : "줄을 지움") : PRIV_COL.test(i.col) ? `${i.col.replace(/^.*\//, "")} 바꿈` : h`${i.col}: ${i.old || "빈칸"}에서 <em>${i.val || "빈칸"}</em>(으)로`}</li>`)}${x.count > 5 ? h`<li>그 밖에 ${x.count - 5}칸</li>` : ""}</ul>
      ${x.undone ? "" : h`<button class="btn sm" data-a="undo" data-id="${x.id}">되돌리기</button>`}</div>`)}</div>`);
  acts(el, { undo: async b => {
    if (!await confirmSheet({ title: "이 변경을 되돌릴까요", ok: "되돌리기", body: h`<p class="note">같은 칸을 그 뒤에 또 고쳤다면 그것까지 이전 값으로 돌아갑니다.</p>` })) return;
    b.disabled = true;
    try { await post({ action: "undo", id: b.dataset.id }); await refresh(); toast("되돌렸습니다"); p.st.l = null; paint(p); } catch (e){ b.disabled = false; toast(e.message, { bad: true }); }
  } });
  if (!l) need("바꾼 내역을 보려면 비밀번호가 필요합니다").then(async ok => { if (!ok){ goBack(); return; } try { p.st.l = (await post({ action: "history", n: 40 })).list; } catch (e){ p.st.l = []; toast(e.message, { bad: true }); } if (p.el.isConnected) paint(p); });
}, update: () => true });
const PRIV_COL = /메모$|^비고|^출처$|^좌석$/;

function saveBlob(b, name){ const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }

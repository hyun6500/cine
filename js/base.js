/* =====================================================================
   base.js - 맨 먼저 읽는 파일
   버전, 상수, 작은 도구, 표기 통일(장르, 나라, 극장), 초성 찾기
   화면과 상관없는 순수 함수만 둔다. 검증 스크립트가 Node 에서도 불러 쓴다
   ===================================================================== */
const VERSION = "3.02";
const SERVER_WANT = "3.0";            // 이 판이 바라는 Code.gs 버전. 서버를 고쳤을 때만 올린다
const FILEV = { base: VERSION };      // 파일마다 자기 판을 적는다. 설정 화면에서 섞인 파일을 찾아낸다

const CONFIG = Object.assign({
  SHEET_ID: "", SHEET_NAME: "시청기록", TMDB_KEY: "", APPS_SCRIPT_URL: "", PRIVATE_MODE: false,
}, (typeof window !== "undefined" && window.CINE_CONFIG) || {});

const META_SHEET = "작품정보", WISH_SHEET = "찜목록";
const IMG = "https://image.tmdb.org/t/p/";
const GOOD_RATE = 3.5;                // 이 별점부터 '좋았던 영화'. 달력과 스토리의 금색 테두리가 이 값을 쓴다

/* 통계에 넣는 분류와, 기록만 하는 분류 */
const SCOPE = ["영화", "시리즈", "드라마", "다큐멘터리", "예능"];
const STAGE = ["공연", "전시"];
const NFLX = ["최고예요", "좋아요", "별로예요"];

/* ---------- 작은 도구 ---------- */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));

/* h`<b>${값}</b>` 는 값을 저절로 이스케이프한다. 이미 만든 조각(Raw)과 배열은 그대로 잇는다 */
class Raw { constructor(s){ this.s = s; } toString(){ return this.s; } }
const raw = s => new Raw(String(s));
function hval(x){
  if (x == null || x === false || x === true) return "";
  if (x instanceof Raw) return x.s;
  if (Array.isArray(x)) return x.map(hval).join("");
  return esc(x);
}
function h(st, ...v){
  let o = st[0];
  for (let i = 0; i < v.length; i++) o += hval(v[i]) + st[i + 1];
  return new Raw(o);
}

const pad = n => String(n).padStart(2, "0");
const num = n => Number(n || 0).toLocaleString("ko-KR");
const uniq = a => [...new Set(a)];
const split = s => String(s || "").split(",").map(x => x.trim()).filter(Boolean);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const byDesc = f => (a, b) => { const x = f(a), y = f(b); return x < y ? 1 : x > y ? -1 : 0; };
const byAsc  = f => (a, b) => { const x = f(a), y = f(b); return x < y ? -1 : x > y ? 1 : 0; };
function tally(list, keys){
  const m = new Map();
  list.forEach(x => [].concat(keys(x)).filter(Boolean).forEach(k => m.set(k, (m.get(k) || 0) + 1)));
  return [...m].sort((a, b) => b[1] - a[1]);
}

/* ---------- 날짜 ----------
   toISOString 은 세계표준시라 아침 9시 전에는 어제 날짜가 나온다. 늘 이 기기의 날짜를 쓴다 */
const WD = ["일", "월", "화", "수", "목", "금", "토"];
const ymdOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymdOf(new Date());
const toDate = (s, t) => { const [y, m, d] = String(s).split("-").map(Number); const [hh, mm] = (t || "0:0").split(":").map(Number); return new Date(y, m - 1, d, hh || 0, mm || 0); };
const dayDiff = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
const wdOf = s => WD[toDate(s).getDay()];
const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return ymdOf(d); };
const ymAdd = (ym, n) => { const [y, m] = ym.split("-").map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const ymName = ym => `${ym.slice(0, 4)}년 ${+ym.slice(5, 7)}월`;
const dot = s => s ? s.replace(/-/g, ".") : "";
const longDate = s => s ? `${+s.slice(0, 4)}년 ${+s.slice(5, 7)}월 ${+s.slice(8, 10)}일 ${wdOf(s)}요일` : "";
const shortDate = s => s ? `${+s.slice(5, 7)}월 ${+s.slice(8, 10)}일` : "";
/* 9:40, 오후 6:12 같은 표기를 HH:MM 으로 */
function hhmm(v){
  const m = String(v || "").match(/(\d{1,2}):(\d{2})/);
  if (!m) return "";
  let x = +m[1];
  if (/오후|pm/i.test(v) && x < 12) x += 12;
  if (/오전|am/i.test(v) && x === 12) x = 0;
  return `${pad(x)}:${m[2]}`;
}
function minutes(n){
  n = Math.round(n || 0);
  if (!n) return "";
  const a = Math.floor(n / 60), b = n % 60;
  return [a ? a + "시간" : "", b ? b + "분" : ""].filter(Boolean).join(" ");
}

/* ---------- 별점 ---------- */
function parseRate(v){
  const m = String(v ?? "").match(/\d+(\.\d+)?/);
  if (!m) return null;
  return Math.round(clamp(parseFloat(m[0]), 0, 5) * 2) / 2 || null;
}
const rateText = v => v == null ? "" : Number(v).toFixed(1);

/* ---------- 제목 ----------
   ! 와 ? 는 작품을 가르는 정보라 남긴다. '마더!'와 '마더'는 다른 영화다 */
const normT = t => String(t || "").replace(/\(.*?\)/g, "").replace(/[\s,.\-:·'"“”<>《》〈〉「」~]/g, "").toLowerCase();
const rawT = t => String(t || "").trim().replace(/\s+/g, " ").toLowerCase();
/* 작품을 가리키지 못하는 제목만 적는다. 짧다고, 숫자라고 거르면 안 된다(놉, 듄, 1917) */
const JUNK_RE = /^(\(?제목\s*미상\)?|영화|예매|아이맥스|imax|엄빠영화|독서모임|입장권|보드게임|넷플릭스|ott|극장|기타)$/i;
const isJunk = t => { t = String(t || "").trim().replace(/\.0$/, ""); return !t || JUNK_RE.test(t); };

/* ---------- 초성 찾기 ---------- */
const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const cho = s => [...String(s || "")].map(c => { const n = c.charCodeAt(0) - 0xAC00; return n >= 0 && n < 11172 ? CHO[Math.floor(n / 588)] : c; }).join("");
const isCho = q => /^[ㄱ-ㅎ]+$/.test(q.replace(/\s/g, ""));

/* ---------- 장르 표기 ----------
   TMDB 와 KOBIS 가 같은 것을 다르게 부른다. 집계규칙 시트에 적힌 이름으로 맞춘다 */
const GENRE = {
  "모험":"어드벤처", "Action & Adventure":"액션", "Sci-Fi & Fantasy":"SF", "War & Politics":"전쟁",
  "Reality":"예능", "Talk":"예능", "Kids":"가족", "Soap":"드라마", "News":"다큐멘터리",
  "공포(호러)":"공포", "멜로/로맨스":"로맨스", "멜로":"로맨스", "사극":"역사", "서부극(웨스턴)":"서부",
  "TV 영화":"", "기타":"", "성인물(에로)":"",
};
const genreOf = g => { g = String(g || "").trim(); return g in GENRE ? GENRE[g] : g; };
const genresOf = s => uniq(split(String(s || "").replace(/멜로\/로맨스/g, "로맨스")).map(genreOf).filter(Boolean));

/* ---------- 나라 표기 ---------- */
const NATION = {
  KR:"한국", US:"미국", GB:"영국", JP:"일본", FR:"프랑스", DE:"독일", CA:"캐나다", CN:"중국", HK:"홍콩", BE:"벨기에",
  AU:"호주", ES:"스페인", IE:"아일랜드", IT:"이탈리아", TW:"대만", ZA:"남아프리카공화국", SG:"싱가포르", SE:"스웨덴",
  MX:"멕시코", IN:"인도", PL:"폴란드", NO:"노르웨이", DK:"덴마크", GR:"그리스", AE:"아랍에미리트", FI:"핀란드",
  CL:"칠레", AR:"아르헨티나", LB:"레바논", HU:"헝가리", HR:"크로아티아", IR:"이란", LU:"룩셈부르크", PT:"포르투갈",
  BR:"브라질", IS:"아이슬란드", BG:"불가리아", PK:"파키스탄", PH:"필리핀", ID:"인도네시아", FO:"페로 제도", BW:"보츠와나",
  KZ:"카자흐스탄", CH:"스위스", TR:"튀르키예", SA:"사우디아라비아", NZ:"뉴질랜드", NL:"네덜란드", AT:"오스트리아",
  RU:"러시아", SU:"소련", CZ:"체코", TH:"태국", VN:"베트남", MY:"말레이시아", IL:"이스라엘", QA:"카타르", RO:"루마니아",
  UA:"우크라이나", EE:"에스토니아", LV:"라트비아", LT:"리투아니아", GE:"조지아", CO:"콜롬비아", PE:"페루", CU:"쿠바",
  EG:"이집트", MA:"모로코", TN:"튀니지", NG:"나이지리아", SN:"세네갈", KE:"케냐", MN:"몽골", KH:"캄보디아", NP:"네팔",
  BT:"부탄", RS:"세르비아", SK:"슬로바키아", SI:"슬로베니아", MT:"몰타", CY:"키프로스", PS:"팔레스타인", JO:"요르단",
};
const NATION_EN = {
  "South Korea":"한국", "United States of America":"미국", "United States":"미국", "United Kingdom":"영국", "Japan":"일본",
  "France":"프랑스", "Germany":"독일", "Canada":"캐나다", "China":"중국", "Hong Kong":"홍콩", "Belgium":"벨기에",
  "Australia":"호주", "Spain":"스페인", "Ireland":"아일랜드", "Italy":"이탈리아", "Taiwan":"대만", "Bulgaria":"불가리아",
  "Switzerland":"스위스", "Iceland":"아이슬란드", "Sweden":"스웨덴", "Mexico":"멕시코", "India":"인도", "Norway":"노르웨이",
  "Denmark":"덴마크", "Finland":"핀란드", "Netherlands":"네덜란드", "New Zealand":"뉴질랜드", "Poland":"폴란드",
};
const nationsOf = s => uniq(split(s).map(x => NATION_EN[x] || x));

/* ---------- 본 곳 ----------
   시트의 '플랫폼/상영관'과 '위치/지점'을 브랜드, 지점, 관으로 가른다.
   지점 이름이 있어야 '나의 극장' 순위와 지점 고르기가 제대로 나온다 */
const THEATERS = ["CGV", "메가박스", "롯데시네마", "씨네Q", "아트하우스모모", "씨네큐브", "에무시네마", "인디스페이스",
  "마포아트센터", "KU시네마테크", "더숲 아트시네마", "라이카시네마", "필름포럼", "서울아트시네마", "시네마테크KOFA", "아리랑시네센터", "영화의전당"];
const OTTS = ["넷플릭스", "디즈니+", "티빙", "웨이브", "왓챠", "쿠팡플레이", "유튜브", "애플TV+", "아마존프라임", "OTT(미상)", "OTT"];
const SINGLE = new Set(["아트하우스모모", "씨네큐브", "에무시네마", "인디스페이스", "마포아트센터", "KU시네마테크", "더숲 아트시네마",
  "라이카시네마", "필름포럼", "서울아트시네마", "시네마테크KOFA", "아리랑시네센터", "영화의전당"]);   // 지점이 하나뿐인 극장
const BRANCH_ALIAS = { "메가박스 상암":"상암월드컵경기장", "메가박스 홍대(아니메)":"홍대", "CGV 용산":"용산아이파크몰", "CGV 신촌":"신촌아트레온", "CGV 창원 더시티":"창원더시티" };
const HALL_RE = /(IMAX|아이맥스|아이멕스|SCREENX|스크린엑스|4DX|컴포트|르\s*리클라이너|돌비|DOLBY|소파석|스크린\s*[A-Z0-9]|김기영관|박찬욱관|임권택관|안성기관|지하\s*\d+층|\d+층|\d+관|\S+관\b|\S+관[\[(（])/i;

function brandOf(plat, place){
  const p = String(plat || "").trim(), q = String(place || "").trim();
  return THEATERS.find(t => p.startsWith(t)) || (!p ? THEATERS.find(t => q.startsWith(t)) : "") || "";
}
function venueOf(plat, place){
  const brand = brandOf(plat, place);
  if (!brand) return { brand: "", branch: "", hall: "", closed: false };
  let s = String(place || "").trim();
  THEATERS.forEach(t => { if (s.startsWith(t)) s = s.slice(t.length).trim(); });
  const closed = /\(종료\)|^구\)/.test(s);
  s = s.replace(/^구\)/, "").replace(/\((종료|사용불가)\)/g, "").trim();
  if (/본영화/.test(s)) s = "";                        // 결제 내역에서 온 표기라 지점을 알 수 없다
  const m = s.match(HALL_RE);
  let branch = (m ? s.slice(0, m.index) : s).trim(), hall = m ? s.slice(m.index).trim() : "";
  const al = BRANCH_ALIAS[`${brand} ${branch}`];
  if (al !== undefined) branch = al;
  if (SINGLE.has(brand)) branch = "";
  hall = hall.replace(/\s+/g, " ").replace(/\[Laser\]|\(Laser\)|\(리클라이너,\s*Laser\)|\(리클라이너\)|LASER/gi, "").replace(/\s+/g, " ").trim();
  return { brand, branch, hall, closed };
}
const venueName = v => [v.brand, v.branch].filter(Boolean).join(" ");
/* '나의 극장'에 넣을 이름. 지점을 모르는 기록은 어느 극장인지 알 수 없으므로 뺀다 */
const theaterOf = v => v.brand && (v.branch || SINGLE.has(v.brand)) ? venueName(v) : "";
function mediumOf(plat, place){
  if (brandOf(plat, place)) return "th";
  const p = String(plat || "").trim();
  if (OTTS.some(t => p.startsWith(t)) || /^(EBS|SBS|KBS|MBC|tvN|JTBC|ENA)/.test(p)) return "ott";
  return "etc";
}
const MED_NAME = { th:"극장", ott:"집", etc:"그 밖" };

/* 캘린더 일정명과 스토리 배지에 쓰는 약어. 일정명은 서버가 같은 날 같은 제목을 거르는 열쇠라 형식을 바꾸지 않는다 */
const ABBR = {
  "CGV":"C", "메가박스":"M", "롯데시네마":"L", "씨네Q":"Q", "넷플릭스":"N", "디즈니+":"D", "티빙":"T", "웨이브":"W", "왓챠":"WA",
  "쿠팡플레이":"CP", "유튜브":"YT", "애플TV+":"A", "아마존프라임":"P", "아트하우스모모":"모모", "씨네큐브":"큐브",
  "에무시네마":"에무", "인디스페이스":"인디", "마포아트센터":"마포", "OTT(미상)":"OTT",
};
const PLAT_COLOR = {
  "CGV":"#E60013", "메가박스":"#5A3A9E", "롯데시네마":"#E2231A", "넷플릭스":"#E50914", "디즈니+":"#1B4AE0", "티빙":"#FF153C",
  "웨이브":"#3B5BFF", "왓챠":"#FF0558", "쿠팡플레이":"#7B2FBE", "유튜브":"#E02020",
};
function abbrOf(plat, place){
  const p = String(plat || "").trim() || brandOf(plat, place);
  const k = Object.keys(ABBR).find(x => p.startsWith(x));
  return k ? ABBR[k] : p.slice(0, 2);
}
const colorOf = (plat, med) => PLAT_COLOR[Object.keys(PLAT_COLOR).find(k => String(plat || "").startsWith(k))] || (med === "ott" ? "#4F86BF" : med === "th" ? "#B98A2E" : "#6E655C");
const BRANCH_TAIL = ["아이파크몰", "월드컵경기장", "아트레온", "더시티", "타임스퀘어", "타임스페이스", "스타시티", "센텀시티", "월드타워", "백화점", "스퀘어", "입구", "점"];
function branchShort(plat, place){
  let s = venueOf(plat, place).branch.split(/\s+/)[0] || "";
  BRANCH_TAIL.forEach(t => { if (s.length > t.length + 1 && s.endsWith(t)) s = s.slice(0, -t.length); });
  return s;
}
const calTitle = r => { const w = [abbrOf(r.plat, r.place), branchShort(r.plat, r.place)].filter(Boolean).join(" "); return w ? `${r.title} · ${w}` : r.title; };

/* ---------- CSV ---------- */
function parseCSV(text){
  const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++){
    const c = text[i];
    if (q){ if (c === '"'){ if (text[i + 1] === '"'){ cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ","){ row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r"){
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cur); cur = ""; if (row.some(x => x !== "")) rows.push(row); row = [];
    } else cur += c;
  }
  if (cur !== "" || row.length){ row.push(cur); if (row.some(x => x !== "")) rows.push(row); }
  return rows;
}

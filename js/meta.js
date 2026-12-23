FILEV.meta = "3.02";
/* =====================================================================
   meta.js - 작품 정보
   TMDB 응답을 '작품정보' 시트 한 줄(꾸러미)로 바꾼다.
   화면은 되도록 시트의 꾸러미만 보고, 새 작품일 때만 TMDB 에 묻는다
   ===================================================================== */

/* '작품정보' 시트의 칸. 순서를 바꾸지 말고 새 칸은 맨 뒤에 붙인다 */
const META_COLS = [
  ["key", "key"], ["type", "타입"], ["id", "TMDB_ID"], ["season", "시즌"], ["title", "제목"], ["otitle", "원제"],
  ["year", "연도"], ["released", "개봉일"], ["runtime", "러닝타임"], ["eps", "회차"], ["genres", "장르"], ["nations", "국가"],
  ["dirs", "감독"], ["dirIds", "감독ID"], ["cast", "출연"], ["castIds", "출연ID"], ["poster", "포스터"], ["backdrop", "배경"],
  ["grade", "등급"], ["vote", "TMDB평점"], ["votes", "투표수"], ["coll", "시리즈"], ["collId", "시리즈ID"], ["lang", "언어"], ["at", "갱신일"],
];
/* 시즌은 시리즈에만 붙인다. 넷플릭스에서 온 영화에 시즌 1 이 적힌 줄이 있다(파트 1 을 시즌으로 읽은 것) */
const metaKey = (type, id, season) => `${type || "movie"}:${id}${type === "tv" && season && String(season) !== "0" ? ":" + season : ""}`;

/* ---------- TMDB 에 묻기 ----------
   같은 물음은 기기에 잠시 담아 둔다. 키가 없으면 Apps Script 가 대신 묻는다 */
const _tmdbMem = new Map();
const tmdbReady = () => !!(CONFIG.TMDB_KEY || CONFIG.APPS_SCRIPT_URL);
async function tmdb(path, params = {}, hours = 24){
  const q = new URLSearchParams({ language: "ko-KR", ...params });
  const key = "tmdb:" + path + "?" + q;
  if (_tmdbMem.has(key)) return _tmdbMem.get(key);
  const run = (async () => {
    if (hours){ const c = await db.get(key); if (c && Date.now() - c.at < hours * 36e5) return c.v; }
    let url;
    if (CONFIG.TMDB_KEY){ q.set("api_key", CONFIG.TMDB_KEY); url = `https://api.themoviedb.org/3${path}?${q}`; }
    else if (CONFIG.APPS_SCRIPT_URL){ q.set("action", "tmdb"); q.set("path", path); url = `${CONFIG.APPS_SCRIPT_URL}?${q}`; }
    else throw new Error("TMDB 를 쓸 수 없습니다");
    const r = await fetch(url);
    if (r.status === 404) return null;
    if (!r.ok) throw new Error("TMDB 응답 " + r.status);
    const v = await r.json();
    if (hours) db.set(key, { at: Date.now(), v });
    return v;
  })();
  _tmdbMem.set(key, run);
  run.catch(() => _tmdbMem.delete(key));
  return run;
}

/* ---------- 이름 ----------
   TMDB 는 한국 감독과 배우도 로마자로만 줄 때가 있다. 별칭에 한글이 있으면 그 이름을 쓴다 */
const HANGUL = /[가-힣]/;
async function koName(p, alias){
  if (HANGUL.test(p.name)) return p.name;
  if (alias && alias[p.id]) return alias[p.id];
  try {
    const d = await tmdb(`/person/${p.id}`, {}, 720);
    const k = (d && d.also_known_as || []).map(x => x.trim()).find(x => HANGUL.test(x));
    return k || p.name;
  } catch (e){ return p.name; }
}

const isDirJob = j => /^(Director|Series Director|Co-Director)$/.test(j);

/* 감독: 영화는 크레딧, 시리즈는 만든 사람이 먼저고 없으면 회차 연출자 가운데 많이 맡은 셋 */
function pickDirs(d, type){
  if (type === "movie") return ((d.credits || {}).crew || []).filter(c => c.job === "Director").slice(0, 4);
  if ((d.created_by || []).length) return d.created_by.slice(0, 3);
  return ((d.aggregate_credits || {}).crew || []).filter(c => (c.jobs || []).some(j => isDirJob(j.job)))
    .sort((a, b) => (b.total_episode_count || 0) - (a.total_episode_count || 0)).slice(0, 3);
}

function krRelease(d){
  const kr = ((d.release_dates || {}).results || []).find(x => x.iso_3166_1 === "KR");
  const l = (kr ? kr.release_dates : []).slice().sort(byAsc(x => x.release_date));
  /* 극장 개봉과 온라인 공개 가운데 먼저인 날. 영화제 상영(1)은 개봉으로 치지 않는다 */
  const th = l.find(x => [2, 3, 4].includes(x.type)) || l[0];
  const cert = (l.find(x => x.certification) || {}).certification || "";
  return { date: th ? th.release_date.slice(0, 10) : "", cert };
}
function gradeText(c){
  c = String(c || "").toUpperCase();
  return c === "ALL" ? "전체" : /^(12|15|18|19)$/.test(c) ? (c === "18" ? "19" : c) + "세" : "";
}

/* TMDB 응답 하나를 꾸러미로. season 은 시즌이 정해진 시리즈일 때만 */
async function packMeta(d, type, season, alias){
  const ko = d.original_language === "ko" || (d.production_countries || []).some(c => c.iso_3166_1 === "KR");
  /* 시즌이 정해져 있으면 그 시즌에 나온 사람을 쓴다. 시즌마다 배우가 통째로 바뀌는 시리즈가 있다 */
  const sc = season && d._season && d._season.aggregate_credits && (d._season.aggregate_credits.cast || []).length ? d._season.aggregate_credits : null;
  const dirs = pickDirs(d, type), cast = ((type === "movie" ? d.credits : sc || d.aggregate_credits) || {}).cast || [];
  cast.splice(8);
  const nm = async (l, all) => Promise.all(l.map(p => all ? koName(p, alias) : Promise.resolve((alias && alias[p.id]) || p.name)));
  const dn = await nm(dirs, true), cn = await nm(cast, ko);
  const s = season ? d._season : null, s1 = s || d._season1;
  const eps = type === "tv" ? ((s && s.episodes) || []).length || (season ? 0 : d.number_of_episodes) || 0 : 0;
  let rt = d.runtime || 0;
  if (type === "tv"){
    const rs = ((s1 && s1.episodes) || []).map(e => e.runtime).filter(Boolean);
    rt = rs.length ? Math.round(rs.reduce((a, b) => a + b, 0) / rs.length) : (d.episode_run_time || [])[0] || 0;
  }
  const kr = type === "movie" ? krRelease(d) : { date: "", cert: (((d.content_ratings || {}).results || []).find(x => x.iso_3166_1 === "KR") || {}).rating || "" };
  const first = type === "movie" ? d.release_date : (s && s.air_date) || d.first_air_date;
  const codes = (d.production_countries || []).map(c => c.iso_3166_1);
  return {
    key: metaKey(type, d.id, season), type, id: String(d.id), season: season ? String(season) : "",
    title: d.title || d.name || "", otitle: d.original_title || d.original_name || "",
    year: (first || "").slice(0, 4), released: kr.date || first || "", runtime: rt || "", eps: eps || "",
    genres: uniq((d.genres || []).map(g => genreOf(g.name)).filter(Boolean)).join(", "),
    nations: uniq((codes.length ? codes : d.origin_country || []).map(c => NATION[c] || c)).slice(0, 4).join(", "),
    dirs: dn.join(", "), dirIds: dirs.map(p => p.id).join(","),
    cast: cn.join(", "), castIds: cast.map(p => p.id).join(","),
    poster: (s && s.poster_path) || d.poster_path || "", backdrop: d.backdrop_path || "",
    grade: gradeText(kr.cert), vote: d.vote_count > 9 ? Math.round(d.vote_average * 10) / 10 : "", votes: d.vote_count || "",
    coll: d.belongs_to_collection ? d.belongs_to_collection.name : "", collId: d.belongs_to_collection ? d.belongs_to_collection.id : "",
    lang: d.original_language || "", at: today(),
  };
}

/* 작품 하나를 TMDB 에서 받아 꾸러미로 */
async function fetchMeta(type, id, season){
  let d;
  if (type === "movie") d = await tmdb(`/movie/${id}`, { append_to_response: "credits,release_dates" });
  else {
    d = await tmdb(`/tv/${id}`, { append_to_response: "aggregate_credits,content_ratings" });
    if (d) d = { ...d, _season: season ? await tmdb(`/tv/${id}/season/${season}`, { append_to_response: "aggregate_credits" }) : null, _season1: season ? null : await tmdb(`/tv/${id}/season/1`) };
  }
  return d && d.id ? packMeta(d, type, season) : null;
}

/* 검색 결과 한 줄을 가벼운 작품 모양으로 (상세를 묻기 전) */
const fromSearch = (x, type) => {
  const t = type || x.media_type;
  return { key: metaKey(t, x.id), type: t, id: String(x.id), season: "", title: x.title || x.name || "", otitle: x.original_title || x.original_name || "",
    year: (x.release_date || x.first_air_date || "").slice(0, 4), released: x.release_date || x.first_air_date || "",
    poster: x.poster_path || "", backdrop: x.backdrop_path || "", vote: x.vote_count > 9 ? Math.round(x.vote_average * 10) / 10 : "", votes: x.vote_count || 0,
    genres: "", nations: "", dirs: "", cast: "", overview: x.overview || "", pop: x.popularity || 0 };
};
async function searchTmdb(q, type){
  const d = await tmdb(type ? `/search/${type}` : "/search/multi", { query: q }, 6);
  return ((d && d.results) || []).filter(x => type || x.media_type === "movie" || x.media_type === "tv").map(x => fromSearch(x, type));
}

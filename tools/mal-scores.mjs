// Holt MyAnimeList-Wertungen über Jikan (läuft in GitHub Actions, nicht im Browser,
// weil api.jikan.moe in manchen Netzen gesperrt ist). Ergebnis: mal.json = { v, zeit, s: { malId: [wertung, zeitstempel] } }
import fs from "fs";
const pack = JSON.parse(fs.readFileSync("webpaket.json", "utf8"));
let out = { v: 1, zeit: 0, s: {} };
try { out = JSON.parse(fs.readFileSync("mal.json", "utf8")); } catch (e) {}
const sleep0 = ms => new Promise(r => setTimeout(r, ms));
// AniList-Zuordnung für Katalog-Animes ohne Treffer (bessere Titelsuche als früher im Browser)
out.a = out.a || {};
const normT = t => String(t || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const cmpT = t => normT(t).replace(/ /g, "").replace(/uu/g, "u").replace(/ou/g, "o").replace(/oo/g, "o");
const qClean = t => String(t || "").replace(/[’‘´`]/g, "'").replace(/\s*\((?:\d{4}|TV)\)\s*$/i, "").replace(/\s*~.*~\s*$/, "").trim();
function alSim(q, y) {
  q = qClean(q); const w = normT(q).split(" ").filter(Boolean); if (!w.length) return 0;
  const raw = [y.title && y.title.romaji, y.title && y.title.english].concat(y.synonyms || []).filter(Boolean), cq = cmpT(q);
  if (raw.some(t => { const c = cmpT(t); return c === cq || (cq.length >= 8 && (c.startsWith(cq) || (cq.startsWith(c) && c.length >= 8))); })) return 1;
  const qs = " " + w.join(" ") + " "; let best = 0;
  raw.map(t => " " + normT(t) + " ").forEach(c => { const hit = w.filter(t => c.includes(" " + t + " ")).length / w.length, cw = c.trim().split(" ").filter(Boolean);
    const rev = cw.length >= 2 || (cw[0] || "").length >= 6 ? cw.filter(t => qs.includes(" " + t + " ")).length / cw.length : 0; best = Math.max(best, hit, rev); });
  return best;
}
{
  const NOW = Date.now(), aTodo = (pack.katalog || []).filter(c => c[1] && !(pack.alb[c[0]] && pack.alb[c[0]].id) && (!out.a[c[0]] || (out.a[c[0]].id && !out.a[c[0]].fx && out.a[c[0]].v !== 4) || (!out.a[c[0]].id && (out.a[c[0]].v !== 3 || NOW - out.a[c[0]].t > 7 * 864e5))));
  console.log(aTodo.length, "AniList-Zuordnungen zu suchen"); let an = 0, miss = [];
  const F = "format title{romaji english} synonyms id idMal bannerImage coverImage{extraLarge large} averageScore seasonYear duration episodes status studios(isMain:true){nodes{name}}";
  for (let i = 0; i < aTodo.length; ) {
    const part = aTodo.slice(i, i + 3), vars = {}, al = [];
    // mehrere Suchvarianten: AniList findet lange oder leicht abweichende Titel oft nicht („Magical“ statt „Magic“, „Dragonball“, Bindestriche)
    const variants = t => { const q = qClean(t), v = [q, q.replace(/-/g, " "), q.split(/\s*(?::|\s-\s|!|\?)\s*/)[0], q.replace(/-/g, " ").split(/\s+/).slice(0, 3).join(" "), q.replace(/dragonball/i, "Dragon Ball")];
      return [...new Set(v.map(x => x.trim()).filter(x => x.length >= 3))].slice(0, 4); };
    part.forEach((c, j) => variants(c[1]).forEach((v, n) => { vars["s" + j + "_" + n] = v; al.push([j, n]); }));
    const q = "query(" + al.map(([j, n]) => "$s" + j + "_" + n + ":String").join(",") + "){" + al.map(([j, n]) => "a" + j + "_" + n + ":Page(perPage:6){media(search:$s" + j + "_" + n + ",type:ANIME,sort:SEARCH_MATCH){" + F + "}}").join(" ") + "}";
    let r = null; try { r = await fetch("https://graphql.anilist.co", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ query: q, variables: vars }), signal: AbortSignal.timeout(20000) }); } catch (e) {}
    if (!r || r.status === 429) { await sleep0(65000); continue; }
    const j = await r.json().catch(() => null); if (j && j.errors && j.errors.length) { console.log("AniList-Fehler, warte:", JSON.stringify(j.errors).slice(0, 150)); await sleep0(65000); continue; }
    if (!j || !j.data) { console.log("AniList", r.status, JSON.stringify(j && j.errors).slice(0, 200)); await sleep0(10000); i += part.length; continue; }
    part.forEach((c, k) => { let ok = []; for (const [jj, n] of al) { if (jj !== k || ok.length) continue; ok = ((j.data["a" + jj + "_" + n] || {}).media || []).filter(Boolean).filter(y => alSim(c[1], y) >= 0.6); }
      const m = ok.length ? (ok[0].bannerImage ? ok[0] : ok.find(y => y.bannerImage && /^(TV|TV_SHORT|ONA)$/.test(y.format || "")) || ok.find(y => y.bannerImage) || ok[0]) : null;
      if (!m) { out.a[c[0]] = { t: Date.now(), v: 3 }; miss.push(c[1]); return; }
      an++; console.log("AniList:", c[1], "=>", m.title.romaji, "/", m.title.english, m.seasonYear || "", "#" + m.id); out.a[c[0]] = { t: Date.now(), v: 4, id: String(m.id), mal: m.idMal || 0, u: m.bannerImage || "", c: (m.coverImage && (m.coverImage.extraLarge || m.coverImage.large)) || "",
        i: { sc: m.averageScore || 0, yr: m.seasonYear || 0, du: m.duration || 0, ep: m.episodes || 0, st: m.status || "", stu: ((m.studios && m.studios.nodes) || []).map(z => z.name).slice(0, 2) } }; });
    i += part.length; await sleep0(4000);
  }
  console.log(an, "AniList-Zuordnungen gefunden. Ohne Treffer:", miss.join(" | "));
}
// von Hand zugeordnete Animes (tools/anilist-fix.json) haben Vorrang
{
  let fix = {}; try { fix = JSON.parse(fs.readFileSync("tools/anilist-fix.json", "utf8")); } catch (e) {}
  const want = Object.entries(fix).filter(([k, v]) => k !== "_info" && v && v.id && !(out.a[k] && out.a[k].fx === JSON.stringify(v)));
  const F2 = "id idMal bannerImage coverImage{extraLarge large} averageScore seasonYear duration episodes status studios(isMain:true){nodes{name}}";
  for (let i = 0; i < want.length; i += 10) {
    const part = want.slice(i, i + 10);
    const q = "{" + part.map(([k, v], j) => "f" + j + ":Media(id:" + (+v.id) + ",type:ANIME){" + F2 + "}" + (v.b ? " g" + j + ":Media(id:" + (+v.b) + ",type:ANIME){bannerImage}" : "")).join(" ") + "}";
    let j = null; try { const r = await fetch("https://graphql.anilist.co", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ query: q }), signal: AbortSignal.timeout(20000) });
      if (r.status === 429) { await sleep0(65000); i -= 10; continue; } j = await r.json(); } catch (e) {}
    if (!j || !j.data) { console.log("Fix-Abfrage fehlgeschlagen", JSON.stringify(j && j.errors).slice(0, 150)); break; }
    part.forEach(([k, v], n) => { const m = j.data["f" + n]; if (!m) return; const b = (j.data["g" + n] || {}).bannerImage;
      out.a[k] = { t: Date.now(), fx: JSON.stringify(v), id: String(m.id), mal: m.idMal || 0, u: m.bannerImage || b || "", c: (m.coverImage && (m.coverImage.extraLarge || m.coverImage.large)) || "",
        i: { sc: m.averageScore || 0, yr: m.seasonYear || 0, du: m.duration || 0, ep: m.episodes || 0, st: m.status || "", stu: ((m.studios && m.studios.nodes) || []).map(z => z.name).slice(0, 2) } }; });
    console.log(part.length, "von Hand zugeordnet"); await sleep0(2500);
  }
}
// gefundene Zuordnungen für die weiteren Schritte mitbenutzen
for (const k in out.a) if (out.a[k].id) pack.alb[k] = Object.assign({}, pack.alb[k] || {}, out.a[k], { i: Object.assign({}, (pack.alb[k] || {}).i || {}, out.a[k].i) });
const ids = [...new Set(Object.values(pack.alb || {}).map(x => x && x.mal).filter(x => x > 0))];
const WEEK = 7 * 864e5, now = Date.now(), END = now + (+process.env.MAX_MIN || 300) * 6e4;
// Mit MAL_CLIENT_ID (GitHub-Secret) direkt über die offizielle MyAnimeList-Schnittstelle, sonst über Jikan
const CID = process.env.MAL_CLIENT_ID || "";
// out.s[id] = [Wertung, Zeitstempel, Mitglieder auf MAL (Beliebtheit, für Empfehlungen)]
const todo = ids.filter(id => !out.s[id] || now - out.s[id][1] > WEEK || (CID && out.s[id][0] && out.s[id][2] == null))
  .sort((a, b) => (out.s[a] ? 1 : 0) - (out.s[b] ? 1 : 0));   // neue zuerst
console.log(ids.length, "MAL-Nummern,", todo.length, "zu holen");
const sleep = ms => new Promise(r => setTimeout(r, ms)), save = () => { out.zeit = Date.now(); fs.writeFileSync("mal.json", JSON.stringify(out)); };
// Kitsu-Banner für Animes ohne AniList-Banner, über die MAL-Nummer (genauer als die Titelsuche im Browser)
out.k = out.k || {};
const kTodo = [...new Set(Object.values(pack.alb || {}).filter(x => x && x.mal > 0 && !x.u && !x.kb).map(x => x.mal))].filter(id => !out.k[id] || (!out.k[id][0] && now - out.k[id][1] > 30 * 864e5));
console.log(kTodo.length, "Kitsu-Banner zu suchen"); let kn = 0, kf = 0;
for (const id of kTodo) {
  if (Date.now() > END) break;
  let j = null;
  try { const r = await fetch("https://kitsu.app/api/edge/mappings?filter[externalSite]=myanimelist/anime&filter[externalId]=" + id + "&include=item&fields[anime]=coverImage", { headers: { Accept: "application/vnd.api+json" }, signal: AbortSignal.timeout(15000) });
    if (r.status === 429) { await sleep(30000); continue; } if (r.ok) j = await r.json(); } catch (e) {}
  if (!j) { if (++kf >= 5) { console.log("Kitsu antwortet nicht, übersprungen"); break; } await sleep(2000); continue; } kf = 0;
  const it = (j.included || []).find(x => x.type === "anime"), c = it && it.attributes && it.attributes.coverImage, u = c && (c.original || c.large) || "";
  out.k[id] = [/default/i.test(u) ? "" : u, Date.now()]; if (out.k[id][0]) kn++;
  await sleep(700);
}
console.log(kn, "Kitsu-Banner gefunden");
// TMDB-Hintergrundbilder für alles, was weder AniList- noch Kitsu-Banner hat (nur mit Secret TMDB_TOKEN)
out.t = out.t || {};
const TT = process.env.TMDB_TOKEN || "";
if (TT) {
  const titles = new Map((pack.katalog || []).map(c => [c[0], c[1]]));
  const norm = x => String(x || "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();
  const tTodo = (pack.katalog || []).map(c => [c[0], pack.alb[c[0]] || {}]).filter(([k, v]) => v && !v.u && !v.kb && !(v.mal && out.k[v.mal] && out.k[v.mal][0]) && titles.get(k) && (!out.t[k] || (out.t[k][2] !== 4 && !out.t[k][3]) || (!out.t[k][0] && now - out.t[k][1] > 30 * 864e5))).map(([k]) => k);
  console.log(tTodo.length, "TMDB-Banner zu suchen"); let tn = 0;
  // weitere Titel von AniList (romaji, englisch, japanisch, Synonyme), damit TMDB auch unter dem Originaltitel gefunden wird
  const alt = new Map(), withId = tTodo.filter(k => pack.alb[k] && /^\d+$/.test(String(pack.alb[k].id || "")));
  for (let i = 0; i < withId.length; i += 25) {
    const ids = withId.slice(i, i + 25).map(k => +pack.alb[k].id);
    try { const r = await fetch("https://graphql.anilist.co", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ query: "{Page(perPage:50){media(id_in:[" + ids.join(",") + "],type:ANIME){id title{romaji english native} synonyms}}}" }), signal: AbortSignal.timeout(20000) });
      if (r.status === 429) { await sleep(65000); i -= 25; continue; }
      const j = await r.json(); for (const m of (((j || {}).data || {}).Page || {}).media || []) alt.set(String(m.id), [m.title.english, m.title.romaji, m.title.native].concat(m.synonyms || []).filter(Boolean)); } catch (e) {}
    await sleep(2500);
  }
  for (const k of tTodo) {
    if (Date.now() > END) break;
    const title = titles.get(k), q0 = title.replace(/\s*\((?:TV|Movie|OVA|ONA|\d{4})\)\s*$/i, ""); let url = "";
    const qs = [...new Set([q0].concat(alt.get(String((pack.alb[k] || {}).id)) || []))].slice(0, 6);
    for (const q of qs) { if (url) break;
    for (const typ of ["tv", "movie"]) {
      let j = null;
      try { const r = await fetch("https://api.themoviedb.org/3/search/" + typ + "?include_adult=false&query=" + encodeURIComponent(q), { headers: { Authorization: "Bearer " + TT, Accept: "application/json" }, signal: AbortSignal.timeout(15000) });
        if (r.status === 429) { await sleep(10000); } else if (r.ok) j = await r.json(); else if (r.status === 401) { console.log("TMDB_TOKEN ungültig"); break; } } catch (e) {}
      const yr = +((((pack.aw || {})[k] || {}).d || {}).jahr || 0);   // Jahr nur von aniworld: TMDB-Treffer muss passen (z. B. Biene Maja 1975, nicht 2013)
      const hit = j && (j.results || []).find(x => x.backdrop_path && (x.genre_ids || []).includes(16) && (!yr || !(x.first_air_date || x.release_date) || Math.abs(+(x.first_air_date || x.release_date).slice(0, 4) - yr) <= 1) && (() => {   // nur Animationsserien/-filme (sonst Realserie mit gleichem Namen)
 const a = norm(x.name || x.title), b = norm(x.original_name || x.original_title), t = norm(q);
        if (!t) return (x.original_name || x.original_title || "").replace(/\s/g, "") === q.replace(/\s/g, "");   // japanischer Titel: genau gleich
        return a === t || b === t || (t.length > 5 && (a.startsWith(t) || t.startsWith(a))); })());
      if (hit) { url = "https://image.tmdb.org/t/p/w1280" + hit.backdrop_path; console.log("TMDB:", title, "=>", hit.name || hit.title, (hit.first_air_date || hit.release_date || "").slice(0, 4), typ + "/" + hit.id); break; }
      await sleep(300);
    } }
    out.t[k] = [url, Date.now(), 4]; if (url) tn++;
    await sleep(300);
  }
  console.log(tn, "TMDB-Banner gefunden");
  // von Hand: feste TMDB-Seite oder Suchbegriff aus tools/anilist-fix.json
  let fix = {}; try { fix = JSON.parse(fs.readFileSync("tools/anilist-fix.json", "utf8")); } catch (e) {}
  for (const [k, v] of Object.entries(fix)) {
    if (k === "_info" || !v || !(v.tmdb || v.tmdbq)) continue; const fx = JSON.stringify([v.tmdb, v.tmdbq]);
    if (out.t[k] && out.t[k][3] === fx && out.t[k][0]) continue;
    let url = "";
    try { const H = { headers: { Authorization: "Bearer " + TT, Accept: "application/json" }, signal: AbortSignal.timeout(15000) };
      if (v.tmdb) { const j = await (await fetch("https://api.themoviedb.org/3/" + v.tmdb, H)).json(); if (j && j.backdrop_path) url = "https://image.tmdb.org/t/p/w1280" + j.backdrop_path; }
      else { const yq = v.tmdbq[2] ? (v.tmdbq[0] === "tv" ? "&first_air_date_year=" : "&year=") + v.tmdbq[2] : ""; const j = await (await fetch("https://api.themoviedb.org/3/search/" + v.tmdbq[0] + "?include_adult=false&query=" + encodeURIComponent(v.tmdbq[1]) + yq, H)).json(); const h = (j.results || []).find(x => x.backdrop_path); if (h) url = "https://image.tmdb.org/t/p/w1280" + h.backdrop_path; }
    } catch (e) {}
    out.t[k] = [url, Date.now(), 2, fx]; console.log("TMDB von Hand", k, url ? "ok" : "nichts"); await sleep(300);
  }
}
let n = 0, fails = 0;
for (let i = 0; i < todo.length && Date.now() < END; i++) {
  const id = todo[i]; let r;
  try { r = CID ? await fetch("https://api.myanimelist.net/v2/anime/" + id + "?fields=mean,num_list_users", { headers: { "X-MAL-CLIENT-ID": CID } }) : await fetch("https://api.jikan.moe/v4/anime/" + id, { signal: AbortSignal.timeout(15000) }); } catch (e) { console.log("Fehler", id, e.message, e.cause && e.cause.code); if (++fails > 20) break; await sleep(5000); i--; continue; }
  if (r.status === 429) { await sleep(5000); i--; continue; }
  if (r.ok) { const j = await r.json().catch(() => null); out.s[id] = [(CID ? j && j.mean : j && j.data && j.data.score) || 0, Date.now(), (CID ? j && j.num_list_users : j && j.data && j.data.members) || 0]; n++; fails = 0; }
  else if (r.status === 404) out.s[id] = [0, Date.now()];
  else { console.log("Status", id, r.status, (await r.text().catch(() => "")).slice(0, 200)); if (++fails > 20) break; await sleep(5000); }
  if (n % 100 === 0) save();
  await sleep(1100);
}
save(); console.log(n, "Wertungen geholt");

// Holt MyAnimeList-Wertungen über Jikan (läuft in GitHub Actions, nicht im Browser,
// weil api.jikan.moe in manchen Netzen gesperrt ist). Ergebnis: mal.json = { v, zeit, s: { malId: [wertung, zeitstempel] } }
import fs from "fs";
const pack = JSON.parse(fs.readFileSync("webpaket.json", "utf8"));
let out = { v: 1, zeit: 0, s: {} };
try { out = JSON.parse(fs.readFileSync("mal.json", "utf8")); } catch (e) {}
const ids = [...new Set(Object.values(pack.alb || {}).map(x => x && x.mal).filter(x => x > 0))];
const WEEK = 7 * 864e5, now = Date.now(), END = now + (+process.env.MAX_MIN || 300) * 6e4;
const todo = ids.filter(id => !out.s[id] || now - out.s[id][1] > WEEK).sort((a, b) => (out.s[a] ? 1 : 0) - (out.s[b] ? 1 : 0));
console.log(ids.length, "MAL-Nummern,", todo.length, "zu holen");
// Mit MAL_CLIENT_ID (GitHub-Secret) direkt über die offizielle MyAnimeList-Schnittstelle, sonst über Jikan
const CID = process.env.MAL_CLIENT_ID || "";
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
  const tTodo = Object.entries(pack.alb || {}).filter(([k, v]) => v && !v.u && !v.kb && !(v.mal && out.k[v.mal] && out.k[v.mal][0]) && titles.get(k) && (!out.t[k] || (!out.t[k][0] && now - out.t[k][1] > 30 * 864e5))).map(([k]) => k);
  console.log(tTodo.length, "TMDB-Banner zu suchen"); let tn = 0;
  for (const k of tTodo) {
    if (Date.now() > END) break;
    const title = titles.get(k), q = title.replace(/\s*\((?:TV|Movie|OVA|ONA|\d{4})\)\s*$/i, ""); let url = "";
    for (const typ of ["tv", "movie"]) {
      let j = null;
      try { const r = await fetch("https://api.themoviedb.org/3/search/" + typ + "?include_adult=false&query=" + encodeURIComponent(q), { headers: { Authorization: "Bearer " + TT, Accept: "application/json" }, signal: AbortSignal.timeout(15000) });
        if (r.status === 429) { await sleep(10000); } else if (r.ok) j = await r.json(); else if (r.status === 401) { console.log("TMDB_TOKEN ungültig"); break; } } catch (e) {}
      const hit = j && (j.results || []).find(x => x.backdrop_path && (() => { const a = norm(x.name || x.title), b = norm(x.original_name || x.original_title), t = norm(q); return a === t || b === t || (t.length > 5 && (a.startsWith(t) || t.startsWith(a))); })());
      if (hit) { url = "https://image.tmdb.org/t/p/w1280" + hit.backdrop_path; break; }
      await sleep(300);
    }
    out.t[k] = [url, Date.now()]; if (url) tn++;
    await sleep(300);
  }
  console.log(tn, "TMDB-Banner gefunden");
}
let n = 0, fails = 0;
for (let i = 0; i < todo.length && Date.now() < END; i++) {
  const id = todo[i]; let r;
  try { r = CID ? await fetch("https://api.myanimelist.net/v2/anime/" + id + "?fields=mean", { headers: { "X-MAL-CLIENT-ID": CID } }) : await fetch("https://api.jikan.moe/v4/anime/" + id, { signal: AbortSignal.timeout(15000) }); } catch (e) { console.log("Fehler", id, e.message, e.cause && e.cause.code); if (++fails > 20) break; await sleep(5000); i--; continue; }
  if (r.status === 429) { await sleep(5000); i--; continue; }
  if (r.ok) { const j = await r.json().catch(() => null); out.s[id] = [(CID ? j && j.mean : j && j.data && j.data.score) || 0, Date.now()]; n++; fails = 0; }
  else if (r.status === 404) out.s[id] = [0, Date.now()];
  else { console.log("Status", id, r.status, (await r.text().catch(() => "")).slice(0, 200)); if (++fails > 20) break; await sleep(5000); }
  if (n % 100 === 0) save();
  await sleep(1100);
}
save(); console.log(n, "Wertungen geholt");

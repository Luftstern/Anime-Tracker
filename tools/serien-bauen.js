const fs = require("fs");
const SRC = process.argv[2], OUT = process.argv[3], REPO = process.argv[4] === "repo";
const lines = fs.readFileSync(SRC, "utf8").split("\n");
const bi = lines.findIndex(l => l.startsWith("const AW_BOOKMARKLET = "));
const L = lines[bi];
const a = L.indexOf("encodeURIComponent(") + 19, b = L.lastIndexOf('.replace("__TRACKER_URL__"');
let lit = L.slice(a, b); if (lit.endsWith(")")) lit = lit.slice(0, -1);
let src = eval(lit);
let miss = [];
const R = (s, from, to, all) => { if (!s.includes(from)) { miss.push(from.slice(0, 60)); return s; } return all === false ? s.replace(from, to) : s.split(from).join(to); };
const RX = (s, re, to) => { if (!re.test(s)) { miss.push(String(re).slice(0, 60)); return s; } return s.replace(re, to); };

// ---- Lesezeichen: aniworld -> S.to ----
src = R(src, "\\/anime\\/(?:stream\\/)?", "\\/serie\\/");
src = R(src, 'a[href*="/anime/"]', 'a[href*="/serie/"]');
src = R(src, "/\\/anime\\//", "/\\/serie\\//");
src = R(src, "'/anime/'+", "'/serie/'+");
src = R(src, "if(location.hostname.indexOf('aniworld')<0){alert('Bitte zuerst aniworld öffnen.');return}", "if(!document.querySelector('a[href^=\"/serie/\"],a[href^=\"/serien\"]')){alert('Bitte zuerst S.to öffnen.');return}");
src = R(src, "animekalender", "serienkalender");
src = R(src, "kl=findLink(docs,/^\\/(animes|katalog)\\/?$|alle animes|katalog/i)||'/animes'", "kl='/serien'");
src = R(src, "katalog:/^\\/(animes|katalog)/.test(U.pathname)", "katalog:/^\\/(serien|katalog)\\/?$/.test(U.pathname)");
src = R(src, "#season-nav [data-season-pill]", "[data-season-pill]");
src = R(src, "h1.series-hero__title", ".show-header-wrapper h1");
src = R(src, "const ds=q('.series-desc',d0)", "const ds=q('.series-description .description-text',d0)");
src = R(src, ".series-genre-tag", ".show-header-wrapper a[href^=\"/genre/\"]");
src = R(src, "'.series-hero__meta'", "'.show-header-wrapper h1 + p'");
src = R(src, "D.querySelector('.series-hero')", "D.querySelector('.show-header-wrapper')");
src = R(src, "d0.querySelector('.series-hero')", "d0.querySelector('.show-header-wrapper')");
src = R(src, "window.open(TRACKER,'animetracker')", "window.open(TRACKER,'serientracker')");
// Bilder: Links immer auf https://serienstream.to, geladen wird aber von der offenen S.to-Seite
src = R(src, "const absu=u=>{try{return u&&!/^data:/.test(u)?new URL(u,location.origin).href:''}catch(e){return''}};", "const absu=u=>{try{if(!u||/^data:/.test(u))return'';const x=new URL(u,location.origin);return x.origin===location.origin?'https://serienstream.to'+x.pathname+x.search:x.href}catch(e){return''}};const here=u=>{try{const x=new URL(u,location.origin);return /serienstream\\.to$/.test(x.hostname)?location.origin+x.pathname+x.search:x.href}catch(e){return u}};");
src = R(src, "const r=await fetch(u,{credentials:'include'});if(!r.ok)return'';const bm=", "const r=await fetch(here(u),{credentials:'include'});if(!r.ok)return'';const bm=");
// Bilder nicht mitschicken: die Seite lädt Cover direkt von serienstream.to, das Kopieren dauerte Minuten
src = R(src, "const grabImgs=async L=>{", "const grabImgs=async L=>[];const grabImgs0=async L=>{");
// Startseite: Überschriften in einer einzelnen Serien-Karte (Angesagt, Neu auf S.to) und in den Banner-Folien sind keine eigenen Bereiche.
// Links zu Genres (z. B. „Historie“ = /genre/history) sind keine Konto-Seiten
src = R(src, "if(u.origin!==location.origin||/\\/serie\\//.test(u.pathname))continue;", "if(u.origin!==location.origin||/\\/(serie|genre)\\//.test(u.pathname))continue;");
// Katalog: S.to zeigt in /serien keine Cover. Fehlen viele, holt der Scan sie aus /katalog/A … /katalog/0-9 (30 Serien pro Seite)
src = R(src, "const docs=[document].concat(", "const katCovers=async L=>{const by=new Map(L.map(x=>[x.slug,x]));((want||{}).covers||[]).forEach(c=>{const x=by.get(c[0]);if(x&&!x.cover&&c[1])x.cover=c[1]});if(L.filter(x=>!x.cover).length<300)return;let G=[];try{const H=await (await fetch('/katalog/A')).text();G=[...new Set([...H.matchAll(/href=\"(\\/katalog\\/[^\"?#]+)\"/g)].map(x=>x[1]))]}catch(e){}const Q=G.map(g=>[g,1]);let done=0,tot=G.length,busy=0;const one=async(g,p,rt)=>{try{const t=await (await fetch(g+(p>1?'?page='+p:''),{signal:AbortSignal.timeout(30000)})).text();if(p===1){const mx=Math.max(1,...[...t.matchAll(/[?&]page=(\\d+)/g)].map(x=>+x[1]));for(let i=2;i<=mx;i++)Q.push([g,i]);tot+=mx-1}const re=/<a href=\"\\/serie\\/([^\"\\/?#]+)\"[^>]*class=\"show-card[\\s\\S]{0,900}?(\\/media\\/images\\/channel\\/[a-z0-9-]+\\/[^\"\\s?]+)/g;let m;while(m=re.exec(t)){const x=by.get(m[1]);if(x&&!x.cover)x.cover=absu(m[2].replace(/\\/channel\\/[a-z0-9-]+\\//,'/channel/desktop/')+'?format=jpg')}}catch(e){if(!rt){Q.push([g,p,1]);tot++}}done++;if(done%10===0)msg('Katalog: Cover '+done+'/'+tot+' \u2026')};const work=async()=>{for(;;){if(stop)return;const j=Q.shift();if(!j){if(!busy)return;await new Promise(r=>setTimeout(r,200));continue}busy++;await one(j[0],j[1],j[2]);busy--}};await Promise.all([1,2,3,4,5,6].map(work));const rest=L.filter(x=>!x.cover).slice(0,400);let ri=0;const w2=async()=>{while(ri<rest.length&&!stop){const x=rest[ri++];try{const t=await (await fetch('/serie/'+x.slug,{signal:AbortSignal.timeout(30000)})).text();const m=t.match(/\\/media\\/images\\/channel\\/[a-z0-9-]+\\/[^\"\\s?]+/);if(m)x.cover=absu(m[0].replace(/\\/channel\\/[a-z0-9-]+\\//,'/channel/desktop/')+'?format=jpg')}catch(e){}if(ri%10===0)msg('Katalog: restliche Cover '+ri+'/'+rest.length+' \u2026')}};await Promise.all([1,2,3,4].map(w2))};" + "const docs=[document].concat(");
src = R(src, "lists[k]=r.o.animes;", "lists[k]=r.o.animes;if(k==='katalog')await katCovers(lists[k]);");
// IMDb-Nummer der Serie mitnehmen (für die genaue TMDB-Zuordnung)
src = R(src, "const fk=hm.textContent.match(/FSK\\s*(\\d+)/);if(fk)out.fsk=+fk[1]}}catch(e){}", "const fk=hm.textContent.match(/FSK\\s*(\\d+)/);if(fk)out.fsk=+fk[1]}const im=d0.querySelector('.show-header-wrapper a[href*=\"imdb.com/title/\"]');const ix=im&&(im.getAttribute('href')||'').match(/tt\\d+/);if(ix)out.imdb=ix[0]}catch(e){}");
src = R(src, "Anime Tracker", "Serien Tracker");
// Kalender-API: Cover-Links und Serien-Pfade
src = R(src, "if(x.cover_url)cv=new URL(x.cover_url,location.origin).href", "if(x.cover_url)cv=absu(x.cover_url+(/\\?/.test(x.cover_url)?'':'?format=jpg'))");
src = R(src, "cover=new URL(img.getAttribute('src'),location.origin).href", "cover=absu(img.getAttribute('src'))");
// Texte
src = src.replace(/(?<![A-Za-z_$])Anime-(?=[A-ZÄÖÜ])/g, "Serien-").replace(/Diesen Anime/g, "Diese Serie").replace(/Anime-Kalender/g, "Serienkalender").replace(/Anime-Seite/g, "Serien-Seite")
  .replace(/(?<![A-Za-z_$])Animes(?![A-Za-z0-9_$])/g, "Serien").replace(/(?<![A-Za-z_$])Anime(?![A-Za-z0-9_$])/g, "Serie")
  .replace(/(?<![A-Za-z_$.\/])aniworld(?![A-Za-z.\\])/g, "S.to");
// Serienseite: Cover nur aus dem Cover-Kasten der Serie, nicht aus „Ähnliche Serien“ (deren Bilder haben auch Cover-Klassen)
src = R(src, "return pickImg([...h.querySelectorAll('img')],slug)||pickImg([...d0.querySelectorAll('img')],slug)", "const ct=((d0.querySelector('.show-header-wrapper h1')||{}).textContent||'').trim();return pickImg([...d0.querySelectorAll('.show-cover-mobile img')],slug)||pickImg([...h.querySelectorAll('img')].filter(i=>(i.alt||'').trim()===ct),slug)||pickImg([...h.querySelectorAll('img')],slug)||pickImg([...d0.querySelectorAll('img')],slug)");
lines[bi] = 'const AW_BOOKMARKLET = "javascript:" + encodeURIComponent(' + JSON.stringify(src) + L.slice(b);

// ---- Rest der Seite ----
let s = lines.join("\n");
const rest = [
  ['"anime-tracker-notes"', '"serien-tracker-notes"'],
  ['indexedDB.open("anime-tracker", 1)', 'indexedDB.open("serientracker", 1)'],
  ['indexedDB.open("anime-tracker-img", 1)', 'indexedDB.open("serientracker-img", 1)'],
  ['indexedDB.open("anime-tracker-aw", 1)', 'indexedDB.open("serientracker-aw", 1)'],
  ['indexedDB.open("anime-tracker-alb", 1)', 'indexedDB.open("serientracker-alb", 1)'],
  ['"users", uid, "notes"', '"users", uid, "serien"'],
  ['"users", Cloud.uid, "notes"', '"users", Cloud.uid, "serien"'],
  ['"meta", "einstellungen"', '"meta", "serien-einstellungen"'],
  ['F.doc(Cloud.db, "quiz", Cloud.uid)', 'F.doc(Cloud.db, "serienquiz", Cloud.uid)'],
  ['F.collection(Cloud.db, "quiz")', 'F.collection(Cloud.db, "serienquiz")'],
  ['"/contents/paket-lite.json"', '"/contents/serien/paket-lite.json"'],
  ['"/contents/webpaket.json"', '"/contents/serien/webpaket.json"'],
  ['fetch(IS_WEB ? "mal.json" : "https://luftstern.github.io/Anime-Tracker/mal.json"', 'fetch("mal.json"'],
  ['if (!/^https:\\/\\/([a-z0-9-]+\\.)*aniworld\\.[a-z]+$/i.test(e.origin)) return;', 'if (!/^https?:\\/\\/(\\d+\\.\\d+\\.\\d+\\.\\d+|([a-z0-9-]+\\.)*(s|serienstream|serien|sto)\\.[a-z]+)(:\\d+)?$/i.test(e.origin)) return;'],
  ['l.href = "firebase-sdk.js"', 'l.href = "../firebase-sdk.js"'],
  ['import("./firebase-sdk.js")', 'import("../firebase-sdk.js")'],
  ['href="datenschutz.html"', 'href="../datenschutz.html"'],
  ['new BroadcastChannel("anime-tracker")', 'new BroadcastChannel("serien-tracker")'],
  ['/^(at-|anime-tracker)/', '/^(st-|serien-tracker|serientracker)/'],
  ['async function anilist(query, variables) {', 'async function anilist(query, variables) {\n  throw new Error("AniList ist im Serien Tracker aus");'],
  ['https://aniworld.to/anime/', 'https://serienstream.to/serie/'],
  ['https://aniworld.to/animes', 'https://serienstream.to/serien'],
  ['// @match        https://aniworld.to/*', '// @match        https://serienstream.to/*\n// @match        http://186.2.175.5/*'],
  ['// @match        https://*.aniworld.to/*', '// @match        https://*.serienstream.to/*'],
];
if (REPO) for (let i = rest.length - 1; i >= 0; i--) { const f = rest[i][0]; if (/firebase-sdk|datenschutz|\/contents\//.test(f)) rest.splice(i, 1); }
if (REPO) rest.push(['GH_REPO_DEF = "Luftstern/Anime-Tracker"', 'GH_REPO_DEF = "Luftstern/Serien-Tracker"']);
const head = s.slice(0, s.indexOf(lines[bi])), tail = s.slice(s.indexOf(lines[bi]) + lines[bi].length);
let h2 = head + "\u0000BM\u0000" + tail;
for (const [f, t] of rest) h2 = R(h2, f, t);
h2 = h2.split("aniworld\\.to").join("serienstream\\.to").split("aniworld.to").join("serienstream.to");
// Speicher-Schlüssel trennen (GitHub-Admin bleibt gemeinsam)
h2 = h2.replace(REPO ? /(["'`])at-(?!gh-token|gh-admin-uid)/g : /(["'`])at-(?!gh-token|gh-repo|gh-admin-uid)/g, "$1st-");
// Fremd-APIs (AniList, MAL, Kitsu) aus
h2 = R(h2, "<script>if (/github", "<script>\nconst _fetch0 = window.fetch.bind(window);\nwindow.fetch = (u, o) => /anilist\\.co|jikan\\.moe|kitsu\\.(io|app)|myanimelist\\.net/.test(String((u && u.url) || u)) ? Promise.reject(new Error(\"Für Serien aus\")) : _fetch0(u, o);\nif (/github", false);
// Sichtbare Texte
h2 = h2.replace(/const LVL_RANKS = \[[^\n]*\];/, 'const LVL_RANKS = [[1, "Trailer-Gucker"], [5, "Pilotfolgen-Tester"], [10, "Intro-Überspringer"], [20, "„Nur noch eine Folge“-Sager"], [30, "Cliffhanger-Opfer"], [40, "Spoiler-Flüchtling"], [50, "Couch-Kartoffel"], [60, "„Schaust du noch?“-Ignorierer"], [70, "Staffelfinale-Überlebender"], [80, "Schlafmangel-Profi"], [90, "Herr der Fernbedienung"], [100, "Endgegner der Couch"]];').replace(/(?<![A-Za-z_$])Anime-(?=[A-ZÄÖÜ])/g, "Serien-").replace(/Anime Tracker/g, "Serien Tracker").replace(/Anime-Tracker-/g, "Serien-Tracker-")
  .replace(/\b([Dd])iesen Anime\b/g, "$1iese Serie").replace(/deinen ersten Anime/g, "deine erste Serie").replace(/einem anderen Anime/g, "einer anderen Serie").replace(/den passenden Anime/g, "die passende Serie").replace(/oder passenden Anime/g, "oder passende Serie").replace(/den einzelnen Anime/g, "die einzelne Serie").replace(/der offenen Anime/g, "der offenen Serie").replace(/\b([Ii])n den Anime\b/g, "$1n die Serie").replace(/\b([Dd])en Anime\b/g, "die Serie").replace(/\b([Dd])er Anime\b/g, "die Serie").replace(/\b([Dd])em Anime\b/g, "der Serie")
  .replace(/\b([Ee])inen Anime\b/g, "$1ine Serie").replace(/\b([Ee])in Anime\b/g, "$1ine Serie").replace(/\b([Kk])ein Anime\b/g, "$1eine Serie").replace(/\b([Jj])eden Anime\b/g, "$1ede Serie").replace(/\b([Jj])eder Anime\b/g, "$1ede Serie")
  .replace(/\bAnime-Kalender\b/g, "Serienkalender").replace(/\bAnime-Jahr\b/g, "Serien-Jahr")
  .replace(/(?<![A-Za-z_$])Animes(?![A-Za-z0-9_$])/g, "Serien").replace(/(?<![A-Za-z_$])Anime(?![A-Za-z0-9_$])/g, "Serie")
  .replace(/auf aniworld/g, "auf S.to").replace(/"aniworld-/g, '"S.to-').replace(/\["aw", "aniworld"\]/g, '["aw", "S.to"]').replace(/"Banner: aniworld"/g, '"Banner: S.to"')
  .replace(/(?<![A-Za-z_$.\/"'])aniworlds(?![A-Za-z])/g, "S.tos").replace(/(?<![A-Za-z_$.\/"'])aniworld(?=[-\s,.)“:<]|$)/gm, "S.to");
// Serien: keine AniList/Kitsu/MAL-Läufe (sonst hängt die Anzeige bei 0/1)
h2 = R(h2, "async function fetchAlBanners(list) {\n", "async function fetchAlBanners(list) {\n  return;\n", false);
h2 = R(h2, "async function ksSweep(list) {\n", "async function ksSweep(list) {\n  return;\n", false);
h2 = R(h2, "async function malSweep(list, run) {", "async function malSweep(list, run) {\n  return;", false);
h2 = R(h2, "async function runImgLoad2(o, keep) {\n", "async function runImgLoad2(o, keep) {\n  return toast(\"Banner & Infos für Serien kommen später über TMDB\");\n", false);
// S.to-Cover: es gibt keinen Ersatz, also nie abschalten und langsame Bilder weiterladen lassen
h2 = RX(h2, /function awImgOff\(\) \{ return IS_WEB && [^}]*\}/, "function awImgOff() { return false; }");
h2 = R(h2, 'if (Date.now() - im.dataset.wt > 7000) { im.removeAttribute("data-ws"); imgFail(im, true); }', 'if (Date.now() - im.dataset.wt > 7000 && im.src.includes("/channel/2x-desktop/") && !im.dataset.lo) { im.dataset.lo = 1; im.removeAttribute("data-ws"); im.src = im.src.replace("/channel/2x-desktop/", "/channel/desktop/"); }');
// S.to-Cover in Kartengröße (375×563, wie die aniworld-Cover mit 342×513): 2000er-Bilder wirken stark verkleinert matschig und laden langsam
h2 = R(h2, 'replace(/\\/channel\\/(?:thumb|mobile|2x-mobile|desktop)\\//, "/channel/2x-desktop/")', 'replace(/\\/channel\\/(?:thumb|2x-mobile|desktop|2x-desktop)\\//, "/channel/mobile/")');
h2 = R(h2, 'const row = [x.slug, x.titel || slugTitle(x.slug), x.cover || ""];', 'const row = [x.slug, x.titel || slugTitle(x.slug), x.cover || (have.has(x.slug) && cat[have.get(x.slug)][2]) || ""];');
// TMDB statt AniList: Daten kommen aus mal.json (GitHub Action tools/tmdb.mjs), immer den neuesten Stand übernehmen
h2 = R(h2, "if (!x.id || (v && v.id && !v.off && (!x.fx || v.id === x.id))) continue;", "if (!x.id || (v && v.off)) continue;");
h2 = R(h2, 'if (i && i.sc) return { n: i.sc, txt: i.sc + " %", src: "AniList" };', 'if (i && i.sc) return { n: i.sc, txt: (i.sc / 10).toFixed(1).replace(".", ","), src: i.scs || "TMDB" };');
h2 = h2.replace(/AniList/g, "TMDB");
h2 = R(h2, 'esc(x.info || "aniworld")', 'esc(x.info || "S.to")');
h2 = R(h2, '/url\\(/.test(art.css) ? "aniworld" : "keins"', '/url\\(/.test(art.css) ? "S.to" : "keins"');
h2 = R(h2, '<a class="wrtop" id="siteSwitch" href="https://luftstern.github.io/Serien-Tracker/" title="Zum Serien Tracker" aria-label="Zum Serien Tracker">', '<a class="wrtop" id="siteSwitch" href="https://luftstern.github.io/Anime-Tracker/" title="Zum Anime Tracker" aria-label="Zum Anime Tracker">');
h2 = R(h2, '<span>Serien</span></a>', '<span>Animes</span></a>');
// Serienfolgen sind länger: bekannte Länge bis 3 Std. gilt, sonst 42 Min. (Durchschnitt laut TMDB)
for (const [f, to] of [['inf.du < 60 ? inf.du : 24', 'inf.du <= 180 ? inf.du : 42'], ['(inf && inf.du && inf.du < 60) ? inf.du : 24', '(inf && inf.du && inf.du <= 180) ? inf.du : 42'], ['(i && i.du && i.du < 60) ? i.du : 24;', '(i && i.du && i.du <= 180) ? i.du : 42;']]) h2 = R(h2, f, to);
// Ohne Wertung aus irgendeiner Quelle: „Keine Wertung“ (erst wenn mal.json geladen ist, sonst blitzt es beim Laden auf)
h2 = R(h2, 'if (rateOf(info)) parts.push(`<span>${ic("star", 14)} <b>${rateOf(info).txt}</b> auf ${rateOf(info).src}</span>`);', 'if (rateOf(info)) parts.push(`<span>${ic("star", 14)} <b>${rateOf(info).txt}</b> auf ${rateOf(info).src}</span>`); else if (malDone) parts.push(`<span class="norate">${ic("star", 14)} Keine Wertung</span>`);');
h2 = R(h2, 'if (rateOf(i)) parts.push(`<span>${ic("star", 14)} <b>${rateOf(i).txt}</b> auf ${rateOf(i).src}</span>`);', 'if (rateOf(i)) parts.push(`<span>${ic("star", 14)} <b>${rateOf(i).txt}</b> auf ${rateOf(i).src}</span>`); else if (malDone) parts.push(`<span class="norate">${ic("star", 14)} Keine Wertung</span>`);');
h2 = R(h2, '</style>', '.norate{opacity:.6}</style>', false);
// Ältere Scans haben manchmal das Cover einer „ähnlichen Serie“ erwischt (Dateiname = andere Serie): dann das Katalog-Cover nehmen
h2 = R(h2, 'function coverImg0(u, slug, banner) { return (', `function stCatMap() { const W = window; if (!W.__stcm || Date.now() - W.__stcmT > 30000) { W.__stcm = new Map(awCatalog().map(c => [c[0], c])); W.__sthc = new Map(); const h = awHome();
    if (h && h.bereiche) for (const b of h.bereiche) for (const x of b.animes || []) for (const u of [x.cover, x.bild]) if (u && /\\/channel\\//.test(u)) { if (!W.__sthc.has(x.slug)) W.__sthc.set(x.slug, []); W.__sthc.get(x.slug).push(u); }
    W.__stcmT = Date.now(); } return W.__stcm; }
function stOther(u, slug) { const f = (String(u).split("/").pop() || "").split("?")[0].replace(/-[A-Za-z0-9]{6,}$/, ""); return !!f && f !== slug && stCatMap().has(f); }   // Dateiname gehört zu einer anderen Serie
function stCovFix(u, slug) { if (!u || !slug || !/\\/(channel|backdrop)\\//.test(u) || (!/\\/backdrop\\//.test(u) && !stOther(u, slug))) return "";   /* Hintergrundbild statt Cover oder Cover einer anderen Serie */ const c = stCatMap().get(slug);
  const ok = [c && c[2]].concat(window.__sthc.get(slug) || []).find(v => v && v !== u && /\\/channel\\//.test(v) && !stOther(v, slug));
  return ok ? ok.replace(/\\/channel\\/(?:thumb|2x-thumb|2x-mobile|desktop|2x-desktop)\\//, "/channel/mobile/") : ""; }
function coverImg0(u, slug, banner) { const fx = stCovFix(u, slug); if (fx) return fx; return (`);
h2 = R(h2, 'function coverHi(slug) { const c = slug && AWC[slug] && AWC[slug].d && AWC[slug].d.cover; ', 'function coverHi(slug) { const c = slug && AWC[slug] && AWC[slug].d && AWC[slug].d.cover, fx = stCovFix(c, slug); if (fx) return fx; ');
// S.to nennt keine Uhrzeiten (immer 00:00) – nicht in Gerätezeit umrechnen, keine Uhrzeit zeigen
h2 = R(h2, 'function awLocal(datum, zeit) {\n', 'function awLocal(datum, zeit) {\n  if (zeit === "00:00") return { datum, zeit: "" };\n');
// Serien haben Sender, keine Studios
for (const [f, to] of [['<span>Studio <b>', '<span>Sender <b>'], ['<div><b>Studio</b>', '<div><b>Sender</b>'], ['Studio: alle', 'Sender: alle'], ['kStu: "Studio"', 'kStu: "Sender"'], ['card("Studios", "laut TMDB"', 'card("Sender", "laut TMDB"'], ['dein Lieblings-Studio', 'dein Lieblings-Sender']]) h2 = R(h2, f, to);
s = h2.replace("\u0000BM\u0000", lines[bi]);
fs.writeFileSync(OUT, s);
console.log("fehlend:", miss);

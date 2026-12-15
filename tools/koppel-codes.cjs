// Punt 28 (reservebronnen van het ophalen): koppelt elke club in de logobank aan zijn code bij UEFA en (alleen
// Nederlandse clubs) bij ESPN, in de kolommen uefa_id/uefa_naam en espn_id/espn_naam van competities/<land>/<competitie>.csv.
// - UEFA: de clubcoëfficiënten per seizoen (comp.uefa.com/v2/coefficients; elke club die in de vijf seizoenen ervoor
//   Europees speelde, met vaste code, naam en land) van 2005 tot en met het lopende seizoen samen. De code van een club
//   is over de seizoenen gelijk (nagegaan 15 december 2026). Een club die nooit Europees speelde, heeft geen code.
// - ESPN: de standen van de Eredivisie (ned.1) en de Eerste Divisie (ned.2) per seizoen, 2005 tot nu.
// Koppelen gaat per land op de naam (naam en fotmob_naam tegen de namen van UEFA of ESPN, zonder toevoegingen zoals FC
// en zonder accenten; niet fl_naam, want een tweede elftal zoals Jong PSV heeft het logo en dus de fl_naam van PSV). Alleen een eenduidige koppeling wordt geschreven; twijfel komt in tmp/codes-twijfel.json.
// tools/codes-correcties.json gaat voor (per FotMob-code { uefa: "<code>" | "" , espn: "<code>" | "" }; "" = bewust geen).
// Een bestaande code wordt nooit overschreven (alleen lege kolommen worden gevuld), behalve met --opnieuw.
// Gebruik: node tools/koppel-codes.cjs [--droog] [--opnieuw]   (de bronnen worden bewaard in tmp/codes-bron/)
const fs = require("fs");
const path = require("path");
const LANDEN = require("./landen.cjs");
const KOLOMMEN = require("./kolommen.cjs");

const ROOT = path.join(__dirname, "..");
const BRON = path.join(ROOT, "tmp", "codes-bron");
const UA = { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0 Safari/537.36" };
const EERSTE_SEIZOEN = 2005;
const droog = process.argv.includes("--droog");
const opnieuw = process.argv.includes("--opnieuw");
const wacht = (ms) => new Promise((r) => setTimeout(r, ms));

// Het seizoen 2026/2027 heet bij UEFA 2027 en bij ESPN 2026.
const nu = new Date();
const huidigBegin = nu.getUTCMonth() >= 6 ? nu.getUTCFullYear() : nu.getUTCFullYear() - 1;

async function bewaardJson(naam, url) {
  const bestand = path.join(BRON, naam);
  if (fs.existsSync(bestand)) return JSON.parse(fs.readFileSync(bestand, "utf8"));
  const antwoord = await fetch(url, { headers: UA });
  if (!antwoord.ok) throw new Error(`HTTP ${antwoord.status} voor ${url}`);
  const j = await antwoord.json();
  fs.mkdirSync(BRON, { recursive: true });
  fs.writeFileSync(bestand, JSON.stringify(j));
  await wacht(300);
  return j;
}

async function uefaClubs() {
  const clubs = new Map();
  for (let jaar = huidigBegin + 1; jaar > EERSTE_SEIZOEN; jaar--) {
    const leden = [];
    for (let pagina = 1; pagina <= 5; pagina++) {
      const j = await bewaardJson(`uefa-${jaar}-${pagina}.json`, `https://comp.uefa.com/v2/coefficients?coefficientRange=OVERALL&coefficientType=MEN_CLUB&language=EN&page=${pagina}&pagesize=500&seasonYear=${jaar}`).catch(() => null);
      const deel = j?.data?.members || [];
      leden.push(...deel);
      if (deel.length < 500) break;
    }
    for (const x of leden) {
      const m = x.member;
      if (!m?.id || clubs.has(m.id)) continue;
      clubs.set(m.id, { id: m.id, land: m.countryCode, naam: m.displayName || m.internationalName, namen: [m.displayName, m.displayNameShort, m.displayOfficialName, m.internationalName].filter(Boolean) });
    }
  }
  return [...clubs.values()];
}

async function espnClubs() {
  const clubs = new Map();
  for (const competitie of ["ned.1", "ned.2"])
    for (let jaar = huidigBegin; jaar >= EERSTE_SEIZOEN; jaar--) {
      const j = await bewaardJson(`espn-${competitie}-${jaar}.json`, `https://site.api.espn.com/apis/v2/sports/soccer/${competitie}/standings?season=${jaar}`).catch(() => null);
      for (const groep of j?.children || [])
        for (const e of groep.standings?.entries || []) {
          const t = e.team;
          if (!t?.id || clubs.has(t.id)) continue;
          clubs.set(t.id, { id: t.id, land: "NED", naam: t.displayName, namen: [t.displayName, t.shortDisplayName, t.name, t.location].filter(Boolean) });
        }
    }
  return [...clubs.values()];
}

const TOEVOEGING = new Set(["fc", "f", "c", "cf", "afc", "ac", "as", "sc", "fk", "sk", "nk", "bk", "if", "cd", "sv", "vv", "club", "jk", "ssc", "kv", "kaa", "rsc", "krc", "kf", "pfk", "pfc", "ofk", "gnk", "hnk", "sl", "rc", "ud", "sd", "ca", "us", "ss", "ks", "fotbal", "football", "futbol", "klubu", "kulubu", "a", "s", "sad", "spor", "gks", "mks", "tsg", "vfb", "vfl", "1", "osk", "ik", "ff", "aif", "bois", "fbk", "ksc", "cs", "acs", "fcv", "de", "the", "calcio", "bc", "sk", "nv", "bv"]);
// Punten weg vóór de rest, zodat afkortingen heel blijven: "N.E.C." → "nec", "F.C." → "fc".
const vlak = (s) => (s || "").replace(/\./g, "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/ø/g, "o").replace(/æ/g, "ae").replace(/ß/g, "ss").replace(/ı/g, "i").replace(/ł/g, "l").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, " ").trim();
const woorden = (s) => vlak(s).split(" ").filter((t) => t && !TOEVOEGING.has(t));
// Overeenkomst tussen twee namen: 1 = gelijk zonder toevoegingen; anders het deel gedeelde woorden (Jaccard), waarbij een
// woord ook telt als het ene het begin van het andere is (bijv. 'atl' en 'atletico'). Niet 'één letter verschil': dan
// zouden bijvoorbeeld Pyunik en Syunik (Armenië) gelijk zijn.
function lijkt(a, b) {
  const wa = woorden(a), wb = woorden(b);
  if (!wa.length || !wb.length) return 0;
  if (wa.join(" ") === wb.join(" ")) return 1;
  const gelijk = (x, y) => x === y || (Math.min(x.length, y.length) >= 3 && (x.startsWith(y) || y.startsWith(x)));
  const gedeeld = wa.filter((x) => wb.some((y) => gelijk(x, y))).length;
  return gedeeld / (wa.length + wb.length - gedeeld);
}
const score = (club, kandidaat) => Math.max(...[club.naam, club.fotmob_naam].filter(Boolean).flatMap((a) => kandidaat.namen.map((b) => lijkt(a, b))));

function leesCsv(bestand) {
  const regels = fs.readFileSync(bestand, "utf8").trim().split("\n");
  const splits = (r) => { const uit = []; let v = "", q = false; for (const ch of r) { if (q) { if (ch === '"') q = false; else v += ch; } else if (ch === '"') q = true; else if (ch === ",") { uit.push(v); v = ""; } else v += ch; } uit.push(v); return uit; };
  const kop = splits(regels[0]);
  return regels.slice(1).map((r) => Object.fromEntries(splits(r).map((v, i) => [kop[i], v])));
}
const csvVeld = (v) => (v == null ? "" : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
const schrijfCsv = (bestand, rijen) => fs.writeFileSync(bestand, [KOLOMMEN.join(","), ...rijen.map((r) => KOLOMMEN.map((k) => csvVeld(r[k])).join(","))].join("\n") + "\n");
const slug = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
const LANDCODE = Object.fromEntries(Object.entries(LANDEN).map(([code, l]) => [slug(l.nl), code]));

// Per land: elke club de beste kandidaat. Geschreven wordt alleen een koppeling met score >= ZEKER die duidelijk beter is
// dan de tweede kandidaat en die geen andere club in hetzelfde land ook als beste heeft.
const ZEKER = 0.67;
// Automatische koppelingen waarvan de naam niet precies gelijk is: ter controle in tmp/codes-niet-exact.json.
const NIET_EXACT = [];
const MARGE = 0.2;
function koppel(clubs, kandidaten, soort, correcties, twijfel, alleKandidaten) {
  const keuzes = new Map();
  for (const c of clubs) {
    const corr = correcties[c.fotmob_id]?.[soort];
    if (corr !== undefined) { keuzes.set(c, corr === "" ? { id: "", naam: "" } : alleKandidaten.find((k) => k.id === corr) || { id: corr, naam: "" }); continue; }
    if (c[`${soort}_id`] && !opnieuw) continue;
    const opties = kandidaten.map((k) => ({ k, s: score(c, k) })).filter((o) => o.s > 0).sort((a, b) => b.s - a.s);
    const [beste, tweede] = opties;
    if (beste && beste.s >= ZEKER && (!tweede || beste.s - tweede.s >= MARGE)) {
      keuzes.set(c, beste.k);
      if (beste.s < 1) NIET_EXACT.push(`${soort} ${c.land} ${c.naam} → ${beste.k.naam} (${beste.k.id}, ${beste.s.toFixed(2)})`);
    }
    else if (beste && beste.s >= 0.34) twijfel.push({ soort, land: c.land, club: c.naam, fotmob_id: c.fotmob_id, kandidaten: opties.slice(0, 3).map((o) => `${o.k.naam} (${o.k.id}, ${o.s.toFixed(2)})`) });
  }
  // Dezelfde code bij twee clubs: geen van beide schrijven, wel melden (behalve als een correctie het zo wil).
  const perCode = new Map();
  for (const [c, k] of keuzes) if (k.id) perCode.set(k.id, [...(perCode.get(k.id) || []), c]);
  for (const [id, cs] of perCode)
    if (cs.length > 1) for (const c of cs.filter((x) => correcties[x.fotmob_id]?.[soort] === undefined)) { keuzes.delete(c); twijfel.push({ soort, land: c.land, club: c.naam, fotmob_id: c.fotmob_id, kandidaten: [`dezelfde code ${id} als ${cs.filter((x) => x !== c).map((x) => x.naam).join(", ")}`] }); }
  return keuzes;
}

async function main() {
  const correcties = JSON.parse(fs.readFileSync(path.join(__dirname, "codes-correcties.json"), "utf8"));
  const [uefa, espn] = [await uefaClubs(), await espnClubs()];
  console.log(`UEFA: ${uefa.length} clubs, ESPN (Eredivisie en Eerste Divisie): ${espn.length} clubs`);
  const bestanden = [];
  for (const land of fs.readdirSync(path.join(ROOT, "competities")))
    for (const c of fs.readdirSync(path.join(ROOT, "competities", land)).filter((x) => x.endsWith(".csv"))) {
      const bestand = path.join(ROOT, "competities", land, c);
      bestanden.push({ bestand, rijen: leesCsv(bestand).map((r) => ({ ...r, land: LANDCODE[land] })) });
    }
  const alle = bestanden.flatMap((b) => b.rijen);
  const twijfel = [];
  const telling = { uefa: 0, espn: 0 };
  for (const land of new Set(alle.map((r) => r.land))) {
    const clubs = alle.filter((r) => r.land === land && /^[0-9]+$/.test(r.fotmob_id));
    for (const [soort, kandidaten, alleKandidaten] of [["uefa", uefa.filter((k) => k.land === land), uefa], ["espn", land === "NED" ? espn : [], espn]]) {
      if (!kandidaten.length) continue;
      for (const [c, k] of koppel(clubs, kandidaten, soort, correcties, twijfel, alleKandidaten)) {
        if (c[`${soort}_id`] !== k.id) telling[soort]++;
        c[`${soort}_id`] = k.id;
        c[`${soort}_naam`] = k.naam;
      }
    }
  }
  const metUefa = alle.filter((r) => r.uefa_id).length, metEspn = alle.filter((r) => r.espn_id).length;
  const ongebruikt = uefa.filter((k) => !alle.some((r) => r.uefa_id === k.id) && LANDEN[k.land]);
  console.log(`Nieuw of gewijzigd: UEFA ${telling.uefa}, ESPN ${telling.espn}. Totaal met code: UEFA ${metUefa} van ${alle.length}, ESPN ${metEspn}. Twijfel: ${twijfel.length}. UEFA-clubs zonder club in de logobank: ${ongebruikt.length}.`);
  fs.mkdirSync(path.join(ROOT, "tmp"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "tmp", "codes-twijfel.json"), JSON.stringify(twijfel, null, 1));
  fs.writeFileSync(path.join(ROOT, "tmp", "codes-niet-exact.json"), JSON.stringify(NIET_EXACT, null, 1));
  fs.writeFileSync(path.join(ROOT, "tmp", "codes-uefa-zonder-club.json"), JSON.stringify(ongebruikt.map((k) => `${k.land} ${k.naam} (${k.id})`).sort(), null, 1));
  if (!droog) for (const b of bestanden) schrijfCsv(b.bestand, b.rijen);
}

main().catch((fout) => { console.error(fout); process.exit(1); });

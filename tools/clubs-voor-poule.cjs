// Punt 43 (Kalle, 29 december 2026): de clublijst van de poule (config.clubs) uit de logobank. De logobank is de bron, de
// poule heeft een kopie: { "<clubnummer>": { naam, kort?, land, logo, fotmob, uefa?, espn?, amateur? } }.
// Een nieuwe club krijgt als clubnummer het FotMob-nummer; een club die al in de poule staat, houdt zijn clubnummer (ook
// als FotMob hem ooit een ander nummer geeft: pas dan alleen het veld fotmob aan). Er wordt nooit een club weggehaald.
// Gebruik: node tools/clubs-voor-poule.cjs <config.json of back-up.json> [--seizoen 2027/2028] [--uit <bestand>]
//   --seizoen: ook config.categories uit waardenlijsten/<seizoen>/ (op clubnummer), voor een nieuw seizoen.
// Schrijft { clubs, categories? }; toont welke clubs nieuw zijn of een andere naam, kort, land, logo of nummer krijgen.
const fs = require("fs");
const path = require("path");
const LANDEN = require("./landen.cjs");
const ROOT = path.join(__dirname, "..");
const AMATEURCLUB = "amateurclub";
const LIJSTEN = { "1-eredivisie": "eredivisie", "2-knvb-beker": "nederland_extra", "3-champions-league": "champions_league", "4-europa-league": "europa_league", "5-conference-league": "conference_league" };

function leesCsv(bestand) {
  const regels = fs.readFileSync(bestand, "utf8").trim().split("\n");
  const splits = (r) => { const uit = []; let v = "", q = false; for (const ch of r) { if (q) { if (ch === '"') q = false; else v += ch; } else if (ch === '"') q = true; else if (ch === ",") { uit.push(v); v = ""; } else v += ch; } uit.push(v); return uit.map((x) => x.trim()); };
  const kop = splits(regels[0]);
  return regels.slice(1).filter(Boolean).map((r) => Object.fromEntries(splits(r).map((v, i) => [kop[i], v])));
}
const vlak = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// De hele logobank: { <FotMob-nummer>: club in de vorm van config.clubs }.
function leesBank() {
  const landNaam = Object.fromEntries(Object.values(LANDEN).map((l) => [vlak(l.nl).replace(/ /g, "-"), l.nl]));
  const kort = Object.fromEntries(leesCsv(path.join(ROOT, "korte-namen.csv")).map((r) => [r.fotmob_id, r.korte_naam]));
  const bank = {};
  for (const land of fs.readdirSync(path.join(ROOT, "competities")))
    for (const f of fs.readdirSync(path.join(ROOT, "competities", land)).filter((x) => x.endsWith(".csv")))
      for (const r of leesCsv(path.join(ROOT, "competities", land, f))) {
        const id = r.fotmob_id;
        if (!id || id === AMATEURCLUB) continue;
        bank[id] = { naam: r.naam, ...(kort[id] ? { kort: kort[id] } : {}), land: landNaam[land] || land, logo: id, fotmob: id, ...(r.uefa_id ? { uefa: r.uefa_id } : {}), ...(r.espn_id ? { espn: r.espn_id } : {}), ...(f === "amateurclubs.csv" ? { amateur: true } : {}) };
      }
  return bank;
}

function clubsVoorPoule(config, seizoen = null, bank = leesBank()) {
  const clubs = { ...(config.clubs || {}) };
  const perFotmob = new Map(Object.entries(clubs).filter(([, c]) => c.fotmob).map(([nr, c]) => [String(c.fotmob), nr]));
  const verslag = [];
  for (const [nr, c] of Object.entries(clubs)) {
    const b = bank[c.fotmob];
    if (!b) { verslag.push(`Niet in de logobank: ${c.naam} (${nr})`); continue; }
    const anders = Object.keys({ ...c, ...b }).filter((k) => c[k] !== b[k]);
    if (anders.length) verslag.push(`${c.naam} (${nr}): ${anders.map((k) => `${k} ${c[k] ?? "leeg"} → ${b[k] ?? "leeg"}`).join(", ")}`);
    clubs[nr] = b;
  }
  if (!seizoen) return { clubs, verslag };
  const map = path.join(ROOT, "waardenlijsten", seizoen.replace("/", "-"));
  const categories = {};
  for (const [bestand, cat] of Object.entries(LIJSTEN))
    categories[cat] = leesCsv(path.join(map, `${bestand}.csv`)).map((r) => {
      if (r.fotmob_id === AMATEURCLUB) return AMATEURCLUB;
      const nr = perFotmob.get(r.fotmob_id) || r.fotmob_id;
      if (!clubs[nr]) {
        if (!bank[r.fotmob_id]) throw new Error(`${r.naam} (FotMob ${r.fotmob_id}) staat niet in de logobank: draai eerst tools/jaarlijks.cjs`);
        clubs[nr] = bank[r.fotmob_id];
        verslag.push(`Nieuw: ${clubs[nr].naam} (${nr})`);
      } else if (String(clubs[nr].fotmob) !== r.fotmob_id) throw new Error(`Clubnummer ${nr} is al van ${clubs[nr].naam}: geef ${r.naam} een ander nummer`);
      return nr;
    });
  return { clubs, categories, verslag };
}
module.exports = { leesBank, clubsVoorPoule };

if (require.main === module) {
  const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
  if (!process.argv[2]) throw new Error("Gebruik: node tools/clubs-voor-poule.cjs <config.json of back-up.json> [--seizoen 2027/2028] [--uit <bestand>]");
  const data = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const { verslag, ...uit } = clubsVoorPoule(data.config || data, arg("--seizoen"));
  if (arg("--uit")) fs.writeFileSync(arg("--uit"), JSON.stringify(uit, null, 1));
  console.log(`${Object.keys(uit.clubs).length} clubs.\n${verslag.join("\n") || "Geen verschillen met de logobank."}`);
}

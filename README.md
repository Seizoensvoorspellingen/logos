# Logobank Seizoensvoorspellingen

Clubs en logo's voor de voetbalpoule Seizoensvoorspellingen. Overzicht: https://seizoensvoorspellingen.github.io/logos/

Clublogo's: [football-logos.cc](https://football-logos.cc/). De logo's zijn eigendom van de clubs; ze worden hier alleen gebruikt voor een poule onder vrienden, zonder commercieel doel.

## Indeling

- `competities/<land>/<competitie>.csv`: per club één regel. Kolommen:
  - `naam`: naam in de poule (zonder land; de poule zet zelf ' (Land)' erachter bij de Europese toernooien)
  - `fotmob_id`, `fotmob_naam`: de club op FotMob
  - `football_logos`: de pagina op football-logos.cc (`land/slug`), leeg = geen logo gevonden
  - `fl_naam`: de naam van die pagina op football-logos.cc (ter controle)
  - `zekerheid`: `zeker` (naam komt overeen), `nagekeken` (nagekeken door Claude), `handmatig` (zie `tools/correcties.json`) of `geen`
  - `eigen_logo`: een eigen bestand of link; gaat voor op football-logos.cc
  - `logo`: het logo in deze logobank (`logos/<fotmob_id>.webp`)
  - `uefa_id`, `uefa_naam`: de club bij UEFA (vaste code over de seizoenen; leeg = nooit Europees gespeeld sinds 2005, of bewust leeg)
  - `espn_id`, `espn_naam`: de club bij ESPN (alleen Nederlandse clubs uit de Eredivisie en de Eerste Divisie)
- `logos/<fotmob_id>.webp`: het logo, WebP bijna-lossless (kwaliteit 60) 384×384 px.
- `logos/rond/<fotmob_id>.webp` en `logos/poule/rond/<sleutel>.webp`: hetzelfde logo, zo nodig kleiner gemaakt en gecentreerd (kleinste cirkel om het zichtbare deel) zodat het helemaal en in het midden van een rondje staat (de poule toont logo's in een wit rondje). Maken: `node tools/maak-rond.cjs` na `tools/maak-overzicht.cjs` (alleen wat nieuw of gewijzigd is; `--alles` maakt alles opnieuw).
- `bron/<land>/<slug>.webp`: de bron, de PNG van 1500×1500 px van football-logos.cc, lossless als WebP bewaard.
- `tools/`: de scripts (`koppel.cjs`: competities ophalen bij FotMob en koppelen; `haal-logos.cjs`: logo's ophalen en omzetten).

Elk hulpmiddel dat de CSV's schrijft, gebruikt de kolomlijst in `tools/kolommen.cjs`, zodat er geen kolom ongemerkt verdwijnt.

Clubs worden nooit weggegooid. Een club die degradeert, gaat naar `competities/<land>/overige-clubs.csv`.

## Waardenlijsten

`waardenlijsten/<seizoen>/<nr>-<lijst>.csv` (1 Eredivisie, 2 KNVB Beker, 3 Champions League, 4 Europa League, 5 Conference League; Extra punten Eredivisie gebruikt de Eredivisielijst, normaal en omgedraaid): welke clubs in de keuzelijsten van de poule staan en in welke volgorde (kolommen: plek, naam, reden, vast, fotmob_id; de FotMob-code koppelt de regel aan de club en het logo in de logobank, ook als de naam verandert). Ze staan ook onderaan het overzicht, onder 'Volgorde waardenlijsten clubs'. Maken of bijwerken: `node tools/waardenlijsten.cjs --seizoen 2027/2028` (de Eredivisie, Extra punten en KNVB Beker zodra het nieuwe schema op FotMob staat; de Europese toernooien na de loting van de League Phase). Zet je in een lijst bij een regel `vast` op `ja`, dan blijft die lijst ongewijzigd. De regels staan bovenaan `tools/waardenlijsten.cjs`.

## Korte namen

`korte-namen.csv` (kolommen: fotmob_id, naam, korte_naam): de korte naam die de poule toont voor een club waarvan de volledige naam niet in een invulveld past (punt 15, Kalle, 20 november 2026). Een invulveld heeft op 12 px vet ±112 px ruimte voor tekst; namen die breder zijn (of minder dan ±3 px over hebben) krijgen een korte naam, die Kalle kiest. Sinds punt 39 (23 december 2026) ook voor clubs die krap staan in de tabellen van de tussenstand of bij een ruimere tekstafstand. De FotMob-code koppelt de regel aan de club, ook als de naam verandert. De poule krijgt ze in de clublijst (`config.clubs`, veld `kort`), via `tools/clubs-voor-poule.cjs`. Bij elk nieuw seizoen: de teams van de poule nameten en voor nieuwe te lange namen Kalle om een korte naam vragen.

## Clublijst van de poule

Sinds punt 43 (29 december 2026) heeft elke club in de poule een vast clubnummer en staat alles over een club in `config.clubs`. De logobank is de bron, de poule heeft een kopie. `node tools/clubs-voor-poule.cjs <config.json of back-up.json>` toont de verschillen met de logobank; met `--uit <bestand>` schrijft hij de nieuwe clublijst en met `--seizoen 2027/2028` ook de keuzelijsten per categorie uit de waardenlijsten. Een nieuwe club krijgt zijn FotMob-code als clubnummer; een bekende club houdt zijn nummer. Geeft FotMob een club een andere code, pas dan in `config.clubs` alleen het veld `fotmob` aan.

## Codes bij UEFA en ESPN

Voor de reservebronnen van het ophalen (punt 28, december 2026): als FotMob niet werkt, haalt de poule de Europese toernooien bij UEFA en de Eredivisie bij ESPN. Daarvoor heeft elke club naast zijn FotMob-code ook de code bij UEFA en (Nederlandse clubs) bij ESPN.

- `node tools/koppel-codes.cjs [--droog] [--opnieuw]`: vult de lege kolommen `uefa_id`/`uefa_naam` en `espn_id`/`espn_naam`. Bronnen: de clubcoëfficiënten van UEFA per seizoen vanaf 2005 (elke club die Europees speelde, met vaste code) en de standen van de Eredivisie en de Eerste Divisie bij ESPN vanaf 2005. Koppelen gaat per land op de naam; alleen een eenduidige koppeling wordt geschreven. Twijfel komt in `tmp/codes-twijfel.json`, de automatische koppelingen met een niet precies gelijke naam in `tmp/codes-niet-exact.json`.
- `tools/codes-correcties.json`: handmatige koppelingen per FotMob-code (`{ "uefa": "<code>", "espn": "<code>" }`, lege tekst = bewust geen); gaan voor.
- `codes.json` (gemaakt door `tools/maak-overzicht.cjs`): per FotMob-code de UEFA- en ESPN-code (het ophalen leest dit sinds punt 43 niet meer: de nummers staan in de clublijst van de poule).
- Jaarlijks, na `tools/jaarlijks.cjs`: `node tools/koppel-codes.cjs` en `node tools/maak-overzicht.cjs`; elke club in de waardenlijsten van de Europese toernooien moet een UEFA-code hebben en elke Eredivisieclub een ESPN-code.

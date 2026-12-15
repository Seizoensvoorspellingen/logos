// De kolommen van competities/<land>/<competitie>.csv, in deze volgorde. Elk hulpmiddel dat de CSV's schrijft, gebruikt
// deze lijst, zodat geen kolom ongemerkt verdwijnt. uefa_id/uefa_naam en espn_id/espn_naam: punt 28 (reservebronnen van
// het ophalen), gevuld door tools/koppel-codes.cjs.
module.exports = ["naam", "fotmob_id", "fotmob_naam", "football_logos", "fl_naam", "zekerheid", "eigen_logo", "eigen_pagina", "logo", "logo_versie", "uefa_id", "uefa_naam", "espn_id", "espn_naam"];

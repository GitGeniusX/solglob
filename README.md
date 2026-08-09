# Solglob

Publicerad app: [gitgeniusx.github.io/solglob](https://gitgeniusx.github.io/solglob/)

En mobilanpassad PWA där användaren kan:

- rotera en politisk vektorglob med tydliga länder och nationsgränser
- zooma mjukt mot pekaren med nypgest, mushjul, dubbeltryck eller knapparna +/−
- se dynamiska svenska landnamn som anpassas efter zoomnivån
- trycka på globen för att välja latitud och longitud
- se vald position markerad med ett tydligt kryss
- använda telefonens aktuella position
- välja datum med kalender eller föregående/nästa dag
- se soluppgång, solnedgång, dagslängd och solmiddag
- få lokal IANA-tidszon och sommartid automatiskt för vald koordinat och valt datum
- korrigera tidszonen manuellt i steg om 30 minuter vid behov
- välja mellan de 50 kommande solförmörkelserna 2026–2048, grupperade per år
- se totala, ringformiga, partiella och hybrida förmörkelser på globen
- spela månskuggans rörelse eller granska förloppet med ett UTC-tidsreglage
- se hur procentuell täckning och månskugga rör sig med tidsreglaget och animationen
- växla till en separat stillbild med maximal täckning under hela förmörkelsen
- trycka på globen för exakt lokal täckning vid vald tid och lokal maximumtid i UTC

## Testa lokalt

Kartdata läses från lokala filer, så appen ska köras genom en lokal webbserver:

```bash
python3 -m http.server 8080
```

Öppna sedan `http://localhost:8080`. Efter första kompletta laddningen cachar service worker all globkod, kartdata och förmörkelsedata så att PWA:n kan starta offline.

Positionering och installation som PWA kräver HTTPS när appen inte körs på localhost. Mappen kan publiceras direkt med exempelvis GitHub Pages eller Cloudflare Pages.

## Verifiera globinteraktionen

Med den lokala webbservern igång, öppna `http://localhost:8080/tests/globe-browser-test.html`. Testet verifierar punktcentrerad dubbeltrycks- och nypzoom, rotation och att vald koordinat bevaras.

Testet verifierar också alla 50 NASA-händelser, de fyra typerna, tidsreglaget och animationen för både centrala och partiella förmörkelser.

## Solförmörkelser

Appen innehåller de 50 kommande förmörkelserna från 12 augusti 2026 till 11 juni 2048. Datum, typ, magnitud, största fas och Besselska element kommer från NASA GSFC. När en centralbana finns används NASA:s officiella tvåminuterstabell för linje, gränser, bredd och varaktighet. Partiella och icke-centrala händelser visas utan en påhittad centralbana; animationen följer i stället den plats där penumbrans beräknade obscuration är störst vid varje tidpunkt.

Procentlagret visar obscuration – andelen av solens yta som täcks – beräknad från de Besselska elementen. I standardläget följer färgzonerna vald UTC-tid; ett separat läge visar maximal täckning under hela förmörkelsen. Färgzonerna interpoleras på ett fyragradigt rutnät för snabb rendering, medan värdet för en vald plats beräknas direkt från koordinaten.

Datamängden kan återskapas från NASA:s källor med:

```bash
node scripts/generate-eclipse-data.mjs
```

Generatorn hämtar katalogen, de Besselska elementen och tillgängliga centralbanor, validerar antalet händelser och skriver `assets/data/solar-eclipses.v1.js`.

## Tidszon och sommartid

När en koordinat väljs hämtar appen dess IANA-tidszon via TimeAPI. Därefter beräknas UTC-offset för det valda datumet med webbläsarens inbyggda IANA-data, vilket gör att övergången mellan normal- och sommartid sker automatiskt. Om tidszonsuppslagningen inte är tillgänglig används en longitudbaserad uppskattning som reserv och appen visar detta tydligt.

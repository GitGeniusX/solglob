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

## Testa lokalt

Kartdata läses från lokala filer, så appen ska köras genom en lokal webbserver:

```bash
python3 -m http.server 8080
```

Öppna sedan `http://localhost:8080`. Efter första kompletta laddningen cachar service worker all globkod och kartdata så att PWA:n kan starta offline.

Positionering och installation som PWA kräver HTTPS när appen inte körs på localhost. Mappen kan publiceras direkt med exempelvis GitHub Pages eller Cloudflare Pages.

## Verifiera globinteraktionen

Med den lokala webbservern igång, öppna `http://localhost:8080/tests/globe-browser-test.html`. Testet verifierar punktcentrerad dubbeltrycks- och nypzoom, rotation och att vald koordinat bevaras.

## Tidszon och sommartid

När en koordinat väljs hämtar appen dess IANA-tidszon via TimeAPI. Därefter beräknas UTC-offset för det valda datumet med webbläsarens inbyggda IANA-data, vilket gör att övergången mellan normal- och sommartid sker automatiskt. Om tidszonsuppslagningen inte är tillgänglig används en longitudbaserad uppskattning som reserv och appen visar detta tydligt.

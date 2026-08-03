# Solglob

En mobilanpassad PWA där användaren kan:

- rotera globen och zooma in upp till cirka fem gånger närmare än i första versionen
- zooma med nypgest, mushjul, dubbeltryck eller knapparna +/−
- trycka på globen för att välja latitud och longitud
- se vald position markerad med ett tydligt kryss
- använda telefonens aktuella position
- välja datum med kalender eller föregående/nästa dag
- se soluppgång, solnedgång, dagslängd och solmiddag
- få lokal IANA-tidszon och sommartid automatiskt för vald koordinat och valt datum
- korrigera tidszonen manuellt i steg om 30 minuter vid behov

## Testa lokalt

Appen kan öppnas direkt genom att dubbelklicka på `index.html`. För full PWA-funktion, positionering och säkrare externa anrop rekommenderas en lokal webbserver:

```bash
python3 -m http.server 8080
```

Öppna sedan `http://localhost:8080`.

Positionering och installation som PWA kräver HTTPS när appen inte körs på localhost. Mappen kan publiceras direkt med exempelvis GitHub Pages eller Cloudflare Pages.

## Tidszon och sommartid

När en koordinat väljs hämtar appen dess IANA-tidszon via TimeAPI. Därefter beräknas UTC-offset för det valda datumet med webbläsarens inbyggda IANA-data, vilket gör att övergången mellan normal- och sommartid sker automatiskt. Om tidszonsuppslagningen inte är tillgänglig används en longitudbaserad uppskattning som reserv och appen visar detta tydligt.

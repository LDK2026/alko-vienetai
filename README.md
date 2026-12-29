# Alko Vienetai

Alko Vienetai yra paprasta PWA programėlė alkoholio vienetams skaičiuoti ir vartojimo istorijai saugoti naršyklėje.

## Funkcijos

- Gėrimo kiekio, stiprumo ir alkoholio vienetų skaičiavimas.
- Dienos, kalendorinės savaitės, mėnesio ir metų suvestinė.
- Istorijos redagavimas, filtravimas, trynimo atšaukimas, mėgstami gėrimai ir kelių porcijų įvedimas.
- Savaitės, mėnesio ir metų grafikai, palyginimai ir kalendorius su patvirtintomis dienomis be alkoholio.
- JSON kopija ir atkūrimas, CSV eksportas, versijos vietinė atsarginė kopija, tamsi tema.
- Pasirenkamos dienos ir savaitės ribos.
- PWA manifestas, service worker ir offline puslapis.

## Failai

- `index.html` - programėlės struktūra.
- `styles.css` - pilnas programėlės dizainas.
- `app.js` - skaičiavimai, istorija, statistika ir nustatymai.
- `manifest.webmanifest` - PWA konfigūracija.
- `service-worker.js` - cache ir offline veikimas.
- `offline.html` - rodomas, kai puslapis nepasiekiamas be interneto.

## Įkėlimas į GitHub Pages

1. Įkelk šiuos failus į repo šaknį.
2. Palik esamas PNG ikonas `assets/` aplanke ir SVG gėrimų paveikslėlius repo šaknyje.
3. GitHub repo nustatymuose įjunk Pages iš `main` branch ir root aplanko.
4. Po publikavimo atidaryk `https://ldk2026.github.io/alko-vienetai/`.

Duomenys saugomi tik vartotojo naršyklės `localStorage`.

## Saugus atnaujinimas

Neišdiek senos programėlės, nevalyk jos duomenų ir nekeisk svetainės kilmės (origin) ar Android paketo tapatybės. PWA leidimai 1.2.0 ir 1.3.0 nekeičia `alko.entries` ir `alko.settings` raktų, neperskaičiuoja senų įrašų. Prieš pirmą šios versijos keitimą sukuria vietinę kopiją. Nustatymų skiltyje galima išsaugoti JSON failą arba nukopijuoti visą tekstą; Android WebView gali nepalaikyti failų atsisiuntimo, todėl patikrink failą arba išsaugok tekstinę kopiją. Seną APK palik įdiegtą. Atskirame įrenginyje duomenys automatiškai nesinchronizuojami.

Testai: `node tests/data-safety.test.js` ir `node tests/stats-calendar.test.js`.

## 1.3 naujovės

- Metinė analizė, ankstesnių metų palyginimas ir 30/90/365 dienų grafikai. Neužregistruotos dienos neskaičiuojamos kaip patvirtintos dienos be alkoholio.
- Savaitės ir mėnesio asmeniniai tikslai, neprivalomas vietinis priminimas (veikiant programėlei) ir kasdienis kalendoriaus `.ics` priminimas uždarytai programėlei.
- PDF ataskaitos generuojamos vietoje. Galimi PDF, spausdinimas arba tekstinė suvestinė.
- JSON kopija su SHA-256 ir įrašų skaičiumi; importo peržiūra ir patvirtinimas. Jeigu Android WebView nepalaiko failo atsisiuntimo, išsaugok visą kopijos tekstą privačiai. Išsaugotą failą patikrink prieš perkeldamas duomenis.
- Nėra paskyros, nuotolinio sinchronizavimo ar kitų duomenų perdavimo serveriui. Kopija prieš atnaujinimą yra įrenginio saugykloje, ne nepriklausomoje debesies kopijoje.

Testai: `for f in tests/*.test.js; do node "$f" || exit; done`.

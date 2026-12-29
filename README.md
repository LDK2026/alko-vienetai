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

Neišdiek senos programėlės, nevalyk jos duomenų ir nekeisk svetainės kilmės (origin) ar Android paketo tapatybės. PWA leidimas 1.2.0 nekeičia `alko.entries` ir `alko.settings` raktų, neperskaičiuoja senų įrašų. Prieš pirmą šios versijos keitimą sukuria vietinę kopiją. Nustatymų skiltyje galima išsaugoti JSON failą arba nukopijuoti visą tekstą; Android WebView gali nepalaikyti failų atsisiuntimo, todėl patikrink failą arba išsaugok tekstinę kopiją. Seną APK palik įdiegtą. Atskirame įrenginyje duomenys automatiškai nesinchronizuojami.

Testai: `node tests/data-safety.test.js` ir `node tests/stats-calendar.test.js`.

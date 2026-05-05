# DunapartWeb publikus feltoltes

Ez a projekt kulon iPhone/PWA webapp. Az Android/Expo projektet nem kell feltolteni es nem kell modositani.

## Production build

```powershell
cd "C:\Users\horva\Documents\DunapartWeb"
npm run build
npm run preview
```

A build kimenete:

```text
C:\Users\horva\Documents\DunapartWeb\dist
```

## Vercel

1. Hozz letre egy uj projektet a Vercel feluleten.
2. Projekt mappa: `DunapartWeb`.
3. Framework preset: `Other`.
4. Build command: `npm run build`.
5. Output directory: `dist`.
6. Deploy.

A `vercel.json` mar be van allitva a PWA es az egyoldalas navigacio miatt.

## Netlify

1. Hozz letre uj site-ot Netlifyon.
2. Projekt mappa: `DunapartWeb`.
3. Build command: `npm run build`.
4. Publish directory: `dist`.
5. Deploy.

A `netlify.toml` tartalmazza a szukseges redirecteket es PWA fejleceket.

## GitHub Pages

1. Futtasd:

```powershell
cd "C:\Users\horva\Documents\DunapartWeb"
npm run build
```

2. A `dist` mappa tartalmat toltsd fel a GitHub Pages branchre vagy a Pages publish mappaba.
3. A build automatikusan letrehoz egy `.nojekyll` fajlt, hogy a GitHub Pages ne kezelje Jekyll oldalkent.

## iPhone telepites

Publikus linken Safari-ban:

1. Megosztas ikon.
2. Hozzaadas a fokepernyohoz.
3. Hozzaadas.

Ha a webapp mar fokepernyorol indul PWA-kent, az app automatikusan elrejti az iPhone telepitesi kartyaikat es figyelmezteteseket.

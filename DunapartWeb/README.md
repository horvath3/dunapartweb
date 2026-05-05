# DunapartWeb

Külön iPhone-os PWA webapp a Dunapart projekthez.

Ez a mappa önálló projekt:

```text
C:\Users\horva\Documents\DunapartWeb
```

Nem módosítja az Android/Expo APK projektet és nem használja a `DunapartApp` build mappát.

## Helyi futtatás

```powershell
cd "C:\Users\horva\Documents\DunapartWeb"
npm run start
```

Ezután nyisd meg:

```text
http://localhost:4173
```

Telefonról ugyanazon a hálózaton:

```text
http://192.168.1.77:4173
```

## Production build

```powershell
cd "C:\Users\horva\Documents\DunapartWeb"
npm run build
npm run preview
```

A publikálható kimenet:

```text
C:\Users\horva\Documents\DunapartWeb\dist
```

## Publikus deploy

Részletes útmutató:

```text
C:\Users\horva\Documents\DunapartWeb\docs\deploy-utmutato.md
```

Központi backend útmutató:

```text
C:\Users\horva\Documents\DunapartWeb\docs\backend-utmutato.md
```

Röviden:

- Vercel: build command `npm run build`, output directory `dist`
- Netlify: build command `npm run build`, publish directory `dist`
- GitHub Pages: futtasd az `npm run build` parancsot, majd a `dist` tartalmát publikáld

## Központi szinkron backend

Helyi teszt:

```powershell
cd "C:\Users\horva\Documents\DunapartWeb"
$env:ADMIN_PASSWORD="sajat-admin-jelszo"
npm run backend
```

Publikus működéshez a `backend` mappát külön Node.js hostra kell feltenni, például Renderre vagy Railwayre. A kapott publikus backend URL-t egyszer be kell állítani a webapp `data.js` fájljában vagy az admin panelen.

## iPhone telepítés

Publikus linken Safari-ban:

1. Megosztás ikon
2. Hozzáadás a főképernyőhöz
3. Hozzáadás

Ha a webapp már főképernyőről, telepített PWA-ként fut, automatikusan elrejti az iPhone telepítési útmutatót és az összes telepítésre buzdító kártyát.

## PWA elemek

- `manifest.webmanifest`
- `sw.js` offline cache
- `apple-touch-icon`
- Liquid Glass mobil UI
- lebegő üveg alsó menü
- admin felület lokális tartalomszerkesztéssel
- programtámogatás localStorage mentéssel
- backend értesítés küldés előkészítve

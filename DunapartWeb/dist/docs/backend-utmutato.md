# DunapartWeb kozponti backend

Ez kell ahhoz, hogy az adminbol kuldott ertesites minden felhasznalonal megjelenjen, es ne kelljen mindig ujra feltolteni a Netlify fajlokat.

## Helyi inditas

```powershell
cd "C:\Users\horva\Documents\DunapartWeb\backend"
$env:ADMIN_PASSWORD="ide-irj-egy-sajat-jelszot"
npm run start
```

Teszt:

```text
http://localhost:4000/health
```

## Publikus mukodes

A Netlify Drop csak statikus weboldalt futtat. Kozponti szinkronhoz a `backend` mappat kulon kell feltolteni egy Node.js hostra:

- Render
- Railway
- VPS
- sajat szerver

## Render beallitas

1. Uj Web Service.
2. Root directory: `backend`.
3. Start command: `npm run start`.
4. Environment variable:
   - `ADMIN_PASSWORD`: sajat admin jelszo.
5. Deploy utan kapsz egy URL-t, pelda:

```text
https://dunapart-sync.onrender.com
```

Ezt az URL-t kell beallitani a webapp admin panelen a `Kozponti backend URL` mezoben.

## Endpointok

- `GET /health`
- `GET /api/state`
- `GET /api/notifications`
- `POST /api/notifications`
- `POST /api/content`
- `POST /api/support`

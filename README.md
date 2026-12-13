# SportsFix

The Champions League 5.0 (Medicaps University) ke 18 games ke fixtures banao, live score daalo, points table, bracket aur athletics/gym ranking dekho. Ek ground ek time pe do matches ko nahi milta.

Scoring rules `shared/sports.js` mein hain. Apne sports committee ke rules se match kar lena.

**Stack:** React (Vite), Node + Express, MongoDB (Mongoose), JWT, Vercel

## Chalane ke steps

Node 20.19+ chahiye.

```bash
npm run setup
cp server/.env.example server/.env    # ADMIN_PASSWORD aur JWT_SECRET badlo
npm run dev                           # http://localhost:5173
```

`MONGODB_URI` khali rakhoge to data `server/data/db.json` mein save hoga. MongoDB use karne ke liye apna local ya Atlas URI daalo.

Production: `npm run build` phir `npm start` (ek hi server, port 4000).
### Vercel pe deploy
1. MongoDB Atlas pe free cluster banao, connection string lo
2. GitHub pe push karo, Vercel mein repo import karo (Root Directory: project root)
3. Environment variables: `MONGODB_URI`, `ADMIN_PASSWORD`, `JWT_SECRET`

Viewers ko score har 5 second mein refresh hota hai.

Tests: `npm test`

## Folder structure

- `shared/sports.js` — 18 games aur unke scoring rules
- `server/src/logic.js` — fixtures, scheduling, points table, NRR
- `server/src/app.js` — REST API aur validation
- `server/src/store.js` — MongoDB / JSON file
- `client/src/pages` — screens, `client/src/Match.jsx` — score card

## API

| Method | Route | Login |
|---|---|---|
| POST | `/api/login` | |
| GET | `/api/tournaments`, `/api/tournaments/:id` | |
| POST | `/api/tournaments` | admin |
| DELETE | `/api/tournaments/:id` | admin |
| PUT | `/api/tournaments/:id/matches/:mid/score` | admin |
| PATCH | `/api/tournaments/:id/matches/:mid` | admin |

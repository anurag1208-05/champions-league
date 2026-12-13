// Vercel serverless entry: saari /api requests yahin aati hain
import { createApp } from '../server/src/app.js';
import { mongoStore } from '../server/src/store.js';

let ready;

export default async function handler(req, res) {
  const { ADMIN_PASSWORD, JWT_SECRET, MONGODB_URI } = process.env;
  try {
    if (!ADMIN_PASSWORD || !JWT_SECRET || !MONGODB_URI) throw new Error('Vercel env variables set nahi hain');
    ready ||= mongoStore(MONGODB_URI).then((store) => createApp({ store, password: ADMIN_PASSWORD, secret: JWT_SECRET }));
    (await ready)(req, res);
  } catch (e) {
    ready = undefined; // agli request pe dobara try
    console.error(e);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Server setup error. Vercel logs check karo' }));
  }
}

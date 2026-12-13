import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { mongoStore, fileStore } from './store.js';

const { PORT = 4000, ADMIN_PASSWORD, JWT_SECRET, MONGODB_URI } = process.env;
if (!ADMIN_PASSWORD || !JWT_SECRET) {
  console.error('server/.env banao (.env.example copy karo) aur ADMIN_PASSWORD, JWT_SECRET set karo');
  process.exit(1);
}
const store = MONGODB_URI
  ? await mongoStore(MONGODB_URI)
  : await fileStore(fileURLToPath(new URL('../data/db.json', import.meta.url)));

createApp({ store, password: ADMIN_PASSWORD, secret: JWT_SECRET })
  .listen(PORT, () => console.log(`API http://localhost:${PORT}  (${MONGODB_URI ? 'MongoDB' : 'JSON file'})`));

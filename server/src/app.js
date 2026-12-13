import express from 'express';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';
import { randomUUID, timingSafeEqual, createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as L from './logic.js';
import { sportOf, CATEGORIES } from '../../shared/sports.js';

const fail = (status, message) => Object.assign(new Error(message), { status });
const need = (ok, message) => { if (!ok) throw fail(400, message); };
const hash = (s) => createHash('sha256').update(String(s)).digest();
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d);
const isTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const clean = (list, max) => (Array.isArray(list) ? [...new Set(list.map((x) => String(x).trim().slice(0, max)).filter(Boolean))] : []);

// players[i] = team i ke players ke naam
const cleanPlayers = (list) => (Array.isArray(list) ? list.slice(0, 30).map((x) => String(x).trim().slice(0, 40)).filter(Boolean) : []);

const cleanInfo = (v) => String(v || '').trim().slice(0, 1000);

// Ground slots taken by every other match in the university
const bookings = (all, skipMatch) => new Set(all.flatMap((t) => t.matches)
  .filter((m) => m.id !== skipMatch).map((m) => L.slotKey(m.date, m.time, m.ground)));

function newTournament(body = {}, booked) {
  const { start } = body;
  const sport = sportOf(body.sport);
  need(sport, 'Sport galat hai');
  const format = sport.kind === 'event' ? 'event' : body.format;
  const category = CATEGORIES.includes(body.category) ? body.category : 'Open';
  const name = String(body.name || '').trim().slice(0, 80);
  const teams = clean(body.teams, 40), grounds = clean(body.grounds, 40).slice(0, 10), times = clean(body.times, 5).sort();
  const overs = Number(body.overs || sport.overs || 20);
  need(name, 'Tournament ka naam daalo');
  need(['league', 'knockout', 'event'].includes(format) && (format === 'event') === (sport.kind === 'event'), 'Format galat hai');
  need(teams.length >= 2 && teams.length <= 64, '2 se 64 alag teams ya players daalo');
  need(new Set(teams.map((t) => t.toLowerCase())).size === teams.length, 'Team ke naam alag rakho');
  need(isDate(start), 'Start date daalo');
  need(times.length && times.every(isTime), 'Times 10:00, 14:00 jaise likho');
  need(grounds.length, 'Kam se kam ek ground daalo');
  need(Number.isInteger(overs) && overs >= 1 && overs <= 50, 'Overs 1 se 50 ke beech');
  const raw = format === 'league' ? L.league(teams.length)
    : format === 'knockout' ? L.knockout(teams.length)
    : [{ id: randomUUID().slice(0, 8), round: 1, a: null, b: null }];
  const matches = L.schedule(raw, { start, times, grounds, format, booked }).map((m) => ({ ...m, result: null }));
  return { id: randomUUID().slice(0, 8), name, sport: sport.key, category, format, overs, teams, matches,
    lowerWins: format === 'event' && Boolean(body.lowerWins), info: cleanInfo(body.info),
    players: teams.map((team) => cleanPlayers(body.players?.[body.teams.findIndex((x) => String(x).trim().slice(0, 40) === team)])), createdAt: Date.now() };
}

function parseResult(t, body = {}) {
  const status = body.status === 'live' ? 'live' : 'final';
  const sport = sportOf(t.sport);
  const detail = String(body.detail || '').trim().slice(0, 80);
  if (t.format === 'event') {
    need(Array.isArray(body.marks) && body.marks.length === t.teams.length, 'Marks galat hain');
    const marks = body.marks.map((v) => (v === '' || v === null ? null : Number(v)));
    need(marks.every((v) => v === null || (Number.isFinite(v) && v >= 0)), 'Mark number hona chahiye');
    need(marks.some((v) => v !== null), 'Kam se kam ek result bharo');
    return { status, marks, detail };
  }
  const side = (s = {}) => {
    const score = Number(s.score);
    const valid = sport.kind === 'chess' ? [0, 0.5, 1].includes(score) : Number.isInteger(score) && score >= 0 && score <= 10000;
    need(s.score !== '' && s.score != null && valid, 'Dono score bharo');
    if (sport.kind !== 'runs') return { score };
    const b = L.balls(s.overs);
    need(b >= (status === 'final' ? 1 : 0) && b <= t.overs * 6, `Overs ${t.overs} tak, jaise 18.4`);
    const out = { score, overs: String(s.overs), allOut: Boolean(s.allOut) };
    if (s.wickets !== undefined && s.wickets !== '' && s.wickets !== null) {
      const wickets = Number(s.wickets);
      need(Number.isInteger(wickets) && wickets >= 0 && wickets <= 10, 'Wickets 0 se 10 ke beech');
      Object.assign(out, { wickets, allOut: out.allOut || wickets === 10 });
    }
    return out;
  };
  const result = { status, detail, a: side(body.a), b: side(body.b), winner: ['a', 'b'].includes(body.winner) ? body.winner : null };
  if (sport.kind === 'chess') need(result.a.score + result.b.score === 1, 'Chess result galat hai');
  const tied = status === 'final' && result.a.score === result.b.score;
  if (tied && t.format === 'knockout') need(result.winner, 'Tie hai, winner chuno');
  if (tied && t.format === 'league') need(sport.draws, `${sport.name} mein match tie nahi ho sakta`);
  return result;
}

export function createApp({ store, password, secret }) {
  const app = express();
  app.set('trust proxy', 1); // Vercel / Render ke peeche sahi IP
  app.use(express.json({ limit: '200kb' }));

  const admin = (req, res, next) => {
    try { jwt.verify((req.headers.authorization || '').replace('Bearer ', ''), secret); next(); }
    catch { next(fail(401, 'Admin login karo')); }
  };
  const load = async (req) => {
    const t = await store.get(req.params.id);
    if (!t) throw fail(404, 'Tournament nahi mila');
    return t;
  };
  const loadMatch = (t, req) => {
    const m = L.find(t, req.params.mid);
    if (!m) throw fail(404, 'Match nahi mila');
    return m;
  };
  // Public schedule sab viewers baar baar maangte hain, isliye 3 second cache
  let cache = null;
  const saved = async (t, res) => { await store.save(t); cache = null; res.json(L.view(t)); };

  app.post('/api/login', rateLimit({ windowMs: 60_000, limit: 10, message: { error: 'Bahut baar try kiya, 1 minute ruko' } }), (req, res) => {
    if (!timingSafeEqual(hash(req.body?.password ?? ''), hash(password))) throw fail(401, 'Password galat hai');
    res.json({ token: jwt.sign({ role: 'admin' }, secret, { expiresIn: '12h' }) });
  });

  app.get('/api/matches', async (req, res) => {
    if (!cache || Date.now() - cache.at > 3000) cache = { at: Date.now(), data: L.allMatches(await store.list()) };
    res.json(cache.data);
  });
  app.patch('/api/tournaments/:id', admin, async (req, res) => {
    const t = await load(req);
    if (req.body?.info !== undefined) t.info = cleanInfo(req.body.info);
    if (req.body?.players !== undefined) t.players = t.teams.map((_, i) => cleanPlayers(req.body.players[i]));
    await saved(t, res);
  });
  app.get('/api/tournaments', async (req, res) => {
    res.json((await store.list()).map((t) => ({
      id: t.id, name: t.name, sport: t.sport, category: t.category, format: t.format, teams: t.teams.length,
      total: t.matches.length,
      done: t.matches.filter((m) => m.result?.status === 'final').length,
      live: t.matches.filter((m) => m.result?.status === 'live').length,
    })));
  });
  app.get('/api/tournaments/:id', async (req, res) => res.json(L.view(await load(req))));
  app.post('/api/tournaments', admin, async (req, res) => saved(newTournament(req.body, bookings(await store.list())), res.status(201)));
  app.delete('/api/tournaments/:id', admin, async (req, res) => {
    if (!(await store.remove(req.params.id))) throw fail(404, 'Tournament nahi mila');
    cache = null;
    res.status(204).end();
  });

  app.put('/api/tournaments/:id/matches/:mid/score', admin, async (req, res) => {
    const t = await load(req), m = loadMatch(t, req);
    need(t.format === 'event' || (L.teamOf(t, m, 'a') !== null && L.teamOf(t, m, 'b') !== null), 'Pehle pichhle match ka result daalo');
    const before = L.winnerOf(t, m);
    m.result = parseResult(t, req.body);
    // Winner badla to aage ke rounds ke score hata do
    if (t.format === 'knockout' && before !== L.winnerOf(t, m)) L.clearAfter(t, m.id);
    await saved(t, res);
  });

  app.patch('/api/tournaments/:id/matches/:mid', admin, async (req, res) => {
    const t = await load(req), m = loadMatch(t, req);
    const { date, time } = req.body || {};
    const ground = String(req.body?.ground || '').trim().slice(0, 40);
    need(isDate(date) && isTime(time) && ground, 'Date, time aur ground teeno daalo');
    const others = t.matches.filter((x) => x.id !== m.id);
    need(!bookings(await store.list(), m.id).has(L.slotKey(date, time, ground)), 'Us time pe ground booked hai');
    const mine = [m.a, m.b].filter((x) => x !== null);
    need(!others.some((x) => x.date === date && (mine.includes(x.a) || mine.includes(x.b))), 'Is team ka us din already match hai');
    const feeds = (x, y) => y.fromA === x.id || y.fromB === x.id;
    need(!others.some((x) => (feeds(x, m) && x.date >= date) || (feeds(m, x) && x.date <= date)), 'Knockout round ka order bigad raha hai');
    Object.assign(m, { date, time, ground });
    await saved(t, res);
  });

  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  const dist = fileURLToPath(new URL('../../client/dist', import.meta.url));
  if (existsSync(dist)) {
    app.use(express.static(dist));
    app.get('/{*path}', (req, res) => res.sendFile('index.html', { root: dist }));
  }

  app.use((err, req, res, next) => {
    const status = err.status || 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Server error' : err.message });
  });
  return app;
}

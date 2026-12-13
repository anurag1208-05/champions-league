import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { fileStore } from '../src/store.js';
import { league, knockout, schedule } from '../src/logic.js';

test('schedules: right match count, no clashes, knockout order', () => {
  for (let n = 2; n <= 32; n++) {
    const opts = { start: '2026-12-30', times: ['10:00', '14:00'], grounds: ['A', 'B'] };
    const l = schedule(league(n), { ...opts, format: 'league' });
    const k = schedule(knockout(n), { ...opts, format: 'knockout' });
    assert.equal(l.length, (n * (n - 1)) / 2);
    assert.equal(k.length, n - 1);
    const seen = new Set();
    for (const m of l) for (const team of [m.a, m.b]) {
      assert.ok(!seen.has(`${m.date} ${team}`));
      seen.add(`${m.date} ${team}`);
    }
    for (const m of k) for (const f of [m.fromA, m.fromB]) if (f) assert.ok(k.find((x) => x.id === f).date < m.date);
  }
});

test('API: auth, create, score, table, knockout winner, reschedule', async (t) => {
  const store = await fileStore(join(await mkdtemp(join(tmpdir(), 'sf-')), 'db.json'));
  const server = createApp({ store, password: 'pw', secret: 's' }).listen(0);
  t.after(() => server.close());
  const base = `http://localhost:${server.address().port}/api`;
  let token;
  const call = async (method, url, body) => {
    const res = await fetch(base + url, { method, body: body && JSON.stringify(body),
      headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) } });
    return { status: res.status, body: res.status === 204 ? null : await res.json() };
  };
  const input = { name: 'Cup', sport: 'cricket', format: 'league', overs: 20, teams: ['A', 'B', 'C'], start: '2026-12-20', times: ['10:00'], grounds: ['G1'] };

  assert.equal((await call('POST', '/tournaments', input)).status, 401);
  assert.equal((await call('POST', '/login', { password: 'no' })).status, 401);
  token = (await call('POST', '/login', { password: 'pw' })).body.token;
  assert.equal((await call('POST', '/tournaments', { ...input, teams: ['A'] })).status, 400);

  const cup = (await call('POST', '/tournaments', input)).body;
  assert.equal(cup.matches.length, 3);
  const url = `/tournaments/${cup.id}/matches/${cup.matches[0].id}`;
  const score = { status: 'live', a: { score: 160, overs: '20' }, b: { score: 120, overs: '18.2', allOut: true } };
  assert.equal((await call('PUT', `${url}/score`, score)).body.table[0].points, 0); // live match table mein nahi
  const after = (await call('PUT', `${url}/score`, { ...score, status: 'final' })).body;
  assert.equal(after.table[0].points, 2);
  assert.equal(after.table[0].diff, 2);
  assert.equal((await call('PUT', `${url}/score`, { ...score, a: { score: 1, overs: '20.1' } })).status, 400);

  const second = cup.matches[1];
  assert.equal((await call('PATCH', url, { date: second.date, time: second.time, ground: second.ground })).status, 400);
  assert.equal((await call('PATCH', url, { date: '2027-01-05', time: '16:00', ground: 'G1' })).status, 200);

  const ko = (await call('POST', '/tournaments', { ...input, sport: 'football', format: 'knockout', teams: ['A', 'B', 'C', 'D'] })).body;
  const put = (m, a, b, winner) => call('PUT', `/tournaments/${ko.id}/matches/${m.id}/score`, { a: { score: a }, b: { score: b }, winner });
  const [s1, s2, final] = ko.matches;
  assert.equal((await put(final, 1, 0)).status, 400);
  assert.equal((await put(s1, 1, 1)).status, 400);
  await put(s1, 1, 1, 'a');
  await put(s2, 0, 2);
  assert.ok((await put(final, 3, 1)).body.champion);
  assert.equal((await put(s1, 0, 1)).body.champion, null); // winner badla, final reset

  // same ground + time kisi aur game ko nahi milta
  const make = async (extra) => (await call('POST', '/tournaments', { ...input, ...extra })).body;
  const chess = await make({ sport: 'chess' });
  const slots = (await Promise.all((await call('GET', '/tournaments')).body.map((x) => call('GET', `/tournaments/${x.id}`))))
    .flatMap((r) => r.body.matches.map((m) => `${m.date} ${m.time} ${m.ground}`));
  assert.equal(new Set(slots).size, slots.length);

  const draw = await call('PUT', `/tournaments/${chess.id}/matches/${chess.matches[0].id}/score`, { a: { score: 0.5 }, b: { score: 0.5 } });
  assert.equal(draw.body.table[0].points, 0.5);
  const tt = await make({ sport: 'table-tennis' });
  assert.equal((await call('PUT', `/tournaments/${tt.id}/matches/${tt.matches[0].id}/score`, { a: { score: 1 }, b: { score: 1 } })).status, 400);

  const run = await make({ sport: 'athletics', lowerWins: true });
  const res = await call('PUT', `/tournaments/${run.id}/matches/${run.matches[0].id}/score`, { marks: [12.4, 11.9, ''] });
  assert.equal(res.body.champion, 'B');
  assert.deepEqual(res.body.table.map((r) => r.rank), [1, 2, null]);

  const feed = (await call('GET', '/matches')).body;
  assert.ok(feed.some((m) => m.stage === 'Final' && m.tournamentId === ko.id));
  assert.equal((await call('PATCH', `/tournaments/${ko.id}`, { info: 'Report 30 min pehle' })).body.info, 'Report 30 min pehle');

  const withPlayers = await make({ name: 'P', teams: ['X', 'Y'], players: [['Aman', 'Dev'], ['Ravi']] });
  assert.deepEqual(withPlayers.players, [['Aman', 'Dev'], ['Ravi']]);
  const wk = `/tournaments/${withPlayers.id}/matches/${withPlayers.matches[0].id}/score`;
  const sc = (w) => ({ a: { score: 90, overs: '20', wickets: w }, b: { score: 80, overs: '20', wickets: 4 } });
  assert.equal((await call('PUT', wk, sc(11))).status, 400);
  assert.equal((await call('PUT', wk, sc(10))).body.matches[0].result.a.allOut, true);
  assert.deepEqual((await call('PATCH', `/tournaments/${withPlayers.id}`, { players: [['Neha'], []] })).body.players, [['Neha'], []]);

  assert.equal((await call('DELETE', `/tournaments/${ko.id}`)).status, 204);
  assert.equal((await call('GET', `/tournaments/${ko.id}`)).status, 404);
});

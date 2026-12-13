// Pure fixture + scoring logic (no Express, no database)
import { randomUUID } from 'node:crypto';
import { sportOf } from '../../shared/sports.js';
import { roundName } from '../../shared/format.js';
const id = () => randomUUID().slice(0, 8);

// Round robin (circle method). null = bye
export function league(n) {
  const a = [...Array(n).keys()];
  if (n % 2) a.push(null);
  const out = [];
  for (let round = 1; round < a.length; round++) {
    for (let i = 0; i < a.length / 2; i++) {
      const x = a[i], y = a[a.length - 1 - i];
      if (x !== null && y !== null) out.push({ id: id(), round, a: x, b: y });
    }
    a.splice(1, 0, a.pop());
  }
  return out;
}

// Seeded bracket; top teams in the list get the byes
export function knockout(n) {
  let size = 1;
  while (size < n) size *= 2;
  let seeds = [1];
  while (seeds.length < size) {
    const len = seeds.length * 2;
    seeds = seeds.flatMap((s) => [s, len + 1 - s]);
  }
  let slots = seeds.map((s) => (s <= n ? { team: s - 1 } : null));
  const out = [];
  for (let round = 1; slots.length > 1; round++) {
    const next = [];
    for (let i = 0; i < slots.length; i += 2) {
      const p = slots[i], q = slots[i + 1];
      if (!p || !q) { next.push(p || q); continue; }
      const m = { id: id(), round, a: p.team ?? null, b: q.team ?? null, fromA: p.from ?? null, fromB: q.from ?? null };
      out.push(m);
      next.push({ from: m.id });
    }
    slots = next;
  }
  return out;
}

const nextDay = (d) => new Date(Date.parse(d) + 86400000).toISOString().slice(0, 10);

export const slotKey = (date, time, ground) => `${date} ${time} ${ground.toLowerCase()}`;

// One match per team per day; knockout order; skips grounds already booked by other games
export function schedule(matches, { start, times, grounds, format, booked = new Set() }) {
  let pending = [...matches];
  const done = new Set();
  for (let day = start; pending.length; day = nextDay(day)) {
    const busy = new Set(), today = [];
    const slots = times.flatMap((time) => grounds.map((ground) => ({ time, ground })))
      .filter((s) => !booked.has(slotKey(day, s.time, s.ground)));
    const open = Math.min(...pending.map((m) => m.round));
    for (const m of pending) {
      if (!slots.length) break;
      if (format === 'knockout' && [m.fromA, m.fromB].some((f) => f && !done.has(f))) continue;
      if (format === 'league' && m.round > open + 1) continue;
      if ((m.a !== null && busy.has(m.a)) || (m.b !== null && busy.has(m.b))) continue;
      Object.assign(m, slots.shift(), { date: day });
      today.push(m);
      busy.add(m.a).add(m.b);
    }
    today.forEach((m) => done.add(m.id));
    pending = pending.filter((m) => !done.has(m.id));
  }
  return matches.sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time));
}

export const find = (t, mid) => t.matches.find((m) => m.id === mid);

export function teamOf(t, m, side) {
  const from = side === 'a' ? m.fromA : m.fromB;
  return from ? winnerOf(t, find(t, from)) : m[side];
}

export function winnerOf(t, m) {
  const r = m.result;
  if (!r || r.status !== 'final') return null;
  const side = r.a.score > r.b.score ? 'a' : r.b.score > r.a.score ? 'b' : r.winner;
  return side ? teamOf(t, m, side) : null;
}

export function clearAfter(t, mid) {
  for (const m of t.matches.filter((x) => x.fromA === mid || x.fromB === mid)) {
    m.result = null;
    clearAfter(t, m.id);
  }
}

// "18.4" overs -> 112 balls
export function balls(overs) {
  const m = /^(\d+)(?:\.([0-5]))?$/.exec(String(overs));
  return m ? m[1] * 6 + Number(m[2] || 0) : NaN;
}

export function pointsTable(t) {
  const sport = sportOf(t.sport);
  const cricket = sport.kind === 'runs';
  const [win, draw, loss] = sport.points;
  const rows = t.teams.map((team) => ({ team, played: 0, won: 0, tied: 0, lost: 0, for: 0, against: 0, faced: 0, bowled: 0, points: 0 }));
  for (const m of t.matches) {
    const r = m.result;
    if (!r || r.status !== 'final') continue;
    for (const [me, them] of [['a', 'b'], ['b', 'a']]) {
      const row = rows[m[me]], mine = r[me], other = r[them];
      row.played++;
      row.for += mine.score;
      row.against += other.score;
      if (mine.score > other.score) { row.won++; row.points += win; }
      else if (mine.score < other.score) { row.lost++; row.points += loss; }
      else { row.tied++; row.points += draw; }
      if (cricket) {
        // All out counts as the full quota of overs for NRR
        row.faced += mine.allOut ? t.overs * 6 : balls(mine.overs);
        row.bowled += other.allOut ? t.overs * 6 : balls(other.overs);
      }
    }
  }
  for (const r of rows) {
    r.diff = cricket ? (r.played ? Number(((r.for / r.faced - r.against / r.bowled) * 6).toFixed(3)) : 0) : r.for - r.against;
  }
  return rows.sort((x, y) => y.points - x.points || y.diff - x.diff || y.for - x.for);
}

// Athletics / gym: rank by mark; equal marks share a rank
export function ranking(t) {
  const marks = t.matches[0].result?.marks || [];
  const rows = t.teams.map((team, i) => ({ team, mark: marks[i] ?? null }));
  rows.sort((x, y) => (x.mark === null) - (y.mark === null) || (t.lowerWins ? x.mark - y.mark : y.mark - x.mark));
  return rows.map((r) => ({ ...r, rank: r.mark === null ? null : rows.findIndex((x) => x.mark === r.mark) + 1 }));
}

// What the frontend receives
export function view(t) {
  const base = { id: t.id, name: t.name, sport: t.sport, category: t.category, format: t.format, overs: t.overs, teams: t.teams, info: t.info || '', players: t.teams.map((_, i) => t.players?.[i] || []) };
  if (t.format === 'event') {
    const [m] = t.matches;
    const table = ranking(t);
    const winners = m.result?.status === 'final' ? table.filter((r) => r.rank === 1).map((r) => r.team) : [];
    return { ...base, lowerWins: t.lowerWins, matches: [{ ...m, number: 1 }], table, champion: winners.join(', ') || null };
  }
  const number = new Map(t.matches.map((m, i) => [m.id, i + 1]));
  const matches = t.matches.map((m) => {
    const side = (s) => {
      const team = teamOf(t, m, s);
      const from = s === 'a' ? m.fromA : m.fromB;
      return { team, name: team === null ? `Winner of match ${number.get(from)}` : t.teams[team] };
    };
    const a = side('a'), b = side('b');
    return { id: m.id, number: number.get(m.id), round: m.round, fromA: m.fromA || null, fromB: m.fromB || null, date: m.date, time: m.time, ground: m.ground,
      a, b, ready: a.team !== null && b.team !== null, result: m.result || null, winner: winnerOf(t, m) };
  });
  const final = t.format === 'knockout' ? matches.reduce((x, y) => (y.round > x.round ? y : x)) : null;
  return { ...base, matches,
    table: t.format === 'league' ? pointsTable(t) : null,
    champion: final && final.winner !== null ? t.teams[final.winner] : null };
}

// Saare games ke matches ek list mein (public schedule ke liye)
export function allMatches(tournaments) {
  return tournaments.flatMap((t) => {
    const v = view(t);
    const last = Math.max(...v.matches.map((m) => m.round));
    return v.matches.map((m) => ({
      id: m.id, tournamentId: t.id, tournament: t.name, sport: t.sport, category: t.category, format: t.format,
      stage: t.format === 'event' ? 'Event' : roundName(t.format, m.round, last),
      playersA: m.a?.team != null ? v.players[m.a.team] : [], playersB: m.b?.team != null ? v.players[m.b.team] : [], date: m.date, time: m.time, ground: m.ground,
      a: m.a?.name ?? null, b: m.b?.name ?? null, participants: t.format === 'event' ? t.teams : null,
      champion: t.format === 'event' ? v.champion : null, result: m.result || null, winner: m.winner ?? null,
      winnerName: m.winner != null ? t.teams[m.winner] : null,
    }));
  }).sort((x, y) => (x.date + x.time).localeCompare(y.date + y.time));
}

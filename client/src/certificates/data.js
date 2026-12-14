// App ke results se certificate list banana, aur CSV padhna
import { sportOf } from '../../../shared/sports.js';

export const COLUMNS = ['Name', 'Game', 'Position', 'Department', 'Year'];

// team index -> 'Winner' | 'Runner Up'. Result adhoora ho to khali
export function placings(t) {
  const places = new Map();
  const done = t.matches.every((m) => m.result?.status === 'final');
  if (t.format === 'knockout') {
    const final = t.matches.reduce((x, y) => (y.round > x.round ? y : x));
    if (final.result?.status === 'final' && final.winner !== null) {
      places.set(final.winner, 'Winner');
      places.set(final.a.team === final.winner ? final.b.team : final.a.team, 'Runner Up');
    }
    return { places, complete: places.size > 0, tie: false };
  }
  if (!done) return { places, complete: false, tie: false };
  // league aur event: table pehle se sorted hai
  const same = (x, y) => (t.format === 'event' ? x.rank === y.rank : x.points === y.points && x.diff === y.diff && x.for === y.for);
  const [first, second, third] = t.table;
  if (same(first, second)) return { places, complete: true, tie: true };
  places.set(t.teams.indexOf(first.team), 'Winner');
  if (second && !(third && same(second, third))) places.set(t.teams.indexOf(second.team), 'Runner Up');
  return { places, complete: true, tie: Boolean(third && same(second, third)) };
}

export function rowsFrom(tournaments) {
  const rows = [], warnings = [];
  for (const t of tournaments) {
    const game = sportOf(t.sport).name;
    const label = `${t.name} (${game}, ${t.category})`;
    const { places, complete, tie } = placings(t);
    if (!complete) warnings.push(`${label}: final result nahi aaya, abhi sab Participation`);
    if (tie) warnings.push(`${label}: position pe tie hai, Position khud bharo`);
    const noNames = [];
    t.teams.forEach((team, i) => {
      const players = t.players?.[i] || [];
      if (!players.length) noNames.push(team);
      // Players hain to team hi department hai; warna entry khud ek player hai
      for (const name of players.length ? players : [team]) {
        rows.push({ name, game, position: places.get(i) || '', department: players.length ? team : '', year: '' });
      }
    });
    if (noNames.length) warnings.push(`${label}: in entries ke player names nahi hain, certificate isi naam se banega: ${noNames.join(', ')}`);
  }
  return { rows, warnings };
}

const quote = (v) => (/[",\n\t]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v);
export const toCsv = (rows) => [COLUMNS.join(','), ...rows.map((r) => COLUMNS.map((c) => quote(r[c.toLowerCase()])).join(','))].join('\n');

// Excel se paste (tab) ya CSV (comma) dono
export function parseList(text) {
  const delimiter = text.split('\n')[0].includes('\t') ? '\t' : ',';
  const table = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (ch === '"' && !cell.trim()) { quoted = true; cell = ''; }
    else if (ch === delimiter) { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); table.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  row.push(cell);
  table.push(row);

  const head = table[0].map((h) => h.replace('﻿', '').trim().toLowerCase());
  const hasHeader = head.includes('name');
  const at = COLUMNS.map((c, i) => (hasHeader ? head.indexOf(c.toLowerCase()) : i));
  return table.slice(hasHeader ? 1 : 0)
    .map((cells) => Object.fromEntries(COLUMNS.map((c, i) => [c.toLowerCase(), (cells[at[i]] || '').trim()])))
    .filter((r) => r.name);
}

// Position se template chunna
export function kindOf(position) {
  const p = position.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (['winner', '1', '1st', 'first'].includes(p)) return 'winner';
  if (['runnerup', 'runner', '2', '2nd', 'second'].includes(p)) return 'runner';
  return 'participation';
}

// Score aur result ka text: screen, table aur PDF sab yahin se lete hain
import { sportOf } from './sports.js';

const num = (v) => (v === 0.5 ? '½' : String(v));

export function scoreText(sportKey, side) {
  if (!side) return '-';
  if (sportOf(sportKey).kind !== 'runs') return num(side.score);
  const wickets = side.wickets != null ? `/${side.wickets}` : '';
  return `${side.score}${wickets} (${side.overs} ov)`;
}

// a, b = team names; winner = 'a' | 'b' | null
export function resultText(sportKey, result, a, b, winner) {
  if (!result) return '';
  if (result.status === 'live') return 'Live';
  if (!winner) return 'Match tied';
  const tieBreak = result.a.score === result.b.score ? ' on tie-breaker' : '';
  return `${winner === 'a' ? a : b} won${tieBreak}`;
}

export const winnerSide = (result) =>
  !result || result.status !== 'final' ? null
    : result.a.score > result.b.score ? 'a' : result.b.score > result.a.score ? 'b' : result.winner;

export const prettyDate = (date) =>
  new Date(date + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

export function roundName(format, round, last) {
  if (format === 'league') return `League round ${round}`;
  return round === last ? 'Final' : round === last - 1 ? 'Semi-final' : round === last - 2 ? 'Quarter-final' : `Round ${round}`;
}

// PDF aur print dono ke liye same tables
import { sportOf } from '../../shared/sports.js';
import { scoreText, resultText, winnerSide, prettyDate, roundName } from '../../shared/format.js';

export function tournamentSections(t) {
  const sport = sportOf(t.sport);
  if (t.format === 'event') {
    const m = t.matches[0];
    return [
      { title: `${prettyDate(m.date)}, ${m.time} at ${m.ground}`, head: ['Rank', 'Name', t.lowerWins ? 'Time' : 'Mark'],
        rows: t.table.map((r) => [r.rank ?? '-', r.team, r.mark ?? '-']) },
    ];
  }
  const last = Math.max(...t.matches.map((m) => m.round));
  const sections = [{
    title: 'Fixtures and results',
    head: ['#', 'Round', 'Date', 'Time', 'Ground', 'Match', 'Score', 'Result'],
    rows: t.matches.map((m) => [
      m.number, roundName(t.format, m.round, last), prettyDate(m.date), m.time, m.ground, `${m.a.name} vs ${m.b.name}`,
      m.result ? `${scoreText(t.sport, m.result.a)} - ${scoreText(t.sport, m.result.b)}` : '-',
      resultText(t.sport, m.result, m.a.name, m.b.name, winnerSide(m.result)) || '-',
    ]),
  }];
  if (t.table) {
    const cricket = sport.kind === 'runs';
    // Har game ka apna hisaab: runs, goals, sets ya points
    const unit = cricket ? 'Runs' : sport.unit;
    sections.push({
      title: 'Points table',
      head: ['#', 'Team', 'P', 'W', cricket ? 'T' : 'D', 'L', `${unit} for`, `${unit} against`, cricket ? 'NRR' : 'Diff', 'Pts'],
      rows: t.table.map((r, i) => [i + 1, r.team, r.played, r.won, r.tied, r.lost, r.for, r.against, cricket ? r.diff.toFixed(3) : r.diff, r.points]),
    });
  }
  if (t.players.some((p) => p.length)) {
    sections.push({ title: 'Players', head: ['Team', 'Players'], rows: t.teams.map((team, i) => [team, t.players[i].join(', ') || '-']) });
  }
  return sections;
}

// Din ke hisaab se saare games
export function daySections(matches) {
  const days = matches.reduce((map, m) => map.set(m.date, [...(map.get(m.date) || []), m]), new Map());
  return [...days].sort(([a], [b]) => a.localeCompare(b)).map(([date, list]) => ({
    title: prettyDate(date),
    head: ['Time', 'Game', 'Round', 'Match', 'Ground', 'Score'],
    rows: list.map((m) => [
      m.time, `${sportOf(m.sport).name}, ${m.category}`, m.stage, m.participants ? m.tournament : `${m.a} vs ${m.b}`, m.ground,
      m.result && !m.participants ? `${scoreText(m.sport, m.result.a)} - ${scoreText(m.sport, m.result.b)}` : m.champion || '-',
    ]),
  }));
}

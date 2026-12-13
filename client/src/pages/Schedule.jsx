import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLive, when } from '../useLive.js';
import { SPORTS, sportOf } from '../../../shared/sports.js';
import { scoreText } from '../../../shared/format.js';
import { daySections } from '../report.js';
import Report, { ExportButtons } from '../Report.jsx';
import { Squads } from '../Match.jsx';

const today = () => new Date().toLocaleDateString('en-CA');

// Public page: har game ka live score, schedule aur result ek jagah
export default function Schedule() {
  const { data, error } = useLive('/matches');
  const [sport, setSport] = useState('');
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('day');
  const [day, setDay] = useState('');
  if (error) return <p className="empty error">{error}</p>;
  if (!data) return <p className="empty">Load ho raha hai…</p>;

  const q = search.trim().toLowerCase();
  const list = data.filter((m) => (!sport || m.sport === sport)
    && (!q || [m.a, m.b, m.tournament, ...(m.participants || []), ...m.playersA, ...m.playersB].some((x) => x?.toLowerCase().includes(q))));
  const status = (m) => m.result?.status;
  const live = list.filter((m) => status(m) === 'live');
  const upcoming = list.filter((m) => !m.result && m.date >= today());
  // Results: naye pehle. Purane match jinka score nahi aaya wo bhi yahin dikhte hain
  const results = list.filter((m) => status(m) === 'final' || (!m.result && m.date < today())).reverse();
  const dates = [...new Set(list.map((m) => m.date))].sort();
  // Chuna hua din, warna aaj, warna agla match wala din
  const picked = dates.includes(day) ? day : dates.find((d) => d >= today()) || dates.at(-1);
  const dayMatches = list.filter((m) => m.date === picked);
  const shown = tab === 'upcoming' ? upcoming : tab === 'results' ? results : [];
  const days = shown.reduce((map, m) => map.set(m.date, [...(map.get(m.date) || []), m]), new Map());

  const sections = daySections(list);
  const title = 'The Champions League 5.0: match schedule';

  return (
    <>
    <Report title={title} sections={sections} />
    <div className="no-print">
      <div className="hero">
        <h1>The Champions League 5.0</h1>
        <p>Fuel the fire, feel the glory</p>
      </div>

      <div className="filters">
        <label>Game
          <select value={sport} onChange={(e) => setSport(e.target.value)}>
            <option value="">All games</option>
            {SPORTS.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}
          </select>
        </label>
        <label>Apni team ya naam dhoondo
          <input type="search" placeholder="CSE, Aman…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
      </div>

      {live.length > 0 && (
        <section>
          <h2 className="day">Live now</h2>
          <div className="matches">{live.map((m) => <Card key={m.id} m={m} />)}</div>
        </section>
      )}

      <div className="chips">
        <button className="chip" aria-pressed={tab === 'day'} onClick={() => setTab('day')}>Day-wise</button>
        <button className="chip" aria-pressed={tab === 'upcoming'} onClick={() => setTab('upcoming')}>Upcoming ({upcoming.length})</button>
        <button className="chip" aria-pressed={tab === 'results'} onClick={() => setTab('results')}>Results ({results.length})</button>
      </div>

      {tab === 'day' && (!picked ? <p className="empty">Abhi koi match nahi hai.</p> : (
        <>
          <div className="actions"><ExportButtons title={title} sections={sections} /></div>
          <div className="chips">
            {dates.map((d) => (
              <button key={d} className="chip" aria-pressed={d === picked} onClick={() => setDay(d)}>{d === today() ? 'Today' : when(d)}</button>
            ))}
          </div>
          <h2 className="day">{when(picked)}: {dayMatches.length} matches</h2>
          <div className="scroll">
            <table className="day-table">
              <thead><tr><th>Time</th><th>Game</th><th>Match</th><th>Ground</th><th>Score</th></tr></thead>
              <tbody>
                {dayMatches.map((m) => (
                  <tr key={m.id}>
                    <td>{m.time}</td>
                    <td>{sportOf(m.sport).name}, {m.category}<br /><small>{m.stage}</small></td>
                    <td><Link to={`/t/${m.tournamentId}`}>{m.participants ? m.tournament : `${m.a} vs ${m.b}`}</Link>
                      {!m.participants && <Squads a={m.a} b={m.b} playersA={m.playersA} playersB={m.playersB} />}</td>
                    <td>{m.ground}</td>
                    <td>{m.participants ? m.champion || '-' : m.result ? `${scoreText(m.sport, m.result.a)} - ${scoreText(m.sport, m.result.b)}` : '-'}
                      {m.result?.status === 'live' && <> <span className="live">Live</span></>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ))}
      {tab !== 'day' && !shown.length && <p className="empty">{tab === 'upcoming' ? 'Koi upcoming match nahi hai.' : 'Abhi koi result nahi aaya.'}</p>}
      {[...days].map(([date, matches]) => (
        <section key={date}>
          <h2 className="day">{date === today() ? 'Today, ' : ''}{when(date)}</h2>
          <div className="matches">{matches.map((m) => <Card key={m.id} m={m} />)}</div>
        </section>
      ))}
    </div>
    </>
  );
}

function Card({ m }) {
  const r = m.result;
  const cricket = sportOf(m.sport).kind === 'runs';
  return (
    <Link to={`/t/${m.tournamentId}`} className={`match ${r?.status === 'live' ? 'is-live' : ''}`}>
      <div className="meta">
        <strong>{sportOf(m.sport).name}, {m.category}</strong>
        <span>{m.stage}</span>
        {r?.status === 'live' && <span className="live">Live</span>}
        {r?.status === 'final' && <span>Full time</span>}
        {!r && m.date < today() && <span>Result aana baaki</span>}
      </div>
      {m.participants ? (
        <div className="side"><span className="name">{m.tournament}</span></div>
      ) : (
        ['a', 'b'].map((s) => (
          <div key={s} className={`side ${m.winnerName && m.winnerName === m[s] ? 'won' : ''}`}>
            <span className="name">{m[s]}</span>
            {cricket && r && <span className="overs">{r[s].overs} ov{r[s].allOut && ', all out'}</span>}
            <span className="digits">{r ? (r[s].score === 0.5 ? '½' : r[s].score) : '–'}{cricket && r?.[s].wickets != null && `/${r[s].wickets}`}</span>
          </div>
        ))
      )}
      {m.participants && <p className="detail">{m.champion ? `Winner: ${m.champion}` : `${m.participants.length} participants`}</p>}
      {r?.detail && <p className="detail">{r.detail}</p>}
      <p className="detail">{m.time} at {m.ground}{!m.participants && `, ${m.tournament}`}</p>
    </Link>
  );
}

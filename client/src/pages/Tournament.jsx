import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useLive, when } from '../useLive.js';
import Match from '../Match.jsx';
import Event from '../Event.jsx';
import { sportOf } from '../../../shared/sports.js';
import { scoreText, resultText, winnerSide, roundName } from '../../../shared/format.js';
import { tournamentSections } from '../report.js';
import Report, { ExportButtons } from '../Report.jsx';

export default function Tournament({ admin = false }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: t, error, setData } = useLive(`/tournaments/${id}`);
  const [tab, setTab] = useState('fixtures');
  const [confirm, setConfirm] = useState(false);
  const [note, setNote] = useState('');
  if (error) return <p className="empty error">{error}</p>;
  if (!t) return <p className="empty">Load ho raha hai…</p>;

  const days = [...t.matches]
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))
    .reduce((map, m) => map.set(m.date, [...(map.get(m.date) || []), m]), new Map());

  async function copy() {
    const what = (m) => (t.format === 'event' ? t.teams.join(', ') : `${m.a.name} vs ${m.b.name}`);
    const text = [`${t.name} (${sportOf(t.sport).name}, ${t.category})`, ...t.matches.map((m) => `${m.number}. ${when(m.date)} ${m.time}, ${m.ground}: ${what(m)}`)].join('\n');
    try { await navigator.clipboard.writeText(text); setNote('Fixtures copied'); }
    catch { setNote('Copy nahi ho paya'); }
  }
  async function remove() {
    if (!confirm) return setConfirm(true);
    try { await api(`/tournaments/${id}`, { method: 'DELETE' }); navigate('/admin'); }
    catch (e) { setNote(e.message); }
  }

  return (
    <>
    <Report title={t.name} subtitle={`${sportOf(t.sport).name}, ${t.category}`} sections={tournamentSections(t)}>
      {t.format === 'knockout' && <><h2>Bracket</h2><Bracket t={t} /></>}
    </Report>
    <div className="no-print">
      <div className="title">
        <div>
          <span className="sport">{sportOf(t.sport).name}, {t.category}</span>
          <h1>{t.name}</h1>
          <p>{t.teams.length} entries, {t.format}{sportOf(t.sport).kind === 'runs' && `, ${t.overs} overs`}</p>
        </div>
        <div className="actions">
          <ExportButtons title={`${t.name} (${sportOf(t.sport).name}, ${t.category})`} sections={tournamentSections(t)} bracket={t.format === 'knockout' ? t : null} />
          <button className="btn" onClick={copy}>Copy fixtures</button>
          {admin && <button className="btn danger" onClick={remove} onBlur={() => setConfirm(false)}>{confirm ? 'Confirm delete' : 'Delete'}</button>}
        </div>
      </div>
      <p className="small" role="status">{note}</p>
      <Info t={t} admin={admin} onSaved={setData} />
      {t.format === 'event' && <Event t={t} admin={admin} onSaved={setData} />}
      {t.champion && <p className="champion">Champion: {t.champion}</p>}
      {t.format !== 'event' && <>
      <div className="chips">
        <button className="chip" aria-pressed={tab === 'fixtures'} onClick={() => setTab('fixtures')}>Fixtures</button>
        <button className="chip" aria-pressed={tab === 'scores'} onClick={() => setTab('scores')}>Score table</button>
        <button className="chip" aria-pressed={tab === 'teams'} onClick={() => setTab('teams')}>Teams and players</button>
        <button className="chip" aria-pressed={tab === 'standing'} onClick={() => setTab('standing')}>{t.table ? 'Points table' : 'Bracket'}</button>
      </div>

      {tab === 'fixtures' && [...days].map(([date, matches]) => (
        <section key={date}>
          <h2 className="day">{when(date)}</h2>
          <div className="matches">
            {matches.map((m) => <Match key={m.id} t={t} match={m} admin={admin} onSaved={setData} />)}
          </div>
        </section>
      ))}
      {tab === 'scores' && <Scores t={t} />}
      {tab === 'teams' && <Teams t={t} admin={admin} onSaved={setData} />}
      {tab === 'standing' && (t.table ? <Table t={t} /> : <Bracket t={t} />)}
      </>}
    </div>
    </>
  );
}

function Info({ t, admin, onSaved }) {
  const [text, setText] = useState(null);
  const [error, setError] = useState('');
  async function save(e) {
    e.preventDefault();
    try { onSaved(await api(`/tournaments/${t.id}`, { method: 'PATCH', body: { info: text } })); setText(null); }
    catch (err) { setError(err.message); }
  }
  if (text !== null) {
    return (
      <form className="panel" onSubmit={save}>
        <label>Details for players<textarea rows="4" maxLength="1000" value={text} onChange={(e) => setText(e.target.value)} /></label>
        {error && <p className="error">{error}</p>}
        <div className="actions"><button className="btn primary">Save details</button><button type="button" className="btn" onClick={() => setText(null)}>Cancel</button></div>
      </form>
    );
  }
  return (
    <>
      {t.info && <p className="info">{t.info}</p>}
      {admin && <button className="btn" onClick={() => setText(t.info)}>{t.info ? 'Edit details' : 'Add details'}</button>}
    </>
  );
}

function Table({ t }) {
  const { head, rows } = tournamentSections(t).find((x) => x.title === 'Points table');
  return <DataTable head={head} rows={rows} />;
}

function Scores({ t }) {
  const last = Math.max(...t.matches.map((m) => m.round));
  const rows = t.matches.map((m) => [
    m.number, roundName(t.format, m.round, last), m.a.name, scoreText(t.sport, m.result?.a), m.b.name,
    scoreText(t.sport, m.result?.b), resultText(t.sport, m.result, m.a.name, m.b.name, winnerSide(m.result)) || 'Not played',
  ]);
  return <DataTable head={['#', 'Round', 'Team A', 'Score', 'Team B', 'Score', 'Result']} rows={rows} />;
}

function DataTable({ head, rows }) {
  return (
    <div className="scroll">
      <table>
        <thead><tr>{head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((row) => <tr key={row[0] + String(row[1])}>{row.map((cell, i) => <td key={i}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function Teams({ t, admin, onSaved }) {
  const [text, setText] = useState(null);
  const [error, setError] = useState('');
  async function save(e, i) {
    e.preventDefault();
    const players = t.players.map((list, j) => (j === i ? text.value.split(',') : list));
    try { onSaved(await api(`/tournaments/${t.id}`, { method: 'PATCH', body: { players } })); setText(null); }
    catch (err) { setError(err.message); }
  }
  return (
    <div className="cards">
      {t.teams.map((team, i) => (
        <section className="card" key={team}>
          <h2>{team}</h2>
          {text?.i === i ? (
            <form onSubmit={(e) => save(e, i)}>
              <label>Player names, comma se<textarea rows="4" value={text.value} onChange={(e) => setText({ i, value: e.target.value })} /></label>
              {error && <p className="error">{error}</p>}
              <div className="actions"><button className="btn primary">Save players</button><button type="button" className="btn" onClick={() => setText(null)}>Cancel</button></div>
            </form>
          ) : (
            <>
              {t.players[i].length ? <ol>{t.players[i].map((name) => <li key={name}>{name}</li>)}</ol> : <p>Names abhi nahi aaye</p>}
              {admin && <button className="btn" onClick={() => setText({ i, value: t.players[i].join(', ') })}>Edit players</button>}
            </>
          )}
        </section>
      ))}
    </div>
  );
}

function Bracket({ t }) {
  const last = Math.max(...t.matches.map((m) => m.round));
  const title = (r) => (r === last ? 'Final' : r === last - 1 ? 'Semi-finals' : r === last - 2 ? 'Quarter-finals' : `Round ${r}`);
  return (
    <div className="scroll">
      <div className="bracket">
        {Array.from({ length: last }, (_, i) => i + 1).map((round) => (
          <div className="column" key={round}>
            <h2>{title(round)}</h2>
            <div className="ties">
              {t.matches.filter((m) => m.round === round).sort((a, b) => a.number - b.number).map((m) => (
                <div className="tie" key={m.id}>
                  {['a', 'b'].map((s) => (
                    <div key={s} className={m.winner !== null && m.winner === m[s].team ? 'won' : ''}>
                      <span>{m[s].name}</span><b>{m.result?.[s].score ?? ''}</b>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

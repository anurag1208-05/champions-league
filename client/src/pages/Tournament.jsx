import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useLive, when } from '../useLive.js';
import Match from '../Match.jsx';
import Event from '../Event.jsx';
import { sportOf } from '../../../shared/sports.js';

export default function Tournament() {
  const { id } = useParams();
  const { token } = useAuth();
  const navigate = useNavigate();
  const { data: t, error, setData } = useLive(`/tournaments/${id}`, id);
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
    try { await api(`/tournaments/${id}`, { method: 'DELETE' }); navigate('/'); }
    catch (e) { setNote(e.message); }
  }

  return (
    <div>
      <div className="title">
        <div>
          <span className="sport">{sportOf(t.sport).name}, {t.category}</span>
          <h1>{t.name}</h1>
          <p>{t.teams.length} entries, {t.format}{sportOf(t.sport).kind === 'runs' && `, ${t.overs} overs`}</p>
        </div>
        <div className="actions">
          <button className="btn" onClick={copy}>Copy fixtures</button>
          {token && <button className="btn danger" onClick={remove} onBlur={() => setConfirm(false)}>{confirm ? 'Confirm delete' : 'Delete'}</button>}
        </div>
      </div>
      <p className="small" role="status">{note}</p>
      {t.format === 'event' && <Event t={t} admin={Boolean(token)} onSaved={setData} />}
      {t.champion && <p className="champion">Champion: {t.champion}</p>}
      {t.format !== 'event' && <>
      <div className="chips">
        <button className="chip" aria-pressed={tab === 'fixtures'} onClick={() => setTab('fixtures')}>Fixtures</button>
        <button className="chip" aria-pressed={tab === 'standing'} onClick={() => setTab('standing')}>{t.table ? 'Points table' : 'Bracket'}</button>
      </div>

      {tab === 'fixtures' && [...days].map(([date, matches]) => (
        <section key={date}>
          <h2 className="day">{when(date)}</h2>
          <div className="matches">
            {matches.map((m) => <Match key={m.id} t={t} match={m} admin={Boolean(token)} onSaved={setData} />)}
          </div>
        </section>
      ))}
      {tab === 'standing' && (t.table ? <Table t={t} /> : <Bracket t={t} />)}
      </>}
    </div>
  );
}

function Table({ t }) {
  const cricket = sportOf(t.sport).kind === 'runs';
  return (
    <div className="scroll">
      <table>
        <thead><tr><th>#</th><th>Team</th><th>P</th><th>W</th><th>{cricket ? 'T' : 'D'}</th><th>L</th><th>{cricket ? 'NRR' : 'Diff'}</th><th>Pts</th></tr></thead>
        <tbody>
          {t.table.map((r, i) => (
            <tr key={r.team}>
              <td>{i + 1}</td><td>{r.team}</td><td>{r.played}</td><td>{r.won}</td><td>{r.tied}</td><td>{r.lost}</td>
              <td>{cricket ? r.diff.toFixed(3) : r.diff}</td><td className="pts">{r.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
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

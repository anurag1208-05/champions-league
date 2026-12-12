import { useState } from 'react';
import { api } from './api.js';
import { when } from './useLive.js';
import { Reschedule } from './Match.jsx';

// Athletics / gym: one event, everyone gets a mark, ranking is automatic
export default function Event({ t, admin, onSaved }) {
  const m = t.matches[0];
  const [mode, setMode] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');

  const open = (next) => {
    setError('');
    setForm(next === 'score' ? t.teams.map((_, i) => m.result?.marks[i] ?? '') : { date: m.date, time: m.time, ground: m.ground });
    setMode(next);
  };
  const send = async (method, path, body) => {
    try { onSaved(await api(`/tournaments/${t.id}/matches/${m.id}${path}`, { method, body })); setMode(null); }
    catch (e) { setError(e.message); }
  };

  return (
    <section>
      <h2 className="day">{when(m.date)}, {m.time} at {m.ground}</h2>
      <p className="small">{t.lowerWins ? 'Sabse kam time jeetega' : 'Sabse zyada mark jeetega'}{m.result?.status === 'live' && ', result abhi chal raha hai'}</p>
      <div className="scroll">
        <table>
          <thead><tr><th>Rank</th><th>Name</th><th>{t.lowerWins ? 'Time' : 'Mark'}</th></tr></thead>
          <tbody>{t.table.map((r) => <tr key={r.team}><td>{r.rank ?? '–'}</td><td>{r.team}</td><td className="pts">{r.mark ?? '–'}</td></tr>)}</tbody>
        </table>
      </div>
      {admin && !mode && (
        <div className="chips">
          <button className="btn primary" onClick={() => open('score')}>Enter results</button>
          {!m.result && <button className="btn" onClick={() => open('time')}>Reschedule</button>}
        </div>
      )}
      {mode === 'score' && (
        <form className="panel" onSubmit={(e) => { e.preventDefault(); send('PUT', '/score', { marks: form, status: e.nativeEvent.submitter.value }); }}>
          <div className="marks">
            {t.teams.map((name, i) => (
              <label key={name} style={{ display: 'contents' }}>{name}
                <input type="number" step="any" min="0" value={form[i]} onChange={(e) => setForm(form.map((v, j) => (j === i ? e.target.value : v)))} />
              </label>
            ))}
          </div>
          <div className="actions">
            <button className="btn amber" value="live">Update live results</button>
            <button className="btn primary" value="final">Save final results</button>
            <button type="button" className="btn" onClick={() => setMode(null)}>Cancel</button>
          </div>
        </form>
      )}
      {mode === 'time' && <Reschedule form={form} setForm={setForm} onSave={() => send('PATCH', '', form)} onCancel={() => setMode(null)} />}
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}

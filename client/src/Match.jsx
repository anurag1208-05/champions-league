import { useState } from 'react';
import { api } from './api.js';
import { sportOf } from '../../shared/sports.js';

const blank = (r) => ({ score: r?.score ?? '', overs: r?.overs ?? '', wickets: r?.wickets ?? '', allOut: r?.allOut ?? false });

export default function Match({ t, match: m, admin, onSaved }) {
  const [mode, setMode] = useState(null); // 'score' | 'time'
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const sport = sportOf(t.sport);
  const cricket = sport.kind === 'runs';
  const chess = sport.kind === 'chess';
  const show = (v) => (v === 0.5 ? '½' : v);
  const status = m.result?.status;

  function open(next) {
    setError('');
    setForm(next === 'score'
      ? { a: blank(m.result?.a), b: blank(m.result?.b), winner: m.result?.winner || '', detail: m.result?.detail || '' }
      : { date: m.date, time: m.time, ground: m.ground });
    setMode(next);
  }
  async function send(method, path, body) {
    try {
      onSaved(await api(`/tournaments/${t.id}/matches/${m.id}${path}`, { method, body }));
      setMode(null);
    } catch (e) { setError(e.message); }
  }
  const setSide = (s, key, value) => setForm({ ...form, [s]: { ...form[s], [key]: value } });

  return (
    <article className={`match ${status === 'live' ? 'is-live' : ''}`}>
      <div className="meta">
        <span>Match {m.number}</span>
        <span>{m.time} at {m.ground}</span>
        {status === 'live' && <span className="live">Live</span>}
        {status === 'final' && <span>Full time</span>}
      </div>

      {['a', 'b'].map((s) => (
        <div key={s} className={`side ${m.winner !== null && m.winner === m[s].team ? 'won' : ''}`}>
          <span className="name">{m[s].name}</span>
          {cricket && m.result && <span className="overs">{m.result[s].overs} ov{m.result[s].allOut && ', all out'}</span>}
          <span className="digits">{m.result ? show(m.result[s].score) : '–'}{cricket && m.result?.[s].wickets != null && `/${m.result[s].wickets}`}</span>
        </div>
      ))}

      {m.result?.detail && <p className="detail">{m.result.detail}</p>}
      <Squads a={m.a.name} b={m.b.name} playersA={t.players[m.a.team]} playersB={t.players[m.b.team]} />

      {admin && !mode && (
        <div className="actions">
          {m.ready && <button className="btn primary" onClick={() => open('score')}>{m.result ? 'Edit score' : 'Add score'}</button>}
          {!m.result && <button className="btn" onClick={() => open('time')}>Reschedule</button>}
        </div>
      )}

      {admin && mode === 'score' && (
        <form className="editor" onSubmit={(e) => { e.preventDefault(); send('PUT', '/score', { ...form, status: e.nativeEvent.submitter.value }); }}>
          {chess && (
            <label>Result
              <select required value={form.a.score} onChange={(e) => {
                const a = e.target.value === '' ? '' : Number(e.target.value);
                setForm({ ...form, a: { score: a }, b: { score: a === '' ? '' : 1 - a } });
              }}>
                <option value="">Choose result</option>
                <option value="1">{m.a.name} won</option><option value="0.5">Draw</option><option value="0">{m.b.name} won</option>
              </select>
            </label>
          )}
          {!chess && ['a', 'b'].map((s) => (
            <fieldset key={s}>
              <legend>{m[s].name}</legend>
              <label>{sport.unit}<input type="number" min="0" required value={form[s].score} onChange={(e) => setSide(s, 'score', e.target.value)} /></label>
              {cricket && <>
                <label>Wickets<input type="number" min="0" max="10" required value={form[s].wickets} onChange={(e) => setSide(s, 'wickets', e.target.value)} /></label>
                <label>Overs<input inputMode="decimal" placeholder="18.4" value={form[s].overs} onChange={(e) => setSide(s, 'overs', e.target.value)} /></label>
                <label className="check"><input type="checkbox" checked={form[s].allOut} onChange={(e) => setSide(s, 'allOut', e.target.checked)} />All out</label>
              </>}
            </fieldset>
          ))}
          <label>Details (optional)
            <input maxLength="80" placeholder={sport.kind === 'sets' ? '21-18, 19-21, 21-15' : 'Player of the match, scorers'} value={form.detail} onChange={(e) => setForm({ ...form, detail: e.target.value })} />
          </label>
          {t.format === 'knockout' && (
            <label>Winner if tied
              <select value={form.winner} onChange={(e) => setForm({ ...form, winner: e.target.value })}>
                <option value="">Choose team</option><option value="a">{m.a.name}</option><option value="b">{m.b.name}</option>
              </select>
            </label>
          )}
          <div className="actions">
            {!chess && <button className="btn amber" value="live">Update live score</button>}
            <button className="btn primary" value="final">Save final result</button>
            <button type="button" className="btn" onClick={() => setMode(null)}>Cancel</button>
          </div>
        </form>
      )}

      {admin && mode === 'time' && (
        <Reschedule form={form} setForm={setForm} onSave={() => send('PATCH', '', form)} onCancel={() => setMode(null)} />
      )}
      {mode && error && <p className="error" role="alert">{error}</p>}
    </article>
  );
}

export function Reschedule({ form, setForm, onSave, onCancel }) {
  return (
    <form className="editor" onSubmit={(e) => { e.preventDefault(); onSave(); }}>
      {[['date', 'Date', 'date'], ['time', 'Time', 'time'], ['ground', 'Ground', 'text']].map(([key, label, type]) => (
        <label key={key}>{label}<input type={type} required value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} /></label>
      ))}
      <div className="actions">
        <button className="btn primary">Save schedule</button>
        <button type="button" className="btn" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

export function Squads({ a, b, playersA, playersB }) {
  if (!playersA?.length && !playersB?.length) return null;
  return (
    <details className="squads" onClick={(e) => e.stopPropagation()}>
      <summary>Players</summary>
      {[[a, playersA], [b, playersB]].map(([team, list]) => (
        <p key={team}><strong>{team}:</strong> {list?.join(', ') || 'Names abhi nahi aaye'}</p>
      ))}
    </details>
  );
}

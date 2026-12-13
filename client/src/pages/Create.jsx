import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { SPORTS, CATEGORIES, sportOf } from '../../../shared/sports.js';
import { api } from '../api.js';

const split = (text, by) => text.split(by).map((x) => x.trim()).filter(Boolean);
const today = () => new Date().toLocaleDateString('en-CA');

export default function Create() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initial = sportOf(params.get('sport')) || SPORTS[0];
  const [form, setForm] = useState({ name: '', sport: initial.key, category: 'Boys', format: 'knockout', lowerWins: true, overs: initial.overs || 20, start: today(), times: '10:00, 14:00', grounds: 'Ground A', teams: '', info: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const field = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });
  // "Team: player1, player2" wali line
  const lines = split(form.teams, '\n').map((line) => {
    const [team, ...rest] = line.split(':');
    return { team: team.trim(), players: split(rest.join(':'), ',') };
  }).filter((l) => l.team);
  const teams = lines.map((l) => l.team);
  const players = lines.map((l) => l.players);
  const sport = sportOf(form.sport);
  const event = sport.kind === 'event';

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const t = await api('/tournaments', { method: 'POST', body: { ...form, teams, players, times: split(form.times, ','), grounds: split(form.grounds, ',') } });
      navigate(`/admin/t/${t.id}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="panel" onSubmit={submit}>
      <h1>New tournament</h1>
      <div className="fields">
        <label className="wide">Tournament name<input required maxLength="80" placeholder="Inter-branch cup" {...field('name')} /></label>
        <label>Sport
          <select value={form.sport} onChange={(e) => setForm({ ...form, sport: e.target.value, overs: sportOf(e.target.value).overs || 20 })}>
            {SPORTS.map((s) => <option key={s.key} value={s.key}>{s.name}</option>)}
          </select>
        </label>
        <label>Category<select {...field('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        {event ? (
          <label>Winner kaise decide hoga
            <select value={String(form.lowerWins)} onChange={(e) => setForm({ ...form, lowerWins: e.target.value === 'true' })}>
              <option value="true">Kam time (race)</option><option value="false">Zyada distance, weight ya points</option>
            </select>
          </label>
        ) : (
          <label>Format<select {...field('format')}><option value="knockout">Knockout</option><option value="league">League (sab se sab)</option></select></label>
        )}
        {sport.kind === 'runs' && <label>Overs per side<input type="number" min="1" max="50" {...field('overs')} /></label>}
        <label>Start date<input type="date" required {...field('start')} /></label>
        <label>Match times<input required {...field('times')} /></label>
        <label>Grounds or courts<input required {...field('grounds')} /></label>
        <label className="wide">Teams or players, one per line ({teams.length}). Players ke naam ":" ke baad comma se
          <textarea required rows="8" placeholder={'CSE Strikers: Aman, Rohit, Dev\nIT United: Neha, Isha\nMech Warriors'} {...field('teams')} />
        </label>
        <label className="wide">Details for players (rules, reporting time, coordinator)
          <textarea rows="3" maxLength="1000" {...field('info')} />
        </label>
      </div>
      {!event && form.format === 'knockout' && <p className="small">List mein upar wali teams ko bye milta hai.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn primary" disabled={busy}>{busy ? 'Ban raha hai…' : 'Generate fixtures'}</button>
    </form>
  );
}

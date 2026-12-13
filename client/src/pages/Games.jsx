import { Link, useSearchParams } from 'react-router-dom';
import { useLive } from '../useLive.js';
import { SPORTS, sportOf } from '../../../shared/sports.js';

export default function Games({ admin = false }) {
  const { data, error } = useLive('/tournaments');
  const [params, setParams] = useSearchParams();
  const sport = sportOf(params.get('sport'));
  if (error) return <p className="empty error">{error}</p>;
  if (!data) return <p className="empty">Load ho raha hai…</p>;
  const list = data.filter((t) => !sport || t.sport === sport.key);

  return (
    <>
      <h1>{admin ? 'Organizer panel' : 'Games'}</h1>
      <p className="small">{admin ? 'Score daalne ya schedule badalne ke liye tournament kholo.' : 'Game chuno aur uske tournaments, points table aur bracket dekho.'}</p>
      <div className="sports">
        {SPORTS.map((s) => {
          const count = data.filter((t) => t.sport === s.key).length;
          const live = data.some((t) => t.sport === s.key && t.live);
          return (
            <button key={s.key} className="tile" aria-pressed={sport === s} onClick={() => setParams(sport === s ? {} : { sport: s.key })}>
              {s.name}
              <small>{live ? 'Live now' : `${count} tournament${count === 1 ? '' : 's'}`}</small>
            </button>
          );
        })}
      </div>
      <div className="list-head">
        <h2>{sport ? sport.name : 'All tournaments'}</h2>
        {admin && <Link className="btn primary" to={sport ? `/admin/new?sport=${sport.key}` : '/admin/new'}>{sport ? `New ${sport.name} tournament` : 'New tournament'}</Link>}
      </div>
      {!list.length && (
        <p className="empty">Abhi koi tournament nahi hai.</p>
      )}
      <div className="cards">
        {list.map((t) => (
          <Link key={t.id} to={`${admin ? '/admin' : ''}/t/${t.id}`} className="card">
            <div className="card-head">
              <span className="sport">{sportOf(t.sport).name}, {t.category}</span>
              {t.live > 0 && <span className="live">Live</span>}
            </div>
            <h2>{t.name}</h2>
            <p>{t.teams} entries, {t.format}</p>
            <progress value={t.done} max={t.total} aria-label="Matches played" />
            <p className="small">{t.done} of {t.total} completed</p>
          </Link>
        ))}
      </div>
    </>
  );
}

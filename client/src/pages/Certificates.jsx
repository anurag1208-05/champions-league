import { useEffect, useMemo, useRef, useState } from 'react';
import '@fontsource/great-vibes';
import '@fontsource/playfair-display/400';
import '@fontsource/playfair-display/700';
import '@fontsource/cinzel/400';
import '@fontsource/cinzel/700';
import '@fontsource/montserrat/400';
import '@fontsource/montserrat/700';
import '@fontsource/poppins/400';
import '@fontsource/poppins/700';
import { api } from '../api.js';
import { COLUMNS, rowsFrom, toCsv, parseList, kindOf } from '../certificates/data.js';
import { KINDS, FIELDS, FONTS, defaultLayout, sampleTemplate, render, loadFonts } from '../certificates/draw.js';
import { saveTemplate, readTemplate, removeTemplate, toImageBlob } from '../certificates/templateStore.js';

const LAYOUT_KEY = 'certificate-layouts';
const emptyRow = { name: 'Student Name', game: 'Game', position: '', department: 'Department', year: 'Year' };

function savedLayouts() {
  const layouts = Object.fromEntries(KINDS.map(([kind]) => [kind, defaultLayout()]));
  try { return { ...layouts, ...JSON.parse(localStorage.getItem(LAYOUT_KEY)) }; }
  catch { return layouts; }
}

export default function Certificates() {
  const [list, setList] = useState(COLUMNS.join(','));
  const [warnings, setWarnings] = useState([]);
  const [templates, setTemplates] = useState(null);
  const [custom, setCustom] = useState({});
  const [layouts, setLayouts] = useState(savedLayouts);
  const [kind, setKind] = useState('winner');
  const [active, setActive] = useState('name');
  const [index, setIndex] = useState(0);
  const [game, setGame] = useState('');
  const [year, setYear] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [fontsReady, setFontsReady] = useState(0);
  const canvas = useRef(null);
  const boxes = useRef({});
  const drag = useRef(null);

  const rows = useMemo(() => parseList(list).map((r) => ({ ...r, year: r.year || year })), [list, year]);
  const games = [...new Set(rows.map((r) => r.game).filter(Boolean))];
  const selected = game ? rows.filter((r) => r.game === game) : rows;
  // Preview: chune hue template wale log
  const preview = selected.filter((r) => kindOf(r.position) === kind);
  const row = preview[index % (preview.length || 1)] || { ...emptyRow, position: KINDS.find((k) => k[0] === kind)[1] };
  const layout = layouts[kind];
  const style = layout[active];

  async function fillFromApp() {
    setStatus('Results la raha hoon…');
    try {
      const all = await api('/tournaments');
      const full = await Promise.all(all.map((t) => api(`/tournaments/${t.id}`)));
      const { rows: found, warnings: notes } = rowsFrom(full);
      setList(toCsv(found));
      setWarnings(notes);
      setIndex(0);
      setGame('');
      setStatus(found.length ? `${found.length} certificates ki list ban gayi` : 'Abhi koi tournament nahi hai');
    } catch (e) { setStatus(e.message); }
  }

  useEffect(() => {
    fillFromApp();
    (async () => {
      // Sample template canvas pe banta hai, isliye font pehle load hona chahiye
      await Promise.all([600, 700].map((w) => document.fonts.load(`${w} 40px "Zilla Slab"`).catch(() => {})));
      const loaded = {}, mine = {};
      for (const [k] of KINDS) {
        const blob = await readTemplate(k).catch(() => null);
        loaded[k] = blob ? await createImageBitmap(blob) : sampleTemplate(k);
        mine[k] = Boolean(blob);
      }
      setTemplates(loaded);
      setCustom(mine);
    })();
  }, []);

  useEffect(() => {
    loadFonts(layouts, rows.map((r) => r.name).join('').slice(0, 500) || 'Abc').then(() => setFontsReady((n) => n + 1));
  }, [layouts, rows]);

  useEffect(() => {
    if (!templates) return;
    boxes.current = render(canvas.current, templates[kind], layout, row, kind);
    const box = boxes.current[active];
    if (!box) return;
    const g = canvas.current.getContext('2d');
    g.setLineDash([10, 8]);
    g.lineWidth = 3;
    g.strokeStyle = '#2f7de1';
    g.strokeRect(box.x - 8, box.y, box.w + 16, box.h);
  }, [templates, layout, kind, active, row.name, row.game, row.position, row.department, row.year, fontsReady]);

  function change(key, value, fieldKey = active) {
    setLayouts((old) => {
      const next = { ...old, [kind]: { ...old[kind], [fieldKey]: { ...old[kind][fieldKey], [key]: value } } };
      try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(next)); } catch { /* preview phir bhi chalega */ }
      return next;
    });
  }

  const point = (e) => {
    const r = canvas.current.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  function down(e) {
    const p = point(e), x = p.x * canvas.current.width, y = p.y * canvas.current.height;
    const hit = Object.entries(boxes.current).find(([, b]) => x >= b.x - 12 && x <= b.x + b.w + 12 && y >= b.y && y <= b.y + b.h);
    if (!hit) return;
    setActive(hit[0]);
    drag.current = { key: hit[0], dx: layout[hit[0]].x - p.x, dy: layout[hit[0]].y - p.y };
    canvas.current.setPointerCapture(e.pointerId);
  }
  function move(e) {
    if (!drag.current) return;
    const p = point(e), { key, dx, dy } = drag.current;
    const clamp = (v) => Math.min(1, Math.max(0, v));
    change('x', Math.abs(p.x + dx - 0.5) < 0.008 ? 0.5 : clamp(p.x + dx), key);
    change('y', clamp(p.y + dy), key);
  }
  function nudge(e) {
    const step = { ArrowLeft: ['x', -1], ArrowRight: ['x', 1], ArrowUp: ['y', -1], ArrowDown: ['y', 1] }[e.key];
    if (!step) return;
    e.preventDefault();
    change(step[0], style[step[0]] + step[1] * (e.shiftKey ? 0.02 : 0.003));
  }

  async function upload(e, k) {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const blob = await toImageBlob(file);
      const image = await createImageBitmap(blob);
      setTemplates((old) => ({ ...old, [k]: image }));
      setCustom((old) => ({ ...old, [k]: true }));
      setKind(k);
      await saveTemplate(k, blob);
      setStatus('Template lag gaya. Ab naam ko sahi jagah pe drag karo.');
    } catch { setStatus('Ye file nahi khuli. PNG, JPG ya bina password wala PDF daalo.'); }
  }
  async function reset(k) {
    await removeTemplate(k).catch(() => {});
    setTemplates((old) => ({ ...old, [k]: sampleTemplate(k) }));
    setCustom((old) => ({ ...old, [k]: false }));
  }

  async function download(format, chosen) {
    if (!chosen.length) return setStatus('List mein koi naam nahi hai');
    setBusy(true);
    try {
      const { exportAll } = await import('../certificates/exportFiles.js');
      await loadFonts(layouts, chosen.map((r) => r.name).join(''));
      await exportAll(format, chosen, templates, layouts, (n) => setStatus(`${n} / ${chosen.length} ban rahe hain…`));
      setStatus(`${chosen.length} certificate download ho gaye`);
    } catch (e) {
      console.error(e);
      setStatus('Download nahi ho paya. Ek game chun ke dobara try karo.');
    }
    setBusy(false);
  }

  const count = (k) => selected.filter((r) => kindOf(r.position) === k).length;

  return (
    <>
      <h1>Certificates</h1>
      <p className="small">List app ke results se banti hai. Templates aur text ki jagah isi browser mein save rehti hai.</p>
      <div className="cert">
        <div className="cert-controls">
          <section className="card">
            <h2>Templates</h2>
            {KINDS.map(([k, label]) => (
              <div key={k} className="cert-template">
                <label>{label} template {custom[k] ? '(aapka)' : '(sample)'}
                  <input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={(e) => upload(e, k)} />
                </label>
                {custom[k] && <button className="btn" onClick={() => reset(k)}>Use sample</button>}
              </div>
            ))}
            <p className="small">Signature aur logo template image mein hi rakho.</p>
          </section>

          <section className="card">
            <h2>Participants ({rows.length})</h2>
            <div className="actions">
              <button className="btn" onClick={fillFromApp}>Reload from results</button>
              <button className="btn" onClick={() => import('../certificates/exportFiles.js').then((m) => m.save('participants.csv', new Blob(['﻿' + list], { type: 'text/csv' })))}>Download list (CSV)</button>
            </div>
            <label>Name, Game, Position, Department, Year. Edit kar sakte ho, ya Excel se paste karo
              <textarea className="cert-list" rows="9" value={list} onChange={(e) => setList(e.target.value)} spellCheck="false" />
            </label>
            <label>Ya CSV file upload karo
              <input type="file" accept=".csv,.tsv,.txt" onChange={async (e) => { const f = e.target.files[0]; if (f) { setList(await f.text()); setWarnings([]); } }} />
            </label>
            <label>Year, jahan list mein khali hai<input value={year} placeholder="2027" onChange={(e) => setYear(e.target.value)} /></label>
            {warnings.length > 0 && (
              <details><summary className="error">{warnings.length} baatein check karo</summary>
                <ul>{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
              </details>
            )}
          </section>
        </div>

        <div className="cert-main">
          <div className="chips">
            {KINDS.map(([k, label]) => (
              <button key={k} className="chip" aria-pressed={kind === k} onClick={() => { setKind(k); setIndex(0); }}>{label} ({count(k)})</button>
            ))}
          </div>
          <canvas ref={canvas} tabIndex="0" aria-label="Certificate preview. Text ko drag karo ya arrow keys use karo."
            onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = null)} onKeyDown={nudge} />
          <div className="actions">
            <button className="btn" onClick={() => setIndex((i) => (i + preview.length - 1) % (preview.length || 1))}>Previous</button>
            <button className="btn" onClick={() => setIndex((i) => i + 1)}>Next</button>
            <span className="small">{preview.length ? `${(index % preview.length) + 1} of ${preview.length}: ${row.name}` : 'Is type mein koi naam nahi, ye sample hai'}</span>
          </div>

          <section className="card">
            <h2>Text setting</h2>
            <div className="chips">
              {FIELDS.map(([key, label]) => <button key={key} className="chip" aria-pressed={active === key} onClick={() => setActive(key)}>{label}</button>)}
            </div>
            <div className="fields">
              <label className="check"><input type="checkbox" checked={style.on} onChange={(e) => change('on', e.target.checked)} />Show</label>
              <label className="check"><input type="checkbox" checked={style.bold} onChange={(e) => change('bold', e.target.checked)} />Bold</label>
              <label>Font<select value={style.font} onChange={(e) => change('font', e.target.value)}>{FONTS.map((f) => <option key={f}>{f}</option>)}</select></label>
              <label>Color<input type="color" value={style.color} onChange={(e) => change('color', e.target.value)} /></label>
              <label>Size<input type="range" min="1.5" max="14" step="0.1" value={style.size} onChange={(e) => change('size', Number(e.target.value))} /></label>
              <label>Max width<input type="range" min="10" max="100" value={style.maxw} onChange={(e) => change('maxw', Number(e.target.value))} /></label>
            </div>
          </section>

          <section className="card">
            <h2>Download</h2>
            <label>Game<select value={game} onChange={(e) => { setGame(e.target.value); setIndex(0); }}>
              <option value="">All games ({rows.length})</option>
              {games.map((g) => <option key={g} value={g}>{g} ({rows.filter((r) => r.game === g).length})</option>)}
            </select></label>
            <div className="actions">
              <button className="btn primary" disabled={busy || !templates} onClick={() => download('pdf', selected)}>Download PDF</button>
              <button className="btn" disabled={busy || !templates} onClick={() => download('zip', selected)}>Download ZIP</button>
              <button className="btn" disabled={busy || !preview.length} onClick={() => download('png', [row])}>Only this one (PNG)</button>
            </div>
            <p className="small" role="status">{status}</p>
          </section>
        </div>
      </div>
    </>
  );
}

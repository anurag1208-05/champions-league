import { useState } from 'react';

export function ExportButtons({ title, sections, bracket }) {
  const [error, setError] = useState('');
  async function download() {
    try {
      // PDF library tabhi load hoti hai jab zaroorat ho
      const { downloadPdf } = await import('./pdf.js');
      downloadPdf(title, sections, bracket);
      setError('');
    } catch { setError('PDF nahi ban paya, dobara try karo'); }
  }
  return (
    <>
      <button className="btn primary" onClick={download}>Download PDF</button>
      <button className="btn" onClick={() => window.print()}>Print</button>
      {error && <span className="error">{error}</span>}
    </>
  );
}

// Screen pe chhupa rehta hai, sirf print mein dikhta hai
export default function Report({ title, subtitle, sections, children }) {
  return (
    <div className="print-only">
      <h1>{title}</h1>
      {subtitle && <p>{subtitle}</p>}
      {sections.map((s) => (
        <section key={s.title}>
          <h2>{s.title}</h2>
          <table>
            <thead><tr>{s.head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
            <tbody>{s.rows.map((row, i) => <tr key={i}>{row.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
          </table>
        </section>
      ))}
      {children}
    </div>
  );
}

import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';

const NAVY = [25, 33, 90];

export function downloadPdf(title, sections, bracket) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const heading = (text, y, size = 16) => { doc.setFontSize(size); doc.setTextColor(...NAVY); doc.text(text, 14, y); };
  heading(title, 16);
  let y = 26;
  for (const s of sections) {
    if (y > 175) { doc.addPage(); y = 18; }
    heading(s.title, y, 12);
    autoTable(doc, { startY: y + 3, head: [s.head], body: s.rows, theme: 'grid', headStyles: { fillColor: NAVY }, styles: { fontSize: 9 } });
    y = doc.lastAutoTable.finalY + 10;
  }
  if (bracket) drawBracket(doc, bracket);
  doc.save(`${title.replace(/[^\p{L}\p{N} ]+/gu, '').trim().replace(/ +/g, '-')}.pdf`);
}

// Tree wala bracket: har round ek column, page matches ke hisaab se bada hota hai
function drawBracket(doc, t) {
  const rounds = [];
  for (const m of t.matches) (rounds[m.round - 1] ||= []).push(m);
  rounds.forEach((r) => r.sort((a, b) => a.number - b.number));
  let size = 1;
  while (size < t.teams.length) size *= 2;

  // Har match ki jagah final se peeche ki taraf tay hoti hai, taaki byes mein bhi tree sahi bane
  const at = new Map();
  const [final] = rounds.at(-1);
  const height = Math.max(180, (size / 2) * 18);
  const colW = 62, boxW = 52, boxH = 12;
  const width = Math.max(297, 28 + rounds.length * colW);
  const byId = new Map(t.matches.map((m) => [m.id, m]));
  const place = (m, top, span) => {
    at.set(m.id, { x: 14 + (m.round - 1) * colW, y: top + span / 2 });
    [m.fromA, m.fromB].forEach((from, i) => from && place(byId.get(from), top + (i * span) / 2, span / 2));
  };
  place(final, 24, height);

  doc.addPage([width, height + 36], width > height + 36 ? 'landscape' : 'portrait');
  doc.setFontSize(14);
  doc.setTextColor(...NAVY);
  doc.text('Bracket', 14, 16);
  doc.setDrawColor(120);
  for (const m of t.matches) {
    const { x, y } = at.get(m.id);
    doc.rect(x, y - boxH / 2, boxW, boxH);
    doc.line(x, y, x + boxW, y);
    doc.setFontSize(8);
    ['a', 'b'].forEach((s, i) => {
      const baseline = y - 2 + i * 6;
      doc.setFont(undefined, m.winner !== null && m.winner === m[s].team ? 'bold' : 'normal');
      doc.text(doc.splitTextToSize(m[s].name, boxW - 14)[0], x + 2, baseline);
      if (m.result) doc.text(String(m.result[s].score), x + boxW - 2, baseline, { align: 'right' });
    });
    for (const from of [m.fromA, m.fromB].filter(Boolean)) {
      const c = at.get(from), mid = x - (colW - boxW) / 2;
      doc.line(c.x + boxW, c.y, mid, c.y);
      doc.line(mid, c.y, mid, y);
      doc.line(mid, y, x, y);
    }
  }
  if (t.champion) {
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.text(`Champion: ${t.champion}`, at.get(final.id).x, at.get(final.id).y + 14);
  }
}

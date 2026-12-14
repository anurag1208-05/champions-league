import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import { render } from './draw.js';
import { kindOf } from './data.js';

const clean = (s) => (s || '').replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').replace(/\s+/g, ' ').replace(/^\.+/, '').trim().slice(0, 60) || 'Unnamed';

export function save(filename, blob) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}

// Ek hi canvas baar baar use hota hai, taaki 500+ certificates pe phone/laptop hang na ho
export async function exportAll(format, rows, templates, layouts, onProgress) {
  const canvas = document.createElement('canvas');
  const zip = format === 'zip' ? new JSZip() : null;
  const used = new Map();
  let doc;
  for (const [i, row] of rows.entries()) {
    onProgress(i + 1);
    await new Promise((r) => setTimeout(r));
    const kind = kindOf(row.position);
    render(canvas, templates[kind], layouts[kind], row, kind);
    if (format === 'png') {
      canvas.toBlob((blob) => save(`${clean(row.name)} - ${clean(row.game)}.png`, blob), 'image/png');
    } else if (zip) {
      let name = `${clean(row.game)}/${clean(row.name)}${row.position ? ` - ${clean(row.position)}` : ''}`;
      const seen = (used.get(name.toLowerCase()) || 0) + 1;
      used.set(name.toLowerCase(), seen);
      if (seen > 1) name += ` (${seen})`;
      zip.file(`${name}.jpg`, canvas.toDataURL('image/jpeg', 0.92).split(',')[1], { base64: true });
    } else {
      const k = 842 / Math.max(canvas.width, canvas.height);
      const size = [canvas.width * k, canvas.height * k];
      const orientation = size[0] > size[1] ? 'landscape' : 'portrait';
      if (!doc) doc = new jsPDF({ unit: 'pt', format: size, orientation });
      else doc.addPage(size, orientation);
      doc.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, ...size);
    }
  }
  const games = new Set(rows.map((r) => r.game));
  const base = games.size === 1 ? `certificates - ${clean(rows[0].game)}` : 'certificates';
  if (zip) save(`${base}.zip`, await zip.generateAsync({ type: 'blob' }));
  if (doc) doc.save(`${base}.pdf`);
}

// Template + naam ko canvas pe banana
export const KINDS = [['winner', 'Winner'], ['runner', 'Runner Up'], ['participation', 'Participation']];
export const FIELDS = [['name', 'Name'], ['game', 'Game'], ['position', 'Position'], ['department', 'Department'], ['year', 'Year']];
export const FONTS = ['Great Vibes', 'Playfair Display', 'Cinzel', 'Montserrat', 'Zilla Slab', 'Poppins'];

const field = (x, y, size, maxw, font, color = '#1c2a44', bold = false) => ({ on: true, x, y, size, maxw, font, color, bold });
export const defaultLayout = () => ({
  name: field(0.5, 0.505, 7.5, 70, 'Great Vibes'),
  department: field(0.33, 0.624, 3, 30, 'Montserrat', '#1c2a44', true),
  year: field(0.67, 0.624, 3, 24, 'Montserrat', '#1c2a44', true),
  game: field(0.5, 0.72, 4, 50, 'Montserrat', '#1c2a44', true),
  position: field(0.5, 0.82, 4, 60, 'Cinzel', '#8a6414', true),
});

// Jab tak official template upload na ho
export function sampleTemplate(kind) {
  const c = document.createElement('canvas');
  c.width = 1600;
  c.height = 1130;
  const g = c.getContext('2d');
  const band = g.createLinearGradient(0, 0, 1600, 0);
  [[0, '#19215a'], [0.45, '#141a3c'], [0.55, '#3c0808'], [1, '#760000']].forEach(([at, color]) => band.addColorStop(at, color));
  g.fillStyle = band;
  g.fillRect(0, 0, 1600, 1130);
  g.fillStyle = '#fdfbf7';
  g.fillRect(48, 48, 1504, 1034);
  g.strokeStyle = '#b08a3a';
  g.lineWidth = 4;
  g.strokeRect(68, 68, 1464, 994);
  g.textAlign = 'center';
  const text = (s, x, y, size, color, weight = 700) => {
    g.font = `${weight} ${size}px "Zilla Slab", Georgia, serif`;
    g.fillStyle = color;
    g.fillText(s, x, y);
  };
  text('MEDICAPS UNIVERSITY', 800, 135, 30, '#141a3c');
  text('MOONSTONE 2027', 800, 177, 26, '#760000', 600);
  text('THE CHAMPIONS LEAGUE 5.0', 800, 260, 70, '#141a3c');
  text('Fuel the fire, feel the glory', 800, 307, 26, '#760000', 600);
  const title = { winner: 'CERTIFICATE OF VICTORY', runner: 'CERTIFICATE OF ACHIEVEMENT', participation: 'CERTIFICATE OF PARTICIPATION' }[kind];
  text(title, 800, 404, 46, '#8a6414');
  text('This certificate is presented to', 800, 468, 28, '#333a4a', 600);
  text('Department', 528, 748 - 75, 22, '#666c7c', 600);
  text('Year', 1072, 748 - 75, 22, '#666c7c', 600);
  text('for the game of', 800, 768, 26, '#333a4a', 600);
  text(kind === 'participation' ? 'in recognition of' : 'for securing the position of', 800, 878, 26, '#333a4a', 600);
  g.fillStyle = '#8c92a0';
  g.fillRect(360, 605, 880, 2);
  g.fillStyle = '#333a4a';
  g.fillRect(190, 992, 340, 2);
  g.fillRect(1070, 992, 340, 2);
  text('Sports Coordinator', 360, 1032, 26, '#333a4a', 600);
  text('Faculty In-charge', 1240, 1032, 26, '#333a4a', 600);
  return c;
}

export const valueFor = (key, row, kind) => (key === 'position' && kind === 'participation' ? row.position || 'Participation' : row[key]);

// Returns har text ka box, taaki drag kar sakein
export function render(canvas, template, layout, row, kind) {
  const scale = Math.min(1, 2400 / Math.max(template.width, template.height));
  const W = (canvas.width = Math.round(template.width * scale));
  const H = (canvas.height = Math.round(template.height * scale));
  const g = canvas.getContext('2d');
  g.drawImage(template, 0, 0, W, H);
  const boxes = {};
  for (const [key] of FIELDS) {
    const f = layout[key];
    const text = valueFor(key, row, kind);
    if (!f.on || !text) continue;
    let px = (H * f.size) / 100;
    const font = () => `${f.bold ? 700 : 400} ${px}px "${f.font}", serif`;
    g.font = font();
    const max = (W * f.maxw) / 100, width = g.measureText(text).width;
    if (width > max) { px *= max / width; g.font = font(); }
    g.fillStyle = f.color;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, f.x * W, f.y * H);
    const w = g.measureText(text).width;
    boxes[key] = { x: f.x * W - w / 2, y: f.y * H - px * 0.65, w, h: px * 1.3 };
  }
  return boxes;
}

export const loadFonts = (layouts, sample) => Promise.all(
  Object.values(layouts).flatMap((l) => Object.values(l))
    .map((f) => document.fonts.load(`${f.bold ? 700 : 400} 40px "${f.font}"`, sample).catch(() => {}))
);

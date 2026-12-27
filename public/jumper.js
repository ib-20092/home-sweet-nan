// Draws the jumper one stitch at a time, plus the cross-stitch sign over the fireplace.
const W = 132, H = 100;
export const SIZE = { w: 1056, h: 880 };
const SX = SIZE.w / W, SY = SIZE.h / H;

const C = {
  r: '#c8102e', g: '#0b7a3b', w: '#fff6e0', b: '#5b3216', t: '#b57a42', y: '#ffc91f', o: '#ff6b1a',
  p: '#ff4fa3', u: '#6b2fa0', c: '#19b5c9', k: '#24160f', l: '#9bd62a',
};
// Each motif: art, the yarn behind it, and a trim that does not go with it.
const ART = {
  reindeer: { bg: 'g', trim: 'p', art: ['b...b......', 'bb.bb......', '.bbb.......', '.tkt.......', 'rttttttttt.', '..tttttttt.', '...tttttttb', '...t.t.t.t.', '...k.k.k.k.'] },
  snowflake: { bg: 'c', trim: 'r', art: ['....w....', '.w..w..w.', '..w.w.w..', '...www...', 'wwwwywwww', '...www...', '..w.w.w..', '.w..w..w.', '....w....'] },
  sprout: { bg: 'p', trim: 'l', art: ['...ll....', '..lggl...', '.lglggl..', 'lgglgggl.', 'lglgglgl.', 'lgglgggl.', '.lglggl..', '..lggl...', '...ll....'] },
  star: { bg: 'u', trim: 'o', art: ['....y....', '....y....', '...yyy...', 'yyyyyyyyy', '.yyywyyy.', '..yyyyy..', '..yy.yy..', '.yy...yy.', '.y.....y.'] },
  robin: { bg: 'y', trim: 'g', art: ['...bbb...', '..bbkbb..', '..brrbbo.', '.bbrrrb..', 'bbbrrrb..', 'bbbrrrb..', '.bbbrb...', '...k.k...', '..kk.kk..'] },
  owl: { bg: 'k', trim: 'y', art: ['b.....b..', 'bbbbbbb..', 'bwwbwwb..', 'bwkbkwb..', 'bbbobbb..', 'btbtbtb..', 'bbtbtbb..', '.bbbbb...', '..o.o....'] },
  pudding: { bg: 'o', trim: 'c', art: ['...r.g...', '..wwwww..', '.wwwwwww.', '.wbwwbwb.', 'bbbbwbbbb', 'bbkbbbkbb', 'bbbbkbbbb', '.bbbbbbb.', '..bbbbb..'] },
};

const poly = (pts, x, y) => {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const SLEEVE = [[46, 7], [37, 11], [5, 70], [22, 78], [38, 47]];
const MIRROR = SLEEVE.map(([x, y]) => [W - x, y]);
const neck = (x, y, grow = 0) => ((x - 66) / (14 + grow)) ** 2 + ((y - 5) / (8 + grow)) ** 2 < 1;

function part(x, y) {
  if (neck(x, y)) return null;
  if (neck(x, y, 3.5) && y >= 6) return 'collar';
  if (x >= 38 && x < 94 && y >= 7 + Math.abs(x - 66) * 0.12 && y < 97) return y >= 90 ? 'rib' : 'body';
  for (const [s, dir] of [[SLEEVE, 1], [MIRROR, -1]]) {
    if (!poly(s, x, y)) continue;
    const left = dir === 1 ? x : W - x;
    return y - left * 0.47 > 61.5 ? 'rib' : 'body';
  }
  return null;
}

const START = 17, TALL = 73 / 7;
const BULBS = Array.from({ length: 13 }, (_, i) => {
  const a = Math.PI * (0.04 + (0.92 * i) / 12);
  return { x: 66 + Math.cos(a) * 24, y: 8 + Math.sin(a) * 19 };
});

function yarn(x, y, kind, bands) {
  if (kind === 'collar') return (Math.floor(Math.atan2(y - 5, x - 66) * 14) & 1) ? 'r' : 'w';
  if (kind === 'rib') return x % 4 < 2 ? 'r' : 'g';
  if (y < START) return (x + y) % 4 < 2 ? 'r' : 'w';
  const i = Math.min(6, Math.floor((y - START) / TALL));
  const row = y - Math.ceil(START + i * TALL);
  const m = ART[bands[i].motif];
  if (row <= 0) return (x >> 1) % 2 ? m.trim : m.bg;
  const line = m.art[row - 1];
  if (!line) return m.bg;
  const step = m.art[0].length + 2;
  const cell = line[(((x - 40 - (i % 2) * 4) % step) + step) % step];
  return cell && cell !== '.' ? cell : m.bg;
}

const shade = (hex, by) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * by)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};

function stitch(ctx, x, y, hex, jitter) {
  const cx = (x + 0.5) * SX, cy = (y + 0.5) * SY;
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(cx + side * SX * 0.24, cy);
    ctx.rotate(side * -0.5);
    ctx.fillStyle = shade(hex, 0.62);
    ctx.beginPath(); ctx.ellipse(0, 1.2, SX * 0.32, SY * 0.68, 0, 0, 7); ctx.fill();
    ctx.fillStyle = shade(hex, (side < 0 ? 1.06 : 0.92) + jitter);
    ctx.beginPath(); ctx.ellipse(0, 0, SX * 0.27, SY * 0.6, 0, 0, 7); ctx.fill();
    ctx.restore();
  }
}

// Same open item, same place every time.
export function holeSpots(holes) {
  const spots = [[50, 40], [80, 62], [58, 74], [83, 32], [46, 60], [70, 49]];
  return holes.slice(0, spots.length).map((h, i) => ({ ...h, x: spots[i][0] * SX, y: spots[i][1] * SY, r: 15 + Math.min(24, h.days / 5) }));
}

function drawHole(ctx, h) {
  const edge = (i, r) => { const a = (i / 18) * Math.PI * 2, k = r * (0.84 + 0.16 * Math.sin(i * 7.3 + h.number)); return [h.x + Math.cos(a) * k * 1.15, h.y + Math.sin(a) * k]; };
  ctx.fillStyle = '#1c0f12';
  ctx.beginPath(); for (let i = 0; i < 18; i++) ctx.lineTo(...edge(i, h.r)); ctx.closePath(); ctx.fill();
  ctx.lineCap = 'round';
  for (let i = 0; i < 18; i += 2) {
    const [x, y] = edge(i, h.r), [x2, y2] = edge(i + 1.4, h.r * 0.45);
    ctx.strokeStyle = i % 4 ? C.r : C.w; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo((x + x2) / 2 + 6, (y + y2) / 2 + 8, x2, y2); ctx.stroke();
  }
  // Safety pin
  ctx.strokeStyle = '#e8edf2'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.moveTo(h.x - h.r - 12, h.y - 5); ctx.lineTo(h.x + h.r + 6, h.y - 5);
  ctx.arc(h.x + h.r + 8, h.y + 1, 6, -1.6, 1.6); ctx.lineTo(h.x - h.r - 8, h.y + 7); ctx.stroke();
  ctx.fillStyle = '#e8edf2'; ctx.beginPath(); ctx.roundRect(h.x - h.r - 22, h.y - 10, 14, 22, 6); ctx.fill();
}

export function drawJumper(ctx, jumper) {
  ctx.clearRect(0, 0, SIZE.w, SIZE.h);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const kind = part(x + 0.5, y + 0.5);
    if (!kind) continue;
    const seam = kind === 'body' && (x === 38 || x === 93) && y > 40 ? -0.25 : 0;
    stitch(ctx, x, y, C[yarn(x, y, kind, jumper.bands)], (((x * 73 + y * 151) % 17) - 8) / 130 + seam);
  }
  // Reindeer noses are pompoms.
  jumper.bands.forEach((b, i) => {
    if (b.motif !== 'reindeer') return;
    const y = Math.ceil(START + i * TALL) + 5;
    for (let x = 38; x < 94; x++) {
      if ((((x - 40 - (i % 2) * 4) % 13) + 13) % 13 !== 0) continue;
      const px = (x + 0.5) * SX, py = (y + 0.5) * SY;
      for (let k = 0; k < 40; k++) {
        const a = k * 2.4, r = Math.sqrt(k) * 1.7;
        ctx.fillStyle = k % 3 ? '#ff2a3d' : '#ff8a94';
        ctx.beginPath(); ctx.arc(px + Math.cos(a) * r, py + Math.sin(a) * r, 2.4, 0, 7); ctx.fill();
      }
    }
  });
  holeSpots(jumper.holes).forEach((h) => drawHole(ctx, h));
}

export function drawLights(ctx, tick) {
  ctx.clearRect(0, 0, SIZE.w, SIZE.h);
  ctx.strokeStyle = '#123d22'; ctx.lineWidth = 4; ctx.beginPath();
  BULBS.forEach((b, i) => ctx[i ? 'lineTo' : 'moveTo'](b.x * SX, b.y * SY)); ctx.stroke();
  BULBS.forEach((b, i) => {
    const on = (i + tick) % 3 !== 0, hex = [C.y, C.p, C.c, C.l, C.o][i % 5], x = b.x * SX, y = b.y * SY + 9;
    if (on) {
      const glow = ctx.createRadialGradient(x, y, 2, x, y, 30);
      glow.addColorStop(0, hex); glow.addColorStop(1, hex + '00');
      ctx.globalAlpha = 0.6; ctx.fillStyle = glow; ctx.fillRect(x - 30, y - 30, 60, 60); ctx.globalAlpha = 1;
    }
    ctx.fillStyle = on ? hex : shade(hex, 0.45);
    ctx.beginPath(); ctx.ellipse(x, y, 8, 12, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#123d22'; ctx.fillRect(x - 5, y - 16, 10, 8);
  });
}

// Letters are drawn tiny, then every filled pixel becomes a cross stitch.
export function crossStitch(canvas, text, hex) {
  const small = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const font = 'bold 20px Georgia, serif';
  small.font = font;
  const w = Math.ceil(small.measureText(text).width) + 4, h = 24, s = 6;
  small.canvas.width = w; small.canvas.height = h;
  small.font = font; small.fillText(text, 2, 18);
  const px = small.getImageData(0, 0, w, h).data;
  canvas.width = w * s; canvas.height = h * s;
  const ctx = canvas.getContext('2d');
  ctx.strokeStyle = hex; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (px[(y * w + x) * 4 + 3] < 120) continue;
    ctx.beginPath();
    ctx.moveTo(x * s + 1, y * s + 1); ctx.lineTo(x * s + s - 1, y * s + s - 1);
    ctx.moveTo(x * s + s - 1, y * s + 1); ctx.lineTo(x * s + 1, y * s + s - 1);
    ctx.stroke();
  }
}

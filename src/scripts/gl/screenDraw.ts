import { themeColor } from './themeColor';
import { services } from '../../data/services';

/**
 * Pure 2D drawing for the hero device screen: a "live studio dashboard" that cycles through every
 * service, each with its own animated demo and stats. No three.js here, so the same code renders
 * the WebGL texture and the static poster (scripts/hero-poster.mjs).
 *
 * Everything is laid out on a 1600×968 design grid (the screen's aspect) and scaled to the canvas.
 */

export const DESIGN_W = 1600;
export const DESIGN_H = 968;
/** Seconds each service stays on screen. */
export const SLIDE = 3.4;
/** Clock time of the poster frame (Web Development, fully built). The live screen starts here too. */
export const POSTER_T = SLIDE + 2.8;

const LIME = themeColor('--c-accent', '#9cff33');
const WHITE = '#ffffff';
const MIST = '#8a8a8a';
const PANEL = '#0e0e0e';
const DIM = '#1b1b1b';
const LINE = 'rgba(255,255,255,0.09)';
const SANS = 'Inter, "Inter Variable", system-ui, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, monospace';

type G = CanvasRenderingContext2D;
type Box = { x: number; y: number; w: number; h: number };
/** [label, value, prefix, suffix] — illustrative dashboard figures, not client claims. */
type Stat = [string, number, string, string];
/** Opacity of the current slide; demos scale their own fades by it. */
let baseA = 1;

type Demo = { stats: [Stat, Stat, Stat]; draw: (g: G, b: Box, p: number, t: number) => void };

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (v: number) => 1 - Math.pow(1 - clamp(v), 3);
/** 0→1 as p crosses [from, from+span]. */
const step = (p: number, from: number, span = 0.15) => ease((p - from) / span);

function rr(g: G, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
}
function fillRR(g: G, x: number, y: number, w: number, h: number, r: number, c: string) {
  rr(g, x, y, w, h, r); g.fillStyle = c; g.fill();
}
function strokeRR(g: G, x: number, y: number, w: number, h: number, r: number, c: string, lw = 2) {
  rr(g, x, y, w, h, r); g.strokeStyle = c; g.lineWidth = lw; g.stroke();
}
function text(g: G, s: string, x: number, y: number, font: string, c: string, align: CanvasTextAlign = 'left') {
  g.font = font; g.fillStyle = c; g.textAlign = align; g.fillText(s, x, y); g.textAlign = 'left';
}
function dot(g: G, x: number, y: number, r: number, c: string) {
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = c; g.fill();
}
function check(g: G, x: number, y: number, s: number, c: string) {
  g.beginPath(); g.moveTo(x - s * 0.5, y); g.lineTo(x - s * 0.1, y + s * 0.4); g.lineTo(x + s * 0.55, y - s * 0.4);
  g.strokeStyle = c; g.lineWidth = s * 0.22; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
}
/** Chat bubble sized to its text. */
function bubble(g: G, s: string, x: number, y: number, mine: boolean, a: number) {
  g.font = `500 26px ${SANS}`;
  const w = g.measureText(s).width + 44;
  const bx = mine ? x - w : x;
  g.save(); g.globalAlpha *= a;
  fillRR(g, bx, y + (1 - a) * 14, w, 58, 22, mine ? WHITE : DIM);
  text(g, s, bx + 22, y + 38 + (1 - a) * 14, `500 26px ${SANS}`, mine ? '#000' : WHITE);
  g.restore();
}

const DEMOS: Record<string, Demo> = {
  ai: {
    stats: [['REPLIES / DAY', 480, '', '+'], ['FIRST RESPONSE', 2, '<', 's'], ['HOURS SAVED', 36, '', '/wk']],
    draw(g, b, p, t) {
      dot(g, b.x + 40, b.y + 44, 8, LIME);
      text(g, 'Assistant · online', b.x + 60, b.y + 52, `600 24px ${SANS}`, WHITE);
      const r = b.x + b.w - 32, l = b.x + 32;
      bubble(g, 'Any slot tomorrow morning?', r, b.y + 96, true, step(p, 0));
      if (p < 0.34) {
        if (p > 0.12) [0, 1, 2].forEach((i) => dot(g, l + 30 + i * 22, b.y + 200, 6, `rgba(255,255,255,${0.35 + 0.5 * Math.abs(Math.sin(t * 5 + i))})`));
      } else bubble(g, 'Yes — 9:30 or 11:00. Book one?', l, b.y + 172, false, step(p, 0.34));
      bubble(g, '9:30 please', r, b.y + 248, true, step(p, 0.55));
      const k = step(p, 0.72);
      g.save(); g.globalAlpha *= k;
      fillRR(g, l, b.y + 340 + (1 - k) * 14, 380, 56, 28, LIME);
      check(g, l + 32, b.y + 368 + (1 - k) * 14, 18, '#000');
      text(g, 'Booked · synced to calendar', l + 56, b.y + 377 + (1 - k) * 14, `600 22px ${SANS}`, '#000');
      g.restore();
      text(g, 'WhatsApp · Website · Instagram', l, b.y + b.h - 34, `400 20px ${MONO}`, MIST);
    },
  },
  web: {
    stats: [['PERFORMANCE', 98, '', '/100'], ['LOAD TIME', 1.2, '', 's'], ['ENQUIRIES', 212, '+', '%']],
    draw(g, b, p) {
      const x = b.x + 28, y = b.y + 28, w = b.w - 56, h = b.h - 56;
      strokeRR(g, x, y, w, h, 16, LINE);
      [0, 1, 2].forEach((i) => dot(g, x + 24 + i * 18, y + 22, 5, '#3a3a3a'));
      g.fillStyle = LINE; g.fillRect(x, y + 44, w, 2);
      const blocks: [number, number, number, number, string][] = [
        [24, 66, 120, 16, WHITE], [w - 220, 66, 196, 16, '#3a3a3a'],
        [24, 116, w * 0.62, 40, WHITE], [24, 166, w * 0.45, 40, WHITE],
        [24, 230, 150, 44, LIME],
        [24, 300, (w - 72) / 3, 120, DIM], [36 + (w - 72) / 3, 300, (w - 72) / 3, 120, DIM], [48 + ((w - 72) / 3) * 2, 300, (w - 72) / 3, 120, DIM],
      ];
      blocks.forEach(([bx, by, bw, bh, c], i) => {
        const k = step(p, i * 0.07, 0.2);
        if (k <= 0) return;
        g.save(); g.globalAlpha *= k;
        fillRR(g, x + bx, y + by + (1 - k) * 16, bw, bh, 8, c);
        g.restore();
      });
      // Score ring
      const cx = x + w - 70, cy = y + 196, rad = 46, s = step(p, 0.45, 0.45);
      g.lineWidth = 10; g.lineCap = 'round';
      g.beginPath(); g.arc(cx, cy, rad, 0, Math.PI * 2); g.strokeStyle = DIM; g.stroke();
      g.beginPath(); g.arc(cx, cy, rad, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 0.98 * s); g.strokeStyle = LIME; g.stroke();
      text(g, String(Math.round(98 * s)), cx, cy + 12, `800 34px ${SANS}`, WHITE, 'center');
    },
  },
  seo: {
    stats: [['ORGANIC TRAFFIC', 312, '+', '%'], ['TOP-10 KEYWORDS', 86, '', ''], ['MAP PACK', 1, '#', '']],
    draw(g, b, p) {
      const x = b.x + 32, w = b.w - 64;
      fillRR(g, x, b.y + 30, w, 64, 32, DIM);
      g.beginPath(); g.arc(x + 38, b.y + 60, 11, 0, Math.PI * 2); g.strokeStyle = MIST; g.lineWidth = 3; g.stroke();
      g.beginPath(); g.moveTo(x + 46, b.y + 68); g.lineTo(x + 54, b.y + 76); g.stroke();
      const q = 'web design studio near me';
      text(g, q.slice(0, Math.ceil(q.length * step(p, 0, 0.3))), x + 70, b.y + 70, `500 24px ${SANS}`, WHITE);
      const pos = 3 * (1 - step(p, 0.3, 0.55)); // our result climbs from #4 to #1
      const row = (i: number) => b.y + 118 + i * 92;
      for (let j = 0; j < 3; j++) {
        const pj = j + clamp(j + 1 - pos);
        fillRR(g, x, row(pj), w, 76, 14, PANEL);
        strokeRR(g, x, row(pj), w, 76, 14, LINE);
        fillRR(g, x + 22, row(pj) + 20, w * 0.42, 14, 7, '#333');
        fillRR(g, x + 22, row(pj) + 44, w * 0.62, 10, 5, '#222');
      }
      fillRR(g, x, row(pos), w, 76, 14, '#121a0a');
      strokeRR(g, x, row(pos), w, 76, 14, LIME, 3);
      text(g, 'arcsteadstudio.com', x + 22, row(pos) + 34, `700 24px ${SANS}`, WHITE);
      text(g, 'Fast, local and found first', x + 22, row(pos) + 60, `400 19px ${SANS}`, MIST);
      text(g, `#${Math.round(pos) + 1}`, x + w - 22, row(pos) + 50, `800 36px ${SANS}`, LIME, 'right');
    },
  },
  social: {
    stats: [['REACH', 1.8, '', 'M'], ['ENGAGEMENT', 7.4, '', '%'], ['NEW FOLLOWERS', 24, '+', 'K']],
    draw(g, b, p, t) {
      const cols = 3, gap = 14, x = b.x + 32, y = b.y + 32, tw = (b.w - 64 - gap * 2) / cols, th = 132;
      const tints = ['#1d2a10', '#222', '#2b2b2b', '#16200c', '#262626', '#1d2a10'];
      for (let i = 0; i < 6; i++) {
        const k = step(p, i * 0.06, 0.2);
        const tx = x + (i % cols) * (tw + gap), ty = y + Math.floor(i / cols) * (th + gap);
        g.save(); g.globalAlpha *= k;
        fillRR(g, tx, ty + (1 - k) * 12, tw, th, 14, tints[i]);
        if (i === 1 || i === 3) dot(g, tx + tw / 2, ty + th / 2, 26, i === 1 ? LIME : WHITE);
        g.restore();
      }
      // Likes counter
      const k = step(p, 0.45);
      g.save(); g.globalAlpha *= k;
      fillRR(g, x + tw * 0.55, y + th - 30, 170, 50, 25, WHITE);
      text(g, `♥ ${(2.4 * step(p, 0.45, 0.5)).toFixed(1)}K`, x + tw * 0.55 + 85, y + th + 4, `700 24px ${SANS}`, '#e0245e', 'center');
      g.restore();
      // Engagement bars
      const by = b.y + b.h - 40, bw = (b.w - 64) / 7 - 12;
      [0.35, 0.5, 0.42, 0.7, 0.6, 0.85, 1].forEach((v, i) => {
        const hgt = 110 * v * step(p, 0.3 + i * 0.05, 0.3) + Math.sin(t * 2 + i) * 3;
        fillRR(g, x + i * (bw + 12), by - hgt, bw, hgt, 6, i === 6 ? LIME : '#333');
      });
    },
  },
  video: {
    stats: [['WATCH TIME', 64, '+', '%'], ['HOOK RATE', 42, '', '%'], ['EDITS / MONTH', 30, '', '']],
    draw(g, b, p, t) {
      const x = b.x + 32, w = b.w - 64, ph = 236;
      const grad = g.createLinearGradient(x, b.y + 32, x + w, b.y + 32 + ph);
      grad.addColorStop(0, '#1d2a10'); grad.addColorStop(1, '#0a0a0a');
      rr(g, x, b.y + 32, w, ph, 16); g.fillStyle = grad; g.fill();
      dot(g, x + 28, b.y + 62, 8, '#ff3b3b');
      const secs = Math.floor(12 + p * 18);
      text(g, `00:00:${String(secs).padStart(2, '0')}`, x + 46, b.y + 70, `500 22px ${MONO}`, WHITE);
      const cx = x + w / 2, cy = b.y + 32 + ph / 2;
      dot(g, cx, cy, 40, 'rgba(255,255,255,0.14)');
      g.beginPath(); g.moveTo(cx - 12, cy - 20); g.lineTo(cx + 22, cy); g.lineTo(cx - 12, cy + 20); g.closePath(); g.fillStyle = WHITE; g.fill();
      // Timeline: two clip tracks and an audio waveform
      const ty = b.y + 300;
      const clips: [number, number, number, string][] = [
        [0, 0, 0.3, LIME], [0, 0.32, 0.22, LIME], [0, 0.56, 0.44, LIME],
        [1, 0.08, 0.4, '#5a5a5a'], [1, 0.52, 0.3, '#5a5a5a'],
      ];
      clips.forEach(([tr, s, len, c], i) => {
        const k = step(p, i * 0.06, 0.25);
        fillRR(g, x + w * s, ty + tr * 52, w * len * k - 4, 40, 8, c);
      });
      for (let i = 0; i < 60; i++) {
        const hgt = 8 + Math.abs(Math.sin(i * 0.7 + t * 3) * Math.cos(i * 0.23)) * 34;
        g.fillStyle = '#3a3a3a'; g.fillRect(x + i * (w / 60), ty + 140 - hgt / 2, w / 60 - 3, hgt);
      }
      const hx = x + w * clamp(p * 1.05);
      g.fillStyle = WHITE; g.fillRect(hx - 2, ty - 14, 4, 192);
      dot(g, hx, ty - 14, 8, WHITE);
    },
  },
  uiux: {
    stats: [['TASK SUCCESS', 94, '', '%'], ['DROP-OFF', 41, '−', '%'], ['SCREENS', 48, '', '']],
    draw(g, b, p) {
      const sw = 150, sh = 290, gap = (b.w - 64 - sw * 3) / 2, y = b.y + 60;
      const pos = Math.min(2, p * 2.6);
      const active = Math.min(2, Math.floor(pos + 0.5));
      for (let i = 0; i < 3; i++) {
        const x = b.x + 32 + i * (sw + gap);
        fillRR(g, x, y, sw, sh, 22, PANEL);
        strokeRR(g, x, y, sw, sh, 22, i === active ? LIME : LINE, i === active ? 3 : 2);
        fillRR(g, x + 20, y + 30, sw * 0.5, 12, 6, '#444');
        fillRR(g, x + 20, y + 60, sw - 40, 70, 10, DIM);
        fillRR(g, x + 20, y + 146, sw - 60, 10, 5, '#333');
        fillRR(g, x + 20, y + 166, sw - 80, 10, 5, '#333');
        fillRR(g, x + 20, y + sh - 62, sw - 40, 36, 18, i === active ? LIME : '#2a2a2a');
        if (i < 2) {
          const ax = x + sw + 10, ay = y + sh / 2;
          g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + gap - 20, ay); g.strokeStyle = i < active ? LIME : '#333'; g.lineWidth = 3; g.stroke();
          g.beginPath(); g.moveTo(ax + gap - 30, ay - 8); g.lineTo(ax + gap - 20, ay); g.lineTo(ax + gap - 30, ay + 8); g.stroke();
        }
      }
      // Cursor gliding to each screen's button
      const cx = b.x + 32 + pos * (sw + gap) + sw / 2 + 10;
      const cy = y + sh - 44;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, cy + 34); g.lineTo(cx + 10, cy + 25); g.lineTo(cx + 24, cy + 28); g.closePath();
      g.fillStyle = WHITE; g.fill(); g.strokeStyle = '#000'; g.lineWidth = 2; g.stroke();
      text(g, 'Wireframe → Prototype → Handoff', b.x + 32, b.y + b.h - 34, `400 20px ${MONO}`, MIST);
    },
  },
  branding: {
    stats: [['BRAND ASSETS', 120, '', '+'], ['GUIDELINE PAGES', 40, '', ''], ['TOUCHPOINTS', 18, '', '']],
    draw(g, b, p) {
      const cx = b.x + 170, cy = b.y + 190, s = step(p, 0, 0.5);
      g.lineWidth = 14; g.lineCap = 'round';
      g.beginPath(); g.arc(cx, cy, 110, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * s); g.strokeStyle = LIME; g.stroke();
      g.globalAlpha = baseA * step(p, 0.3);
      text(g, 'A', cx, cy + 46, `800 140px ${SANS}`, WHITE, 'center');
      text(g, '*', cx + 50, cy - 26, `800 60px ${SANS}`, LIME, 'center');
      g.globalAlpha = baseA;
      const sw: [string, string][] = [[LIME, '#9CFF33'], [WHITE, '#FFFFFF'], ['#262626', '#262626'], [MIST, '#8A8A8A']];
      sw.forEach(([c, hex], i) => {
        const k = step(p, 0.25 + i * 0.08);
        const x = b.x + 340, y = b.y + 70 + i * 74;
        g.globalAlpha = baseA * k;
        fillRR(g, x, y, 56, 56, 14, c);
        if (c === '#262626') strokeRR(g, x, y, 56, 56, 14, '#444');
        text(g, hex, x + 76, y + 36, `500 22px ${MONO}`, WHITE);
        g.globalAlpha = baseA;
      });
      g.globalAlpha = baseA * step(p, 0.6);
      text(g, 'Aa', b.x + 40, b.y + b.h - 40, `800 92px ${SANS}`, WHITE);
      text(g, 'Inter · 800 / 400', b.x + 180, b.y + b.h - 56, `400 22px ${MONO}`, MIST);
      g.globalAlpha = baseA;
    },
  },
  graphic: {
    stats: [['CREATIVES / MONTH', 60, '', ''], ['FORMATS', 12, '', ''], ['TURNAROUND', 48, '', 'h']],
    draw(g, b, p) {
      const ax = b.x + 32, ay = b.y + 32, aw = 400, ah = b.h - 64;
      fillRR(g, ax, ay, aw, ah, 12, '#f2efe8');
      const k1 = step(p, 0, 0.3), k2 = step(p, 0.15, 0.3), k3 = step(p, 0.3, 0.3), k4 = step(p, 0.45, 0.3);
      dot(g, ax + 270 + (1 - k1) * 120, ay + 130, 90 * k1, LIME);
      g.save(); g.translate(ax + 130, ay + 250); g.rotate(-0.3 * k2 + (1 - k2) * 1.2);
      g.fillStyle = '#111'; g.fillRect(-70 * k2, -70 * k2, 140 * k2, 140 * k2); g.restore();
      g.globalAlpha = baseA * k3;
      g.beginPath(); g.moveTo(ax + 320, ay + 236); g.lineTo(ax + 372, ay + 320); g.lineTo(ax + 268, ay + 320); g.closePath();
      g.strokeStyle = '#111'; g.lineWidth = 6; g.stroke();
      g.globalAlpha = baseA * k4;
      text(g, 'SUMMER', ax + 28, ay + ah - 70, `800 54px ${SANS}`, '#111');
      text(g, 'DROP*', ax + 28, ay + ah - 20, `800 54px ${SANS}`, '#111');
      g.globalAlpha = baseA;
      // Layers panel
      const lx = ax + aw + 24, lw = b.x + b.w - 32 - lx;
      text(g, 'LAYERS', lx, ay + 22, `500 18px ${MONO}`, MIST);
      ['Headline', 'Triangle', 'Square', 'Circle', 'Background'].forEach((n, i) => {
        const y = ay + 44 + i * 62, on = p > 0.1 + (4 - i) * 0.1;
        fillRR(g, lx, y, lw, 50, 10, on ? DIM : PANEL);
        dot(g, lx + 22, y + 25, 6, on ? LIME : '#333');
        text(g, n, lx + 40, y + 33, `500 20px ${SANS}`, on ? WHITE : MIST);
      });
    },
  },
  ecommerce: {
    stats: [['CONVERSION', 3.8, '', '%'], ['ORDERS', 1240, '', ''], ['CARTS RECOVERED', 18, '', '%']],
    draw(g, b, p, t) {
      const x = b.x + 32, y = b.y + 32, cw = 260;
      fillRR(g, x, y, cw, b.h - 64, 18, PANEL);
      strokeRR(g, x, y, cw, b.h - 64, 18, LINE);
      const grad = g.createLinearGradient(x, y, x, y + 220);
      grad.addColorStop(0, '#2a3a18'); grad.addColorStop(1, '#141414');
      rr(g, x + 16, y + 16, cw - 32, 220, 12); g.fillStyle = grad; g.fill();
      fillRR(g, x + cw / 2 - 40, y + 70, 80, 130, 16, '#d9a441');
      fillRR(g, x + cw / 2 - 46, y + 56, 92, 24, 8, '#f4f4f4');
      text(g, 'Pure Honey · 500g', x + 18, y + 274, `600 22px ${SANS}`, WHITE);
      [0, 1, 2, 3, 4].forEach((i) => text(g, '★', x + 18 + i * 24, y + 306, `400 20px ${SANS}`, LIME));
      const pressed = p > 0.35 && p < 0.42;
      fillRR(g, x + 18, y + b.h - 64 - 76, cw - 36, 56, 28, pressed ? '#7bd11f' : LIME);
      text(g, p > 0.38 ? 'Added ✓' : 'Add to cart', x + cw / 2, y + b.h - 64 - 40, `700 22px ${SANS}`, '#000', 'center');
      // Cart + order toast
      const rx = x + cw + 28, rw = b.x + b.w - 32 - rx;
      strokeRR(g, rx, y, rw, 64, 14, LINE);
      text(g, 'Cart', rx + 20, y + 41, `600 22px ${SANS}`, WHITE);
      const n = p > 0.38 ? (p > 0.6 ? 3 : 2) : 1;
      dot(g, rx + rw - 36, y + 32, 18, LIME);
      text(g, String(n), rx + rw - 36, y + 40, `800 20px ${SANS}`, '#000', 'center');
      const k = step(p, 0.65);
      g.globalAlpha = baseA * k;
      fillRR(g, rx, y + 88 + (1 - k) * 14, rw, 64, 14, '#121a0a');
      check(g, rx + 30, y + 120 + (1 - k) * 14, 18, LIME);
      text(g, 'Order placed · COD', rx + 54, y + 128 + (1 - k) * 14, `600 21px ${SANS}`, WHITE);
      g.globalAlpha = baseA;
      // Orders sparkline
      g.beginPath();
      for (let i = 0; i <= 40; i++) {
        const u = i / 40 * step(p, 0.2, 0.7);
        const px = rx + u * rw, py = y + b.h - 90 - Math.pow(u, 1.6) * 150 - Math.sin(u * 18 + t) * 6;
        i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
      }
      g.strokeStyle = LIME; g.lineWidth = 5; g.lineCap = 'round'; g.stroke();
      text(g, 'ORDERS / WEEK', rx, y + 196, `500 18px ${MONO}`, MIST);
    },
  },
  apps: {
    stats: [['STORE RATING', 4.8, '', '/5'], ['PLATFORMS', 2, '', ''], ['CRASH-FREE', 99.9, '', '%']],
    draw(g, b, p) {
      const pw = 230, ph = b.h - 48, x = b.x + 60, y = b.y + 24;
      fillRR(g, x, y, pw, ph, 36, '#000');
      strokeRR(g, x, y, pw, ph, 36, '#3a3a3a', 4);
      fillRR(g, x + pw / 2 - 40, y + 14, 80, 22, 11, '#1a1a1a');
      text(g, 'Today', x + 24, y + 84, `800 30px ${SANS}`, WHITE);
      [0, 1, 2].forEach((i) => {
        const k = step(p, 0.05 + i * 0.1);
        g.globalAlpha = baseA * k;
        fillRR(g, x + 20, y + 110 + i * 96 + (1 - k) * 12, pw - 40, 80, 16, i === 0 ? '#1d2a10' : DIM);
        fillRR(g, x + 36, y + 130 + i * 96 + (1 - k) * 12, 90, 12, 6, i === 0 ? LIME : '#444');
        fillRR(g, x + 36, y + 154 + i * 96 + (1 - k) * 12, 130, 10, 5, '#333');
        g.globalAlpha = baseA;
      });
      fillRR(g, x + 20, y + ph - 76, pw - 40, 52, 26, LIME);
      // Push notification slides in
      const k = step(p, 0.5, 0.2);
      const ny = y + 44 - (1 - k) * 80;
      g.save(); rr(g, x, y, pw, ph, 36); g.clip();
      fillRR(g, x + 12, ny, pw - 24, 70, 16, 'rgba(40,40,40,0.96)');
      dot(g, x + 40, ny + 35, 12, LIME);
      text(g, 'New booking', x + 62, ny + 30, `700 18px ${SANS}`, WHITE);
      text(g, 'Today · 9:30', x + 62, ny + 54, `400 16px ${SANS}`, MIST);
      g.restore();
      // Platforms and rating
      const rx = x + pw + 60;
      ['iOS', 'Android'].forEach((s, i) => {
        const kk = step(p, 0.2 + i * 0.1);
        g.globalAlpha = baseA * kk;
        strokeRR(g, rx, y + 40 + i * 76, 190, 58, 29, i === 0 ? WHITE : LIME);
        text(g, s, rx + 95, y + 78 + i * 76, `600 24px ${SANS}`, WHITE, 'center');
        g.globalAlpha = baseA;
      });
      g.globalAlpha = baseA * step(p, 0.4);
      [0, 1, 2, 3, 4].forEach((i) => text(g, '★', rx + i * 34, y + 250, `400 30px ${SANS}`, LIME));
      text(g, '4.8 on the stores', rx, y + 290, `400 20px ${MONO}`, MIST);
      g.globalAlpha = baseA;
    },
  },
  content: {
    stats: [['ARTICLES / MONTH', 12, '', ''], ['ORGANIC READS', 140, '+', '%'], ['LANGUAGES', 2, '', '']],
    draw(g, b, p, t) {
      const x = b.x + 32, y = b.y + 32, dw = 360, dh = b.h - 64;
      fillRR(g, x, y, dw, dh, 14, PANEL);
      strokeRR(g, x, y, dw, dh, 14, LINE);
      text(g, 'How to choose', x + 28, y + 58, `800 30px ${SANS}`, WHITE);
      text(g, 'a web studio', x + 28, y + 94, `800 30px ${SANS}`, WHITE);
      const lines = [0.92, 0.8, 0.88, 0.6, 0.9, 0.75, 0.85, 0.5];
      const shown = p * 1.2 * lines.length;
      lines.forEach((v, i) => {
        const k = clamp(shown - i);
        if (k <= 0) return;
        fillRR(g, x + 28, y + 132 + i * 34, (dw - 56) * v * k, 12, 6, i === 3 ? LIME : '#3a3a3a');
        if (k < 1 && Math.sin(t * 10) > 0) { g.fillStyle = WHITE; g.fillRect(x + 32 + (dw - 56) * v * k, y + 124 + i * 34, 3, 26); }
      });
      // Content calendar
      const cx = x + dw + 32, cw = b.x + b.w - 32 - cx, cell = cw / 7;
      text(g, 'CONTENT CALENDAR', cx, y + 22, `500 18px ${MONO}`, MIST);
      for (let i = 0; i < 28; i++) {
        const px = cx + (i % 7) * cell + cell / 2, py = y + 64 + Math.floor(i / 7) * 62;
        fillRR(g, px - cell / 2 + 4, py - 24, cell - 8, 50, 10, '#171717');
        if ([1, 3, 5, 9, 11, 14, 16, 20, 22, 24, 27].includes(i) && p * 30 > i) dot(g, px, py, 9, i % 4 === 0 ? WHITE : LIME);
      }
      text(g, 'Blog · Reels · Posts', cx, y + dh - 10, `400 18px ${MONO}`, MIST);
    },
  },
  consulting: {
    stats: [['QUICK WINS', 14, '', ''], ['ROADMAP', 90, '', ' days'], ['PRIORITIES', 3, '', '']],
    draw(g, b, p) {
      const steps = ['Audit what you have', 'Fix the quick wins', 'Agree the roadmap', 'Grow and measure'];
      const x = b.x + 70, y0 = b.y + 70, gap = (b.h - 150) / 3;
      g.fillStyle = '#2a2a2a'; g.fillRect(x - 3, y0, 6, gap * 3);
      g.fillStyle = LIME; g.fillRect(x - 3, y0, 6, gap * 3 * clamp(p * 1.15));
      steps.forEach((s, i) => {
        const done = p * 1.15 >= i / 3 + 0.02;
        const y = y0 + i * gap;
        dot(g, x, y, 24, done ? LIME : '#2a2a2a');
        if (done) check(g, x, y, 22, '#000');
        text(g, `0${i + 1}`, x + 52, y - 4, `500 18px ${MONO}`, done ? LIME : MIST);
        text(g, s, x + 52, y + 24, `700 28px ${SANS}`, done ? WHITE : MIST);
      });
    },
  },
};

const FALLBACK: Demo = DEMOS.web;

function wrapTitle(g: G, s: string, maxW: number): { size: number; lines: string[] } {
  const words = s.toUpperCase().split(' ');
  for (let size = 112; size >= 56; size -= 4) {
    g.font = `800 ${size}px ${SANS}`;
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (g.measureText(next).width + size * 0.6 > maxW && cur) { lines.push(cur); cur = w; } else cur = next;
    }
    lines.push(cur);
    if (lines.length <= 2 && lines.every((l) => g.measureText(l).width + size * 0.6 <= maxW)) return { size, lines };
  }
  return { size: 56, lines: [s.toUpperCase()] };
}

function wrapText(g: G, s: string, maxW: number, maxLines: number): string[] {
  const lines: string[] = [];
  let cur = '';
  for (const w of s.split(' ')) {
    const next = cur ? `${cur} ${w}` : w;
    if (g.measureText(next).width > maxW && cur) { lines.push(cur); cur = w; } else cur = next;
  }
  lines.push(cur);
  return lines.slice(0, maxLines);
}

const fmt = (v: number, target: number) => (target % 1 ? v.toFixed(1) : Math.round(v).toLocaleString('en-GB'));

/** Draws the dashboard at clock time `t` (seconds) onto a canvas of any size. */
export function drawScreen(g: G, cw: number, ch: number, t: number) {
  const W = DESIGN_W, H = DESIGN_H;
  g.setTransform(cw / W, 0, 0, ch / H, 0, 0);
  g.globalAlpha = 1;
  g.textBaseline = 'alphabetic';

  const n = services.length;
  const idx = Math.floor(t / SLIDE) % n;
  const lt = t % SLIDE;
  const svc = services[idx];
  const demo = DEMOS[svc.slug] ?? FALLBACK;
  const enter = ease(lt / 0.5);
  const exit = clamp((SLIDE - lt) / 0.35);
  const a = Math.min(enter, exit);
  const p = ease((lt - 0.15) / 2.3);

  // Background + soft lime glow behind the demo panel
  g.fillStyle = '#070707';
  g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(1220, 360, 0, 1220, 360, 620);
  glow.addColorStop(0, 'rgba(156,255,51,0.10)');
  glow.addColorStop(1, 'rgba(156,255,51,0)');
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,0.035)'; g.lineWidth = 1;
  for (let x = 64; x < W; x += 96) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x, H); g.stroke(); }

  // Browser chrome
  g.fillStyle = '#131313'; g.fillRect(0, 0, W, 64);
  [0, 1, 2].forEach((i) => dot(g, 40 + i * 28, 32, 8, '#3a3a3a'));
  fillRR(g, 150, 14, 520, 36, 18, '#0b0b0b');
  text(g, `arcsteadstudio.com/services/${svc.slug}`, 174, 39, `400 20px ${MONO}`, MIST);
  fillRR(g, W - 152, 16, 112, 32, 16, '#1d2a10');
  dot(g, W - 130, 32, 6, Math.sin(t * 4) > -0.3 ? LIME : '#4a7a18');
  text(g, 'LIVE', W - 114, 39, `600 18px ${MONO}`, LIME);

  g.globalAlpha = a;
  const rise = (1 - enter) * 22;

  // Left column: number, name, one-line pitch
  text(g, `${String(idx + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}  —  SERVICE`, 64, 140 + rise, `500 22px ${MONO}`, LIME);
  const { size, lines } = wrapTitle(g, svc.name, 760);
  lines.forEach((l, i) => {
    const y = 140 + size * 0.95 * (i + 1) + 6 + rise * (1 + i * 0.4);
    text(g, l, 64, y, `800 ${size}px ${SANS}`, WHITE);
    if (i === lines.length - 1) {
      g.font = `800 ${size}px ${SANS}`;
      text(g, '*', 64 + g.measureText(l).width + 10, y, `800 ${size}px ${SANS}`, LIME);
    }
  });
  const titleBottom = 140 + size * 0.95 * lines.length + 6;
  g.font = `400 30px ${SANS}`;
  wrapText(g, svc.summary.split(' — ')[0], 720, 3).forEach((l, i) =>
    text(g, l, 64, titleBottom + 62 + i * 42 + rise * 1.6, `400 30px ${SANS}`, '#bdbdbd'));

  // Right: the service demo panel
  const box: Box = { x: 880, y: 104, w: 656, h: 520 };
  fillRR(g, box.x, box.y + rise, box.w, box.h, 26, PANEL);
  strokeRR(g, box.x, box.y + rise, box.w, box.h, 26, LINE);
  g.save();
  rr(g, box.x, box.y + rise, box.w, box.h, 26); g.clip();
  g.translate(0, rise);
  baseA = a;
  demo.draw(g, box, p, t);
  g.restore();
  g.globalAlpha = a;

  // Stat tiles
  const tw = (W - 128 - 48) / 3;
  demo.stats.forEach(([label, v, pre, suf], i) => {
    const x = 64 + i * (tw + 24), y = 660 + rise * (1.2 + i * 0.3);
    fillRR(g, x, y, tw, 172, 22, PANEL);
    strokeRR(g, x, y, tw, 172, 22, LINE);
    text(g, label, x + 28, y + 46, `500 20px ${MONO}`, MIST);
    const shown = v * ease((lt - 0.3 - i * 0.12) / 1.6);
    text(g, `${pre}${fmt(shown, v)}${suf}`, x + 28, y + 136, `800 76px ${SANS}`, i === 0 ? LIME : WHITE);
  });
  g.globalAlpha = 1;

  // Pager: one segment per service, the active one filling over its slide
  const next = services[(idx + 1) % n];
  text(g, 'ALL SERVICES', 64, 896, `500 18px ${MONO}`, MIST);
  text(g, `NEXT  →  ${next.name.toUpperCase()}`, W - 64, 896, `500 18px ${MONO}`, MIST, 'right');
  const segW = (W - 128 - (n - 1) * 8) / n;
  for (let i = 0; i < n; i++) {
    const x = 64 + i * (segW + 8);
    fillRR(g, x, 918, segW, 8, 4, '#222');
    const f = i < idx ? 1 : i === idx ? lt / SLIDE : 0;
    if (f > 0) fillRR(g, x, 918, Math.max(8, segW * f), 8, 4, i === idx ? LIME : '#4a4a4a');
  }
}

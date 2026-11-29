import { CanvasTexture, SRGBColorSpace } from 'three/webgpu';

const WORDS = ['AI', 'WEB', 'SEO', 'SOCIAL'];
const LIME = '#9cff33';

/**
 * The device "screen": an animated 2D canvas (studio UI mock) used as a texture.
 * Cycles the four services, draws a growing lime growth curve and live counters.
 */
export function createScreenTexture(w = 1280, h = 800) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  let acc = 0;

  const draw = (t: number) => {
    g.fillStyle = '#070707';
    g.fillRect(0, 0, w, h);

    // top bar
    g.fillStyle = '#161616';
    g.fillRect(0, 0, w, 56);
    ['#3a3a3a', '#3a3a3a', '#3a3a3a'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(36 + i * 26, 28, 7, 0, Math.PI * 2); g.fill(); });
    g.fillStyle = '#8a8a8a';
    g.font = '500 20px "JetBrains Mono", monospace';
    g.fillText('arcvane.studio / live', 140, 35);

    // grid
    g.strokeStyle = 'rgba(255,255,255,0.06)';
    g.lineWidth = 1;
    for (let x = 64; x < w; x += 96) { g.beginPath(); g.moveTo(x, 80); g.lineTo(x, h - 40); g.stroke(); }
    for (let y = 120; y < h - 40; y += 96) { g.beginPath(); g.moveTo(40, y); g.lineTo(w - 40, y); g.stroke(); }

    // cycling service word
    const idx = Math.floor(t / 1.8) % WORDS.length;
    const phase = (t % 1.8) / 1.8;
    const a = phase < 0.12 ? phase / 0.12 : phase > 0.88 ? (1 - phase) / 0.12 : 1;
    g.globalAlpha = a;
    g.fillStyle = '#ffffff';
    g.font = '800 190px Inter, "Inter Variable", system-ui, sans-serif';
    g.fillText(WORDS[idx], 64, 330 + (1 - a) * 20);
    g.fillStyle = LIME;
    g.fillText('*', 64 + g.measureText(WORDS[idx]).width + 8, 330 + (1 - a) * 20);
    g.globalAlpha = 1;

    // growth curve
    const prog = Math.min(1, (t % 6) / 4);
    g.strokeStyle = LIME;
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.beginPath();
    const x0 = 64, x1 = w - 360, y0 = h - 90, y1 = 430;
    for (let i = 0; i <= 60 * prog; i++) {
      const u = i / 60;
      const x = x0 + (x1 - x0) * u;
      const y = y0 - (y0 - y1) * Math.pow(u, 2.2) - Math.sin(u * 14) * 10 * (1 - u);
      i === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.stroke();

    // counters
    const stats: [string, number, string][] = [['TRAFFIC', 312, '%'], ['LEADS', 148, '+'], ['SPEED', 98, '/100']];
    stats.forEach(([label, v, suf], i) => {
      const y = 440 + i * 112;
      g.fillStyle = '#8a8a8a';
      g.font = '500 18px "JetBrains Mono", monospace';
      g.fillText(label, w - 300, y);
      g.fillStyle = i === 0 ? LIME : '#ffffff';
      g.font = '700 58px Inter, "Inter Variable", system-ui, sans-serif';
      g.fillText(`${Math.round(v * prog)}${suf}`, w - 300, y + 60);
    });
    tex.needsUpdate = true;
  };

  draw(0);
  return {
    texture: tex,
    /** Redraws at ~30 fps. */
    update(dt: number, t: number) {
      acc += dt;
      if (acc < 1 / 30) return;
      acc = 0;
      draw(t);
    },
    dispose() { tex.dispose(); },
  };
}

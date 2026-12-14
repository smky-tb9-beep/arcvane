import {
  Scene, PerspectiveCamera, InstancedMesh, BoxGeometry, MeshStandardNodeMaterial, AmbientLight, DirectionalLight, PointLight,
  Color, Matrix4, Quaternion, Vector3, Euler, DynamicDrawUsage, Group,
} from 'three/webgpu';
import { createRenderer } from './renderer';
import { themeColor } from './themeColor';
import type { Tier } from './quality';
import { WORDMARK_PARTS } from '../../lib/seo';

/**
 * Hero wordmark as 3D pixels: ARC*STEAD (WORDMARK_PARTS) sampled into a grid and built from instanced cubes.
 *  - Intro: the pixels fly in from deep space and assemble left to right.
 *  - Idle: a slow wave runs through the cubes' depth; the word tilts towards the pointer.
 *  - Scroll: the halves slide apart (by the same pixel offset the page uses for the dark opening) and
 *    flake away into pixels; the lime asterisk turns and moves back, then the camera dives into its
 *    centre pixel until that one cube fills the screen in the About section's colour, the moment the
 *    page hands over to "Engineered for / attention.".
 * The world is laid out in "cell" units mapped 1:1 to screen pixels / cell size at z = 0, so the
 * cubes sit exactly over the (now invisible) HTML wordmark.
 */
export type VoxelState = { split: number; p: number };
export type VoxelScene = {
  /** Lay the word over this screen rectangle (the HTML wordmark's letters, in viewport px). */
  layout(rect: { left: number; top: number; width: number; height: number }, starPx: { left: number; width: number }): void;
  setPointer(x: number, y: number): void;
  startIntro(): void;
  render(dt: number, t: number, s: VoxelState): void;
  resize(): void;
  refreshColors(): void;
  dispose(): void;
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const span = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const easeOut = (t: number) => 1 - (1 - t) ** 4;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const smooth = (t: number) => t * t * (3 - 2 * t);

type Cells = { x: Float32Array; y: Float32Array; group: Uint8Array; cols: number; rows: number };

/** Rasterise the wordmark (same font, weight and tracking as the CSS) and keep the filled cells. */
function sampleWord(cols: number): Cells {
  const fs = 400;
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  const font = (w: number) => `${w} ${fs}px "Inter Variable", Inter, system-ui, sans-serif`;
  const track = -0.04 * fs;
  ctx.font = font(800);
  const [A, B] = WORDMARK_PARTS;
  const wArc = ctx.measureText(A).width + track * A.length;
  const wVane = ctx.measureText(B).width + track * B.length;
  ctx.font = font(700);
  const wStar = ctx.measureText('*').width + track;
  const W = Math.ceil(wArc + wStar + wVane), H = Math.ceil(fs * 0.8);
  c.width = W; c.height = H;
  const ctx2 = c.getContext('2d', { willReadFrequently: true })!;
  ctx2.fillStyle = '#000';
  ctx2.textBaseline = 'alphabetic';
  (ctx2 as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${track}px`;
  const base = fs * 0.765; // where the CSS puts the baseline in a 0.8em line box (Inter: ascent 0.97, descent 0.24)
  ctx2.font = font(800); ctx2.fillText(A, 0, base);
  ctx2.font = font(700); ctx2.fillText('*', wArc, base - fs * 0.02);
  ctx2.font = font(800); ctx2.fillText(B, wArc + wStar, base);
  const data = ctx2.getImageData(0, 0, W, H).data;
  const cell = W / cols;
  const rows = Math.round(H / cell);
  const xs: number[] = [], ys: number[] = [], gs: number[] = [];
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      const px = Math.min(W - 1, Math.floor((k + 0.5) * cell)), py = Math.min(H - 1, Math.floor((r + 0.5) * cell));
      if (data[(py * W + px) * 4 + 3] > 110) {
        xs.push(k + 0.5); ys.push(r + 0.5);
        const xpx = (k + 0.5) * cell;
        gs.push(xpx < wArc ? 0 : xpx < wArc + wStar ? 1 : 2);
      }
    }
  }
  return { x: Float32Array.from(xs), y: Float32Array.from(ys), group: Uint8Array.from(gs), cols, rows };
}

export async function createVoxelScene(canvas: HTMLCanvasElement, tier: Exclude<Tier, 'static'>): Promise<VoxelScene> {
  const gl = await createRenderer(canvas, tier);
  const { renderer } = gl;
  const scene = new Scene();
  const camera = new PerspectiveCamera(24, 1, 1, 4000);
  const fovT = Math.tan((24 * Math.PI) / 360);

  // Fewer, chunkier pixels on phones: a third of the cubes to animate each frame, and it still reads as the word.
  const cols = innerWidth < 480 ? 76 : innerWidth < 760 ? 92 : tier === 'high' ? 150 : 120;
  const cells = sampleWord(cols);
  const N = cells.x.length;

  // Per-cube randoms: delay, scatter direction, spin.
  const rnd = new Float32Array(N * 4);
  for (let i = 0; i < rnd.length; i++) rnd[i] = Math.random();

  const geo = new BoxGeometry(0.84, 0.84, 0.84);
  const ink = new MeshStandardNodeMaterial({ roughness: 0.55, metalness: 0.1 });
  const lime = new MeshStandardNodeMaterial({ roughness: 0.35, metalness: 0.05 });
  const idxInk: number[] = [], idxStar: number[] = [];
  for (let i = 0; i < N; i++) (cells.group[i] === 1 ? idxStar : idxInk).push(i);
  // The asterisk's centre (cell space) and the pixel nearest to it: the one the camera dives into.
  let scx = 0, scy = 0;
  idxStar.forEach((i) => { scx += cells.x[i]; scy += cells.y[i]; });
  scx /= Math.max(1, idxStar.length); scy /= Math.max(1, idxStar.length);
  let tgt = idxStar[0] ?? 0, best = Infinity;
  idxStar.forEach((i) => { const d = (cells.x[i] - scx) ** 2 + (cells.y[i] - scy) ** 2; if (d < best) { best = d; tgt = i; } });
  const tgtPos = new Vector3();
  const meshInk = new InstancedMesh(geo, ink, idxInk.length);
  const meshStar = new InstancedMesh(geo, lime, idxStar.length);
  [meshInk, meshStar].forEach((m) => { m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; });
  const word = new Group();
  word.add(meshInk, meshStar);
  scene.add(word);

  scene.add(new AmbientLight(0xffffff, 0.9));
  const key = new DirectionalLight(0xffffff, 2.4);
  key.position.set(-0.6, 1, 1.4);
  scene.add(key);
  const rim = new DirectionalLight(0xffffff, 0.8);
  rim.position.set(1, -0.4, 0.6);
  scene.add(rim);
  const glow = new PointLight(0xffffff, 0, 0, 1.2);
  scene.add(glow);

  const accent = new Color(), tone = new Color(), black = new Color(0, 0, 0);
  const refreshColors = () => {
    accent.set(themeColor('--c-accent', '#9cff33'));
    tone.set(themeColor('--tone-ink-bg', '#232427'));
    const inkC = new Color(themeColor('--c-ink', '#121212'));
    ink.color.copy(inkC);
    // Near-black cubes need a lift to show their faces; light cubes need to stay light.
    const dark = inkC.r + inkC.g + inkC.b < 0.6;
    ink.emissive.copy(inkC).multiplyScalar(dark ? 0 : 0.35);
    ink.roughness = dark ? 0.4 : 0.6;
    ink.metalness = dark ? 0.35 : 0.05;
    lime.color.copy(accent);
    lime.emissive.copy(accent).multiplyScalar(0.55);
    glow.color.copy(accent);
  };
  refreshColors();

  // Layout: cells → world units. 1 unit = one cell; z = 0 maps 1 unit to `cellPx` screen pixels.
  let cellPx = 8, ox = 0, oy = 0, starCx = 0, Dcam = 300;
  // Size from the canvas itself (the 100svh hero stage), not the window: on phones the window grows and
  // shrinks with the browser toolbar, which used to stretch the word and pull it off the HTML letters.
  const size = () => { vw = canvas.clientWidth || innerWidth; vh = canvas.clientHeight || innerHeight; };
  let vw = innerWidth, vh = innerHeight;
  size();
  const place = () => {
    const D = (vh / 2 / cellPx) / fovT;
    Dcam = D;
    camera.position.set(0, 0, D);
    camera.aspect = vw / vh;
    camera.near = Math.max(1, D - 400); camera.far = D + 600;
    camera.updateProjectionMatrix();
  };
  const toWorldX = (px: number) => (px - vw / 2) / cellPx;
  const toWorldY = (py: number) => -(py - vh / 2) / cellPx;

  let px = 0, py = 0, tx = 0, ty = 0;
  let introStart = -1, now = 0;
  const m = new Matrix4(), q = new Quaternion(), e = new Euler(), v = new Vector3(), s = new Vector3();

  function writeCube(mesh: InstancedMesh, slot: number, i: number, t: number, st: VoxelState, intro: number) {
    const g = cells.group[i];
    const r0 = rnd[i * 4], r1 = rnd[i * 4 + 1], r2 = rnd[i * 4 + 2], r3 = rnd[i * 4 + 3];
    const hx = ox + cells.x[i], hy = oy - cells.y[i];

    // Intro: fly in from deep space, left to right.
    const nx = cells.x[i] / cells.cols;
    const ti = easeOut(clamp01((intro - nx * 0.55 - r0 * 0.25) / 0.7));
    let x = hx + (r1 - 0.5) * 60 * (1 - ti);
    let y = hy + (r2 - 0.5) * 30 * (1 - ti);
    let z = -260 * (1 - ti) * (0.4 + r3);
    let scale = ti;
    let spin = (1 - ti) * 6 * (r1 - 0.5);
    let rz = 0;

    // Idle depth wave.
    z += Math.sin(t * 1.1 + cells.x[i] * 0.09 + cells.y[i] * 0.12) * 0.9 * ti * (1 - span(st.p, 0.2, 0.4));

    // Scroll: halves slide apart and flake into pixels; the star holds, then bursts towards the viewer.
    const shift = st.split / cellPx;
    if (g !== 1) {
      const dir = g === 0 ? -1 : 1;
      x += dir * shift;
      const d = easeOut(span(st.p, 0.04 + r0 * 0.18, 0.2 + r0 * 0.2));
      x += dir * d * (8 + r1 * 40);
      y += (r2 - 0.5) * d * 50;
      z += d * (20 + r3 * 90);
      spin += d * 5 * (r1 - 0.5);
      scale *= 1 - d;
    } else {
      // The asterisk turns a quarter and moves back, ready for the dive.
      const b = easeInOut(span(st.p, 0.1, 0.38));
      const cxw = ox + scx, cyw = oy - scy;
      const lx = x - cxw, ly = y - cyw, a = b * Math.PI * 0.5;
      x = cxw + lx * Math.cos(a) - ly * Math.sin(a);
      y = cyw + lx * Math.sin(a) + ly * Math.cos(a);
      z -= 40 * b;
      rz = a; // each pixel turns with the asterisk and keeps a flat face to the camera
      if (i === tgt) tgtPos.set(x, y, z);
    }

    v.set(x, y, z);
    e.set(spin * 0.7, spin, spin * 0.3 + rz);
    q.setFromEuler(e);
    s.setScalar(Math.max(0.0001, scale));
    m.compose(v, q, s);
    mesh.setMatrixAt(slot, m);
  }

  return {
    layout(rect, star) {
      size();
      cellPx = rect.width / cells.cols;
      ox = toWorldX(rect.left);
      // Centre the sampled rows on the HTML letters' box.
      const midY = rect.top + rect.height / 2;
      oy = toWorldY(midY) + cells.rows / 2;
      starCx = toWorldX(star.left + star.width / 2);
      place();
      renderer.setSize(vw, vh, false);
    },
    setPointer(x, y) { tx = x; ty = y; },
    startIntro() { if (introStart < 0) introStart = now; },
    render(dt, t, st) {
      now = t;
      const intro = introStart < 0 ? 0 : (t - introStart) / 2.1;
      const k = 1 - Math.pow(1 - 0.06, dt * 60);
      px += (tx - px) * k; py += (ty - py) * k;
      const calm = 1 - span(st.p, 0, 0.2);
      word.rotation.y = (px * 0.16 + Math.sin(t * 0.35) * 0.04) * calm;
      word.rotation.x = (py * 0.1 + Math.sin(t * 0.5) * 0.02) * calm;
      idxInk.forEach((i, slot) => writeCube(meshInk, slot, i, t, st, intro));
      idxStar.forEach((i, slot) => writeCube(meshStar, slot, i, t, st, intro));
      meshInk.instanceMatrix.needsUpdate = true;
      meshStar.instanceMatrix.needsUpdate = true;

      // Dive: the camera flies into the centre pixel (log-distance so the approach keeps accelerating)
      // while that pixel turns to the About section's colour; at the end it fills the whole screen.
      const dv = smooth(span(st.p, 0.36, 0.86));
      word.updateMatrixWorld();
      const T = tgtPos.clone().applyMatrix4(word.matrixWorld);
      const start = Dcam - T.z, end = 0.5;
      const dist = start * Math.pow(end / start, dv);
      const kx = Math.min(1, dv * 1.8);
      camera.position.set(T.x * kx, T.y * kx, T.z + dist);
      camera.near = Math.max(0.02, Math.min(1, dist * 0.3));
      camera.updateProjectionMatrix();
      const c = span(st.p, 0.6, 0.82);
      lime.color.copy(accent).lerp(black, c);
      lime.emissive.copy(accent).multiplyScalar(0.55).lerp(tone, c);
      lime.roughness = 0.35 + 0.65 * c;
      // The asterisk lights the cubes around it as it bursts.
      glow.position.set(ox + scx, oy - scy, 30);
      glow.intensity = 9000 * span(st.p, 0.05, 0.3) * (1 - span(st.p, 0.38, 0.55));
      renderer.render(scene, camera);
    },
    resize() { size(); place(); renderer.setSize(vw, vh, false); },
    refreshColors,
    dispose() {
      geo.dispose(); ink.dispose(); lime.dispose();
      meshInk.dispose(); meshStar.dispose();
      gl.dispose();
    },
  };
}

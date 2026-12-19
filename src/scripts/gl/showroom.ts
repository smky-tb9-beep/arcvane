import {
  Scene, PerspectiveCamera, Group, Mesh, Shape, ExtrudeGeometry, ShapeGeometry, PlaneGeometry, SphereGeometry, CylinderGeometry,
  MeshPhysicalNodeMaterial, MeshBasicNodeMaterial, AmbientLight, DirectionalLight, Color, MathUtils, Vector2, Vector3,
  TextureLoader, CanvasTexture, SRGBColorSpace, PMREMGenerator, Box3, Raycaster,
  type Texture, type BufferGeometry, type Material,
} from 'three/webgpu';
import { texture, uv, uniform, mix, abs, float, smoothstep, vec2, vec3, reflector } from 'three/tsl';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { createRenderer } from './renderer';
import type { Tier } from './quality';
import { themeColor } from './themeColor';

export type Kind = 'monitor' | 'desktop' | 'laptop' | 'tablet' | 'phone' | 'tv' | 'watch';
/** `full` / `mobileFull`: whole-page captures the hero screen scrolls through on hover. */
export type Item = { set: Kind[]; shots: string[]; mobile: string; full: string; mobileFull: string; title: string; thumb?: string; mobileThumb?: string };
export type Showroom = {
  /** Scroll time in timeline units: set i is centre stage around i + 0.5; the finale line-up runs after n. */
  setTime(t: number): void;
  /** Pointer in normalised coords (-1..1). */
  setPointer(x: number, y: number): void;
  /** Current brand light colour as #rrggbb, for page elements that glow with the scene. */
  glow(): string;
  /** Pointer over the canvas in normalised device coords; returns what it is over. */
  hover(x: number, y: number): 'screen' | 'device' | null;
  /** Drag-to-spin by a pointer delta in px; `release` lets the set spring back to its pose. */
  drag(dx: number, dy: number): void;
  release(): void;
  /** Fly the camera into the screen of the set on stage; resolves when it fills the view. */
  zoom(): Promise<void>;
  resetZoom(): void;
  /** Canvas-px anchor points around the hero's screen (top-right, left upper, left lower), for callouts. */
  anchors(): { x: number; y: number }[];
  render(dt: number, t: number): void;
  resize(): void;
  dispose(): void;
};

/** A screen that crossfades between images by swapping sampler values (no shader rebuild). */
/** `reveal` opens the picture from a centre line (power-on); `flash` washes it toward white. */
type U<T = number> = { value: T };
type Screen = {
  a: ReturnType<typeof texture>; b: ReturnType<typeof texture>; f: U; reveal: U; flash: U; texs: Texture[]; idx: number; clock: number; fading: number;
  mesh: Mesh; aspect: number;
  /** whole-page scroll shown on hover: `mix` fades it in, `pos` 0 (top) → 1 (bottom) */
  tall: { t: ReturnType<typeof texture>; rep: U; off: U; mix: U; ready: boolean; pos: number; target: number };
};
/** A model part that slides into place during its set's entrance (keyboard, mouse), offset in model units. */
type Extra = { obj: Group | Mesh; rest: Vector3; from: Vector3 };
type Part = { kind: Kind; holder: Group; lid?: Group; shadow: Mesh; size: Vector3; screen?: Screen; extras: Extra[]; base: Vector3; baseRy: number };
type Stage = { outer: Group; parts: Part[]; pitch: number; yaw: number; roll: number; color: Color; w: number; h: number; style: Style };

const smooth = (x: number) => { x = MathUtils.clamp(x, 0, 1); return x * x * (3 - 2 * x); };
/** Softer than smoothstep: zero velocity and acceleration at both ends, so moves start and settle gently. */
const soft = (x: number) => { x = MathUtils.clamp(x, 0, 1); return x * x * x * (x * (x * 6 - 15) + 10); };

/**
 * Each hero device has its own entrance and exit. Given e (0 → 1 as it arrives) and o (0 → 1 as it leaves) a style
 * returns offsets from the resting pose: x/y as fractions of the visible frame, z in world units, rotations in radians,
 * plus lid (0 closed → 1 open) and power (0 screen off → 1 on).
 */
type Fx = { x: number; y: number; z: number; rx: number; ry: number; rz: number; lid: number; power: number };
type Style = (e: number, o: number) => Fx;
const STYLES = {
  // desktop: drops in from above and swings to rest, then powers on; sinks back into the dark
  drop: (e, o) => ({ x: 0, y: (1 - e) * 0.95 - o * 0.2, z: -o * 16, rx: -(1 - e) * 0.5 + o * 0.3, ry: o * 0.9, rz: (1 - e) * 0.35 * Math.sin(e * Math.PI * 2.5), lid: 1, power: smooth((e - 0.6) / 0.4) * (1 - smooth(o / 0.4)) }),
  // phone: rises spinning one and a half turns; spins up and away
  spin: (e, o) => ({ x: (1 - e) * 0.05, y: -(1 - e) * 0.8 + o * 0.85, z: -(1 - e) * 6, rx: (1 - e) * 0.3, ry: (1 - e) * Math.PI * 3 + o * Math.PI * 2, rz: 0, lid: 1, power: 1 }),
  // laptop: slides in closed from the right, then the lid opens; closes as it slides off
  slide: (e, o) => ({ x: (1 - e) * 0.65 + o * 0.75, y: -(1 - e) * 0.05, z: 0, rx: (1 - e) * 0.45, ry: -(1 - e) * 0.7 - o * 0.7, rz: 0, lid: smooth((e - 0.55) / 0.45) * (1 - smooth(o / 0.6)), power: 1 }),
  // tablet: flips over from face down like a card; flips away
  flip: (e, o) => ({ x: 0, y: -(1 - e) * 0.45 + o * 0.55, z: -(1 - e) * 8 - o * 6, rx: (1 - e) * Math.PI - o * Math.PI * 0.9, ry: 0, rz: -(1 - e) * 0.3, lid: 1, power: 1 }),
  // TV: glides out of deep space screen-dark, then powers on; powers off and recedes
  power: (e, o) => ({ x: 0, y: 0, z: -(1 - e) * 30 - smooth((o - 0.25) / 0.75) * 24, rx: 0, ry: (1 - e) * 0.5, rz: 0, lid: 1, power: smooth((e - 0.7) / 0.3) * (1 - smooth(o / 0.3)) }),
  // laptop: orbits in from behind (aluminium lid first) with the lid opening; orbits away
  orbit: (e, o) => ({ x: Math.sin((1 - e) * Math.PI) * 0.22, y: (1 - e) * 0.2, z: -(1 - e) * 5 - o * 10, rx: 0, ry: (1 - e) * Math.PI * 1.2 - o * Math.PI, rz: 0, lid: smooth((e - 0.3) / 0.5) * (1 - smooth(o / 0.7)), power: 1 }),
  // monitor: rises from the floor tilted face-up, then powers on
  rise: (e, o) => ({ x: 0, y: -(1 - e) * 0.85 - o * 0.9, z: 0, rx: -(1 - e) * 0.9, ry: -(1 - e) * 0.4, rz: 0, lid: 1, power: smooth((e - 0.6) / 0.4) }),
} satisfies Record<string, Style>;

/** Rounded rectangle centred on the origin. */
function rounded(w: number, h: number, r: number) {
  const s = new Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** The image's saturated mid-tones averaged, lifted to a light-friendly brightness. */
function brandColor(img: CanvasImageSource, fallback: Color): Color {
  const c = document.createElement('canvas'); c.width = 48; c.height = 30;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, 48, 30);
  const d = g.getImageData(0, 0, 48, 30).data;
  let r = 0, gr = 0, b = 0, wsum = 0;
  const hsl = { h: 0, s: 0, l: 0 }, px = new Color();
  for (let i = 0; i < d.length; i += 4) {
    px.setRGB(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255).getHSL(hsl);
    const w = hsl.s * hsl.s * Math.max(0, 1 - Math.abs(hsl.l - 0.5) * 2.2);
    r += px.r * w; gr += px.g * w; b += px.b * w; wsum += w;
  }
  if (wsum < 2) return fallback.clone(); // greyscale page: keep the studio accent
  new Color(r / wsum, gr / wsum, b / wsum).getHSL(hsl);
  return new Color().setHSL(hsl.h, Math.max(hsl.s, 0.65), 0.55);
}

export async function createShowroom(canvas: HTMLCanvasElement, tier: Exclude<Tier, 'static'>, items: Item[]): Promise<Showroom> {
  const gl = await createRenderer(canvas, tier);
  const geos: BufferGeometry[] = [], mats: Material[] = [], texs: Texture[] = [];
  const keepG = <T extends BufferGeometry>(x: T) => (geos.push(x), x);
  const keepM = <T extends Material>(x: T) => (mats.push(x), x);
  const keepT = <T extends Texture>(x: T) => (texs.push(x), x);
  try {
    const { renderer } = gl;
    const scene = new Scene();
    const camera = new PerspectiveCamera(28, 1, 0.1, 80);
    camera.position.set(0, 0, 12);

    // Studio reflections: a soft-box room baked into an environment map.
    const pmrem = new PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.03);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.85;
    pmrem.dispose();

    const accent = new Color(themeColor('--c-accent', '#9cff33'));
    scene.add(new AmbientLight(0xffffff, 0.15));
    const key = new DirectionalLight(0xffffff, 2.4); key.position.set(5, 6, 7); scene.add(key);
    const rim = new DirectionalLight(accent.clone(), 4.5); rim.position.set(-6, 3, -5); scene.add(rim);
    const rim2 = new DirectionalLight(0xbfd4ff, 1.2); rim2.position.set(6, -2, -4); scene.add(rim2);

    // ---- materials
    const alu = keepM(new MeshPhysicalNodeMaterial({ color: new Color('#d3d5d9'), metalness: 1, roughness: 0.3, clearcoat: 0.3, clearcoatRoughness: 0.3 }));
    const titanium = keepM(new MeshPhysicalNodeMaterial({ color: new Color('#5a5b60'), metalness: 1, roughness: 0.26, clearcoat: 0.5 }));
    const graphite = keepM(new MeshPhysicalNodeMaterial({ color: new Color('#1d1e21'), metalness: 0.8, roughness: 0.35, clearcoat: 0.6 }));
    const glass = keepM(new MeshPhysicalNodeMaterial({ color: new Color('#030303'), metalness: 0, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02 }));
    const pad = keepM(new MeshPhysicalNodeMaterial({ color: new Color('#c9cbd0'), metalness: 0.9, roughness: 0.18, clearcoat: 0.6 }));
    const rubber = keepM(new MeshPhysicalNodeMaterial({ color: new Color('#222327'), metalness: 0, roughness: 0.85 }));
    const mouseMat = keepM(new MeshPhysicalNodeMaterial({ color: new Color('#eeeff1'), metalness: 0.1, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 }));

    // ---- geometry helpers
    const slab = (w: number, h: number, d: number, r: number) => {
      const b = Math.min(d * 0.4, r * 0.6);
      const g = new ExtrudeGeometry(rounded(w - 2 * b, h - 2 * b, Math.max(r - b, 0.002)), { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 6, curveSegments: 18 });
      g.translate(0, 0, -(d - 2 * b) / 2);
      return keepG(g);
    };
    const plane = (w: number, h: number, r: number) => {
      const g = new ShapeGeometry(rounded(w, h, r), 18);
      const p = g.attributes.position, uvs = g.attributes.uv;
      for (let i = 0; i < p.count; i++) uvs.setXY(i, (p.getX(i) + w / 2) / w, (p.getY(i) + h / 2) / h);
      return keepG(g);
    };
    const add = (parent: Group, geo: BufferGeometry, mat: Material, x = 0, y = 0, z = 0, rx = 0) => {
      const mesh = new Mesh(geo, mat);
      mesh.position.set(x, y, z); mesh.rotation.x = rx;
      parent.add(mesh);
      return mesh;
    };
    const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      draw(c.getContext('2d')!);
      const t = keepT(new CanvasTexture(c)); t.colorSpace = SRGBColorSpace; t.anisotropy = 8;
      return t;
    };
    const black = canvasTex(2, 2, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 2, 2); });

    // Screen: two image samplers mixed by a uniform, glowing under a glossy clear coat so it still catches reflections.
    // The crop is one uv transform shared by all of a screen's images (they share an aspect).
    const loader = new TextureLoader();
    // Loading order: a small thumbnail for every screen first (so no screen is ever blank when it comes on stage),
    // then each project's first full screenshot in stage order, then the rest, then the whole-page captures.
    // A few at a time, so the first projects are not stuck behind every image on the page.
    let disposed = false, inflight = 0, curStage = 0, curTitle = '';
    const pending: { p: number; src: string; cb: (t: Texture) => void }[] = [];
    const pump = () => {
      pending.sort((x, y) => x.p - y.p);
      while (inflight < 4 && pending.length) {
        const job = pending.shift()!;
        inflight++;
        const done = () => { inflight--; pump(); };
        loader.load(job.src, (tex) => { if (disposed) tex.dispose(); else job.cb(keepT(tex)); done(); }, undefined, done);
      }
    };
    let pumpQueued = false;
    const enqueue = (src: string, p: number, cb: (t: Texture) => void) => {
      if (!src) return;
      pending.push({ src, p, cb });
      if (!pumpQueued) { pumpQueued = true; queueMicrotask(() => { pumpQueued = false; pump(); }); }
    };
    // Until its thumbnail arrives, a screen shows the project's name on a dark panel rather than nothing.
    const placeholder = (aspect: number, title: string) => canvasTex(512, Math.round(Math.min(1024, Math.max(220, 512 / aspect))), (g) => {
      const { width: w, height: h } = g.canvas;
      const grad = g.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#1c1e22'); grad.addColorStop(1, '#0f1012');
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(156,255,51,0.85)'; g.fillRect(w / 2 - 18, h / 2 + 26, 36, 3);
      g.fillStyle = 'rgba(245,245,243,0.82)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = `600 ${Math.round(Math.min(44, w / Math.max(6, title.length) * 1.5))}px Inter, system-ui, sans-serif`;
      g.fillText(title, w / 2, h / 2 - 6);
    });
    const makeScreen = (parent: Group, w: number, h: number, r: number, x: number, y: number, z: number, srcs: string[], onFirst?: (t: Texture) => void, still?: Texture, thumb?: string): Screen => {
      const rep = uniform(new Vector2(1, 1)), off = uniform(new Vector2(0, 0));
      const cuv = uv().mul(rep).add(off);
      const first = still ?? (srcs.length ? placeholder(w / h, curTitle) : black);
      const a = texture(first, cuv), b = texture(first, cuv), f = uniform(0), reveal = uniform(1), flash = uniform(0);
      const trep = uniform(1), toff = uniform(0), tmix = uniform(0);
      const tall = texture(black, vec2(uv().x, uv().y.mul(trep).add(toff)));
      const m = keepM(new MeshPhysicalNodeMaterial({ color: new Color('#000000'), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 }));
      // power-on: the picture opens from a bright centre line outward
      const half = reveal.mul(0.52);
      const mask = float(1).sub(smoothstep(half.sub(0.02), half, abs(uv().y.sub(0.5))));
      m.emissiveNode = mix(mix(mix(a, b, f).rgb, tall.rgb, tmix), vec3(1), flash).mul(mask);
      const mesh = add(parent, plane(w, h, r), m, x, y, z);
      const aspect = w / h;
      const scr: Screen = { a, b, f, reveal, flash, texs: [], idx: 0, clock: 0, fading: -1, mesh, aspect, tall: { t: tall, rep: trep, off: toff, mix: tmix, ready: false, pos: 0, target: 0 } };
      const stage = curStage;
      let gotFull = false, coloured = false;
      // cover-fit, anchored to the top of the page
      const fit = (tex: Texture) => {
        const { width, height } = tex.image as { width: number; height: number };
        const ia = width / height;
        if (ia > aspect) { rep.value.set(aspect / ia, 1); off.value.set((1 - aspect / ia) / 2, 0); }
        else { rep.value.set(1, ia / aspect); off.value.set(0, 1 - ia / aspect); }
      };
      const prep = (tex: Texture) => { tex.colorSpace = SRGBColorSpace; tex.anisotropy = 8; return tex; };
      if (thumb && srcs.length) enqueue(thumb, stage * 0.01, (tex) => {
        if (gotFull) return;
        prep(tex); fit(tex); a.value = tex; b.value = tex;
        if (!coloured) { coloured = true; onFirst?.(tex); }
      });
      srcs.forEach((src, k) => enqueue(src, (k === 0 ? 1 : 2) + stage * 0.01, (tex) => {
        prep(tex);
        scr.texs[k] = tex;
        if (k !== 0) return;
        gotFull = true;
        fit(tex); a.value = tex; b.value = tex;
        if (!coloured) { coloured = true; onFirst?.(tex); }
      }));
      return scr;
    };
    // Whole-page capture for hover scrolling: full width, a screen-height window that slides down the page.
    const attachTall = (scr: Screen, src: string) => enqueue(src, 3 + curStage * 0.01, (tex) => {
      tex.colorSpace = SRGBColorSpace;
      tex.anisotropy = 8;
      const { width, height } = tex.image as { width: number; height: number };
      const rep = Math.min(1, width / height / scr.aspect);
      scr.tall.rep.value = rep; scr.tall.off.value = 1 - rep;
      scr.tall.t.value = tex; scr.tall.ready = true;
    });

    // Every 3.4 s on stage, crossfade to the next loaded image.
    const cycle = (s: Screen, dt: number) => {
      if (s.texs.filter(Boolean).length < 2) return;
      if (s.fading < 0) {
        s.clock += dt;
        if (s.clock < 3.4) return;
        let next = (s.idx + 1) % s.texs.length;
        while (!s.texs[next]) next = (next + 1) % s.texs.length;
        s.b.value = s.texs[next]; s.idx = next; s.fading = 0;
      }
      s.fading += dt / 0.9;
      s.f.value = smooth(s.fading);
      if (s.fading >= 1) { s.a.value = s.b.value; s.f.value = 0; s.fading = -1; s.clock = 0; }
    };

    // Keyboard texture, drawn once.
    const kbTex = canvasTex(1024, 420, (g) => {
      g.fillStyle = '#17171a'; g.fillRect(0, 0, 1024, 420);
      const rows = [
        [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5],
        [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
        [1.8, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.7],
        [2.3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.3],
        [1, 1, 1, 1.25, 5.2, 1.25, 1, 1, 1, 1],
      ];
      const gap = 7, p = 10, rh = (420 - p * 2 - gap * 5) / 6;
      rows.forEach((row, ri) => {
        const unit = (1024 - p * 2 - gap * (row.length - 1)) / row.reduce((a, b) => a + b, 0);
        let x = p;
        const h = ri === 0 ? rh * 0.6 : rh, y = p + ri * (rh + gap) + (ri === 0 ? rh * 0.4 : 0);
        row.forEach((k) => {
          const grad = g.createLinearGradient(0, y, 0, y + h);
          grad.addColorStop(0, '#2b2b2f'); grad.addColorStop(0.12, '#0c0c0e'); grad.addColorStop(1, '#070708');
          g.fillStyle = grad;
          g.beginPath(); g.roundRect(x, y, k * unit, h, 6); g.fill();
          x += k * unit + gap;
        });
      });
    });
    const kbMat = keepM(new MeshPhysicalNodeMaterial({ map: kbTex, roughness: 0.55, metalness: 0.2 }));

    // Watch face: time, project name and an activity ring in the project's colour.
    const drawFace = (g: CanvasRenderingContext2D, title: string, col: string) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, 320, 384);
      g.lineCap = 'round'; g.lineWidth = 18;
      g.strokeStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(160, 245, 90, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = col; g.beginPath(); g.arc(160, 245, 90, -Math.PI / 2, Math.PI * 1.15); g.stroke();
      g.fillStyle = '#fff'; g.textAlign = 'center';
      g.font = '600 64px system-ui, sans-serif'; g.fillText('10:09', 160, 92);
      g.fillStyle = col; g.font = '600 24px system-ui, sans-serif'; g.fillText(title.toUpperCase().slice(0, 18), 160, 130);
      g.fillStyle = '#fff'; g.font = '700 40px system-ui, sans-serif'; g.fillText('74%', 160, 259);
    };

    // Contact shadow texture.
    const shadowTex = canvasTex(256, 256, (g) => {
      const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.45, 'rgba(255,255,255,0.4)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
    });
    const unitPlane = keepG(new PlaneGeometry(1, 1));
    const sphere = keepG(new SphereGeometry(0.5, 40, 20));
    const crownGeo = keepG(new CylinderGeometry(0.035, 0.035, 0.06, 24));

    // ---- device models, each in its own units
    const monitor = (g: Group, srcs: string[], onFirst?: (t: Texture) => void, thumb?: string) => {
      const W = 4.3, H = 2.62, T = 0.1;
      add(g, slab(W, H, T, 0.08), alu);
      add(g, plane(W - 0.02, H - 0.02, 0.07), glass, 0, 0, T / 2 + 0.001);
      const screen = makeScreen(g, 4.12, 2.44, 0.02, 0, 0, T / 2 + 0.002, srcs, onFirst, undefined, thumb);
      const neck = add(g, slab(1.05, 2.1, 0.07, 0.03), alu, 0, -1.3, -0.52); neck.rotation.x = 0.3;
      add(g, slab(1.7, 1.35, 0.06, 0.2), alu, 0, -2.3, -0.42, -Math.PI / 2);
      return screen;
    };
    type Built = { inner: Group; lid?: Group; screen?: Screen; recolor?: () => void; extras?: Extra[] };
    const build = (kind: Kind, item: Item, color: Color, onFirst?: (t: Texture) => void): Built => {
      const g = new Group();
      if (kind === 'monitor') return { inner: g, screen: monitor(g, item.shots, onFirst, item.thumb) };
      if (kind === 'desktop') {
        const screen = monitor(g, item.shots, onFirst, item.thumb);
        // keyboard and mouse on the desk in front of the stand
        const kb = new Group(); kb.position.set(-0.25, -2.3, 1.35); g.add(kb);
        add(kb, slab(2.5, 0.9, 0.05, 0.06), alu, 0, 0, 0, -Math.PI / 2);
        add(kb, plane(2.32, 0.74, 0.03), kbMat, 0, 0.027, 0, -Math.PI / 2);
        const mouse = add(g, sphere, mouseMat, 1.75, -2.26, 1.35); mouse.scale.set(0.42, 0.13, 0.72);
        // keyboard slides in from the front, the mouse from the right
        const extras = [
          { obj: kb, rest: kb.position.clone(), from: new Vector3(0, 0, 3.5) },
          { obj: mouse, rest: mouse.position.clone(), from: new Vector3(3, 0, 1.2) },
        ];
        return { inner: g, screen, extras };
      }
      if (kind === 'laptop') {
        const W = 3.1, D = 2.15, T = 0.075, LH = 2.02, LT = 0.04;
        add(g, slab(W, D, T, 0.12), alu, 0, 0, 0, -Math.PI / 2);
        add(g, plane(2.72, 1.02, 0.04), kbMat, 0, T / 2 + 0.002, -0.28, -Math.PI / 2);
        add(g, plane(1.3, 0.78, 0.07), pad, 0, T / 2 + 0.002, 0.62, -Math.PI / 2);
        const lid = new Group(); lid.position.set(0, T / 2, -D / 2 + 0.02); g.add(lid);
        add(lid, slab(W, LH, LT, 0.12), alu, 0, LH / 2, LT / 2);
        add(lid, plane(W - 0.03, LH - 0.03, 0.11), glass, 0, LH / 2, LT + 0.001);
        const screen = makeScreen(lid, 2.9, 1.81, 0.03, 0, LH / 2 + 0.05, LT + 0.002, item.shots, onFirst, undefined, item.thumb);
        return { inner: g, lid, screen };
      }
      if (kind === 'tv') {
        const W = 5.8, H = 3.3, T = 0.07;
        add(g, slab(W, H, T, 0.05), graphite);
        add(g, plane(W - 0.02, H - 0.02, 0.045), glass, 0, 0, T / 2 + 0.001);
        const screen = makeScreen(g, W - 0.1, H - 0.1, 0.01, 0, 0, T / 2 + 0.002, item.shots, onFirst, undefined, item.thumb);
        for (const sx of [-1, 1]) {
          add(g, slab(0.09, 0.32, 0.06, 0.03), graphite, sx * 2.3, -H / 2 - 0.14, -0.02);
          add(g, slab(0.75, 0.5, 0.05, 0.1), graphite, sx * 2.3, -H / 2 - 0.3, 0.05, -Math.PI / 2);
        }
        return { inner: g, screen };
      }
      if (kind === 'watch') {
        const W = 0.44, H = 0.53, T = 0.12;
        add(g, slab(W, H, T, 0.13), graphite);
        add(g, plane(W - 0.01, H - 0.01, 0.125), glass, 0, 0, T / 2 + 0.001);
        const face = canvasTex(320, 384, (c) => drawFace(c, item.title, `#${color.getHexString()}`));
        const screen = makeScreen(g, W - 0.07, H - 0.07, 0.09, 0, 0, T / 2 + 0.002, [], undefined, face);
        const crown = add(g, crownGeo, alu, W / 2 + 0.02, 0.09, 0); crown.rotation.z = Math.PI / 2;
        for (const sy of [-1, 1]) {
          const band = add(g, slab(0.34, 0.62, 0.045, 0.07), rubber, 0, sy * (H / 2 + 0.26), -0.07);
          band.rotation.x = sy * -0.42;
        }
        const recolor = () => { drawFace((face.image as HTMLCanvasElement).getContext('2d')!, item.title, `#${color.getHexString()}`); face.needsUpdate = true; };
        return { inner: g, screen, recolor };
      }
      const phone = kind === 'phone';
      const W = phone ? 1.0 : 2.0, H = phone ? 2.08 : 2.72, T = phone ? 0.085 : 0.065, R = phone ? 0.17 : 0.14;
      add(g, slab(W, H, T, R), titanium);
      add(g, plane(W - 0.02, H - 0.02, R - 0.01), glass, 0, 0, T / 2 + 0.001);
      const sw = W - (phone ? 0.08 : 0.14), sh = H - (phone ? 0.08 : 0.14);
      const screen = makeScreen(g, sw, sh, phone ? 0.13 : 0.06, 0, 0, T / 2 + 0.002, item.mobile ? [item.mobile] : item.shots.slice(0, 1), onFirst, undefined, item.mobile ? item.mobileThumb : item.thumb);
      if (phone) add(g, plane(0.27, 0.075, 0.037), glass, 0, H / 2 - 0.12, T / 2 + 0.004);
      return { inner: g, screen };
    };

    const PITCH: Partial<Record<Kind, number>> = { laptop: 0.34, desktop: 0.16, tv: 0.04 };
    // a companion's height relative to the hero's on-screen height, and its turn toward the camera
    const COMPANION: Partial<Record<Kind, { h: number; yaw: number }>> = { phone: { h: 0.55, yaw: 0.35 }, watch: { h: 0.34, yaw: 0.6 } };

    const HERO_STYLE: Record<Exclude<Kind, 'laptop'>, keyof typeof STYLES> = { desktop: 'drop', phone: 'spin', tablet: 'flip', tv: 'power', monitor: 'rise', watch: 'spin' };
    let laptops = 0;
    const stages: Stage[] = items.map((item, i) => {
      curStage = i; curTitle = item.title;
      const outer = new Group(); scene.add(outer);
      const hero = item.set[0];
      // laptops alternate between two entrances so no two sets move alike
      const style = hero === 'laptop' ? (laptops++ % 2 ? STYLES.orbit : STYLES.slide) : STYLES[HERO_STYLE[hero]];
      const st: Stage = { outer, parts: [], pitch: PITCH[hero] ?? 0.07, yaw: -0.5 + (i % 3) * 0.12, roll: hero === 'phone' ? 0.1 : hero === 'tablet' ? -0.08 : 0, color: accent.clone(), w: 1, h: 1, style };
      const recolors: (() => void)[] = [];
      item.set.forEach((kind, k) => {
        // the hero's first screenshot sets the project's light colour
        const onFirst = k === 0 ? (tex: Texture) => { st.color.copy(brandColor(tex.image as CanvasImageSource, accent)); recolors.forEach((r) => r()); } : undefined;
        const { inner, lid, screen, recolor, extras = [] } = build(kind, item, st.color, onFirst);
        // the hero's screen can be explored: desktop-class devices scroll the desktop page, phones and tablets the mobile one
        const tallSrc = kind === 'phone' || kind === 'tablet' ? item.mobileFull : item.full;
        if (k === 0 && screen && tallSrc) attachTall(screen, tallSrc);
        if (recolor) recolors.push(recolor);
        if (lid) lid.rotation.x = -0.24; // open, for measuring
        const box = new Box3().setFromObject(inner);
        const size = box.getSize(new Vector3()), center = box.getCenter(new Vector3());
        inner.position.copy(center).negate();
        // contact shadow on the "floor" just under the model
        const shadowMat = keepM(new MeshBasicNodeMaterial({ map: shadowTex, color: new Color('#000000'), transparent: true, depthWrite: false, opacity: 0.5 }));
        const shadow = new Mesh(unitPlane, shadowMat);
        shadow.rotation.x = -Math.PI / 2;
        shadow.raycast = () => {}; // never the target of hover or drag
        shadow.position.set(center.x, box.min.y - 0.04, center.z);
        shadow.scale.set(size.x * 1.5, Math.max(size.z, size.x * 0.45) * 1.7, 1);
        inner.add(shadow);
        const holder = new Group(); holder.add(inner); outer.add(holder);
        if (k > 0) holder.rotation.y = COMPANION[kind]?.yaw ?? 0.3;
        st.parts.push({ kind, holder, lid, shadow, size, screen, extras, base: new Vector3(), baseRy: holder.rotation.y });
      });
      return st;
    });

    let time = 0, cur = 0, visW = 1, visH = 1, portrait = false;
    const pointer = { x: 0, y: 0, sx: 0, sy: 0 };

    // Fit each stage into the frame: the hero, then companions beside it standing on the same floor, slightly in front.
    const layout = () => stages.forEach((st) => {
      const [hero, ...comps] = st.parts;
      // Portrait (phones): the set is centred under the project text and may use most of the width.
      let s = (portrait ? Math.min((visH * 0.31) / hero.size.y, (visW * 0.62) / hero.size.x) : Math.min((visH * 0.56) / hero.size.y, (visW * 0.36) / hero.size.x)) * (hero.lid ? 0.78 : 1);
      const measure = () => {
        const hw = hero.size.x * s, hh = hero.size.y * s;
        const cs = comps.map((c) => (hh * (COMPANION[c.kind]?.h ?? 0.5)) / c.size.y);
        // phones tuck in against the hero; a watch gets a little air so it isn't hidden behind it
        const step = (c: Part, j: number) => c.size.x * cs[j] * (c.kind === 'watch' ? 1.6 : 0.85);
        return { hw, hh, cs, step, total: hw + comps.reduce((a, c, j) => a + step(c, j), 0) };
      };
      let m = measure();
      const maxW = visW * (portrait ? 0.86 : 0.44);
      if (m.total > maxW) { s *= maxW / m.total; m = measure(); }
      hero.holder.scale.setScalar(s);
      hero.holder.position.set(-(m.total - m.hw) / 2, 0, 0);
      hero.base.copy(hero.holder.position);
      let x = hero.holder.position.x + m.hw / 2;
      comps.forEach((c, j) => {
        const cw = c.size.x * m.cs[j], ch = c.size.y * m.cs[j];
        c.holder.scale.setScalar(m.cs[j]);
        c.holder.position.set(x + m.step(c, j) - cw / 2, -m.hh / 2 + ch / 2, hero.size.z * s * 0.35 + 0.3);
        c.base.copy(c.holder.position);
        x += m.step(c, j);
      });
      st.w = m.total; st.h = m.hh;
    });

    // Glossy studio floor: a soft reflection of the devices that fades out toward its edges.
    const reflection = reflector({ resolutionScale: tier === 'high' ? 0.5 : 0.3 });
    reflection.target.rotateX(-Math.PI / 2);
    scene.add(reflection.target);
    const floorMat = keepM(new MeshBasicNodeMaterial({ transparent: true, depthWrite: false }));
    floorMat.colorNode = reflection.rgb;
    floorMat.opacityNode = float(1).sub(smoothstep(0.04, 0.4, uv().sub(0.5).length())).mul(0.4);
    const floor = new Mesh(keepG(new PlaneGeometry(26, 26)), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.raycast = () => {};
    scene.add(floor);

    const CAM_Z = 12;
    const resize = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      visH = 2 * CAM_Z * Math.tan(MathUtils.degToRad(camera.fov / 2));
      visW = visH * camera.aspect;
      portrait = camera.aspect < 0.9;
      layout();
    };
    resize();

    const n = stages.length;
    const sp = new Vector3(), lp = new Vector3(), lightTarget = new Color();
    let active = 0, F = 0;
    // drag-to-spin: target offsets follow the pointer and spring back to 0 on release
    const spin = { x: 0, y: 0, tx: 0, ty: 0, dragging: false };
    // hover-to-explore: the screen under the pointer scrolls its whole-page capture
    const ray = new Raycaster(), ndc = new Vector2();
    let hovered: Screen | null = null;
    // zoom-into-screen camera flight
    const Y = new Vector3(0, 1, 0);
    const zoomS = { t: -1, from: new Vector3(), to: new Vector3(), look: new Vector3(), up: new Vector3(), resolve: null as null | (() => void) };
    const tmp = new Vector3(), tmp2 = new Vector3(), box = new Box3();
    const heroScreen = () => (F < 0.5 ? stages[active]?.parts[0].screen : undefined);
    // the screen's four corners in world space
    const corners = (m: Mesh) => {
      m.geometry.computeBoundingBox();
      const b = m.geometry.boundingBox!;
      return [[b.min.x, b.min.y], [b.max.x, b.min.y], [b.max.x, b.max.y], [b.min.x, b.max.y]].map(([x, y]) => m.localToWorld(new Vector3(x, y, 0)));
    };
    return {
      setTime(t) { time = t; },
      setPointer(x, y) { pointer.x = x; pointer.y = y; },
      glow: () => `#${rim.color.getHexString()}`,
      hover(x, y) {
        hovered = null;
        const scr = heroScreen();
        if (!Number.isFinite(x) || !scr || zoomS.t >= 0) return null;
        ray.setFromCamera(ndc.set(x, y), camera);
        const hit = ray.intersectObject(scr.mesh, false)[0];
        if (hit?.uv) {
          if (scr.tall.ready) { hovered = scr; scr.tall.target = MathUtils.clamp((0.92 - hit.uv.y) / 0.84, 0, 1); }
          return 'screen';
        }
        return ray.intersectObject(stages[active].outer, true).length ? 'device' : null;
      },
      drag(dx, dy) { spin.dragging = true; spin.ty += dx * 0.01; spin.tx = MathUtils.clamp(spin.tx + dy * 0.005, -0.5, 0.6); },
      release() { spin.dragging = false; },
      zoom() {
        const scr = heroScreen();
        if (!scr) return Promise.resolve();
        const c = corners(scr.mesh);
        const center = c.reduce((a, v) => a.add(v), new Vector3()).multiplyScalar(0.25);
        const right = tmp.subVectors(c[1], c[0]), upV = tmp2.subVectors(c[3], c[0]);
        const w = right.length(), h = upV.length();
        const normal = right.clone().cross(upV).normalize();
        const half = Math.tan(MathUtils.degToRad(camera.fov / 2));
        const dist = Math.max(h / 2 / half, w / 2 / (half * camera.aspect));
        zoomS.from.copy(camera.position);
        zoomS.to.copy(center).addScaledVector(normal, dist);
        zoomS.look.copy(center);
        zoomS.up.copy(upV).normalize();
        zoomS.t = 0;
        hovered = null;
        return new Promise((r) => { zoomS.resolve = r; });
      },
      resetZoom() { zoomS.t = -1; zoomS.resolve = null; camera.position.set(0, 0, CAM_Z); camera.up.copy(Y); camera.lookAt(0, 0, 0); },
      anchors() {
        const scr = heroScreen();
        if (!scr) return [];
        const w = canvas.clientWidth, h = canvas.clientHeight;
        box.makeEmpty();
        corners(scr.mesh).forEach((v) => { v.project(camera); box.expandByPoint(v.set((v.x + 1) / 2 * w, (1 - v.y) / 2 * h, 0)); });
        // the right side is often taken by a companion phone or watch, so two of the three sit on the left
        const hgt = box.max.y - box.min.y;
        return [
          { x: box.max.x, y: box.min.y },
          { x: box.min.x, y: box.min.y + hgt * 0.3 },
          { x: box.min.x, y: box.min.y + hgt * 0.85 },
        ];
      },
      render(dt, t) {
        // camera flight into the screen: the scene holds still while the camera travels
        if (zoomS.t >= 0) {
          zoomS.t = Math.min(1, zoomS.t + dt / 0.85);
          const k = zoomS.t < 0.5 ? 4 * zoomS.t ** 3 : 1 - (-2 * zoomS.t + 2) ** 3 / 2;
          camera.position.lerpVectors(zoomS.from, zoomS.to, k);
          camera.up.lerpVectors(Y, zoomS.up, k).normalize();
          camera.lookAt(tmp.set(0, 0, 0).lerp(zoomS.look, Math.min(1, k * 1.6)));
          if (zoomS.t >= 1 && zoomS.resolve) { zoomS.resolve(); zoomS.resolve = null; }
          renderer.render(scene, camera);
          return;
        }
        if (!spin.dragging) { spin.tx = MathUtils.damp(spin.tx, 0, 2.5, dt); spin.ty = MathUtils.damp(spin.ty, 0, 2.5, dt); }
        spin.x = MathUtils.damp(spin.x, spin.tx, 12, dt);
        spin.y = MathUtils.damp(spin.y, spin.ty, 12, dt);
        cur = MathUtils.damp(cur, time, 2.6, dt); // inertia: quick wheel flicks are smoothed out
        pointer.sx = MathUtils.damp(pointer.sx, pointer.x, 3, dt);
        pointer.sy = MathUtils.damp(pointer.sy, pointer.y, 3, dt);
        F = smooth((cur - n - 0.1) / 0.7); // finale: every stage gathers into one line-up
        const ax = portrait ? 0 : visW * 0.16, ay = portrait ? -visH * 0.17 : -visH * 0.03, slot = (visW * 0.92) / n;
        floor.position.set(MathUtils.lerp(ax, 0, F), ay - visH * (portrait ? 0.2 : 0.31), 0);
        reflection.target.position.copy(floor.position);
        stages.forEach((d, i) => {
          let l = (cur - i - 0.5) / 0.7;
          // the first set plays its entrance as the section scrolls into view (time < 0), then waits centre stage
          if (i === 0) l = cur < 0 ? -0.45 + cur * 0.7 : Math.max(l, -0.45);
          if (i === n - 1) l = Math.min(l, 0.45);
          d.outer.visible = Math.abs(l) < 1 || F > 0.001;
          if (!d.outer.visible) return;
          const lc = MathUtils.clamp(l, -1, 1);
          const e = soft((lc + 1) / 0.55); // 0 → 1 as it arrives centre stage
          const o = soft((lc - 0.45) / 0.55); // 0 → 1 as it leaves
          const fx = d.style(e, o);
          const bob = Math.sin(t * 1.1 + i) * visH * 0.008;
          sp.set(ax + fx.x * visW, ay + fx.y * visH + bob, fx.z);
          // turntable: the stage slowly turns as you scroll; the pointer adds a little parallax
          const rx = d.pitch - pointer.sy * 0.1 + fx.rx + spin.x;
          const ry = d.yaw - lc * 0.6 + pointer.sx * 0.22 + fx.ry + spin.y;
          const rz = d.roll + fx.rz + Math.sin(t * 0.8 + i) * 0.01;
          // line-up pose: evenly spaced across the frame, each turned toward the centre
          const ls = Math.min((slot * 0.86) / d.w, (visH * 0.3) / d.h);
          lp.set((i - (n - 1) / 2) * slot, -visH * 0.1 + bob, 0);
          d.outer.position.lerpVectors(sp, lp, F);
          d.outer.rotation.set(
            MathUtils.lerp(rx, 0.14 - pointer.sy * 0.08, F),
            MathUtils.lerp(ry, -(lp.x / visW) * 1.1 - 0.2 + pointer.sx * 0.25, F),
            MathUtils.lerp(rz, 0, F),
          );
          d.outer.scale.setScalar(MathUtils.lerp(1, ls, F));
          const staged = e * (1 - o);
          const live = 1 - F; // entrance offsets fade out for the finale line-up
          d.parts.forEach((p, k) => {
            if (p.lid) p.lid.rotation.x = MathUtils.lerp(Math.PI / 2, -0.24, MathUtils.lerp(fx.lid, 1, F));
            if (p.screen) {
              // power-on: a bright line opens into the picture with a brief white flash
              const pw = MathUtils.lerp(fx.power, 1, F);
              p.screen.reveal.value = smooth(pw / 0.55);
              p.screen.flash.value = Math.sin(MathUtils.clamp(pw, 0, 1) * Math.PI) * 0.45;
              const tall = p.screen.tall, over = p.screen === hovered;
              tall.mix.value = MathUtils.damp(tall.mix.value, over ? 1 : 0, 6, dt);
              tall.pos = MathUtils.damp(tall.pos, over ? tall.target : 0, over ? 5 : 2, dt);
              tall.off.value = (1 - tall.rep.value) * (1 - tall.pos);
              if ((Math.abs(l) < 0.45 || F > 0.5) && !over) cycle(p.screen, dt);
            }
            // keyboard and mouse slide in late and leave first
            const ke = (1 - smooth((e - 0.45) / 0.45) * (1 - smooth(o / 0.35))) * live;
            p.extras.forEach((x) => x.obj.position.copy(x.rest).addScaledVector(x.from, ke));
            // companions arrive a beat after the hero and leave before it: phones pop up spinning, watches drop in
            if (k > 0) {
              const ce = (1 - smooth((e - 0.5) / 0.5) * (1 - smooth(o / 0.4))) * live;
              const drop = p.kind === 'watch' ? 1 : -1;
              p.holder.position.set(p.base.x, p.base.y + drop * ce * d.h * 1.3, p.base.z);
              p.holder.rotation.set(0, p.baseRy + (p.kind === 'phone' ? ce * Math.PI * 2 : 0), p.kind === 'watch' ? ce * 1.2 : 0);
            }
            (p.shadow.material as MeshBasicNodeMaterial).opacity = 0.55 * Math.max(staged, F);
          });
        });
        // brand light: the rim light takes the colour of the project on stage, back to the studio accent for the finale
        active = MathUtils.clamp(Math.round(cur - 0.5), 0, n - 1);
        lightTarget.copy(stages[active]?.color ?? accent).lerp(accent, F);
        rim.color.lerp(lightTarget, 1 - Math.exp(-3 * dt));
        renderer.render(scene, camera);
      },
      resize,
      dispose() {
        disposed = true; pending.length = 0;
        envRT.dispose();
        geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); texs.forEach((t) => t.dispose());
        gl.dispose();
      },
    };
  } catch (err) {
    gl.dispose();
    throw err;
  }
}

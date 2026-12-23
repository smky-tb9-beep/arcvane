import {
  Scene, PerspectiveCamera, Mesh, PlaneGeometry, MeshBasicNodeMaterial, DoubleSide, TextureLoader, SRGBColorSpace,
  CatmullRomCurve3, Vector3, Matrix4, Euler, Quaternion, MathUtils, DataTexture, type BufferAttribute, type Texture,
} from 'three/webgpu';
import { uv, uniform, texture, vec2, float, abs, max, length, smoothstep, select, frontFacing } from 'three/tsl';
import { createRenderer } from './renderer';
import type { Tier } from './quality';

/**
 * About reveal: a continuous ribbon of project cards runs along a fixed 3D rail around the camera,
 * then each card flies into a calm grid. Everything is a pure function of one scroll progress `p`
 * (0→1), so scrolling back reverses it exactly. The rail never moves: the ribbon only slides along it.
 */
export type RibbonScene = {
  /** Draw the frame for progress p (0→1). */
  render(p: number, dt: number): void;
  resize(): void;
  /** Grid slots in CSS pixels relative to the canvas, and the y of the gap between the first two rows. */
  layout(): { slots: { x: number; y: number; w: number; h: number }[]; rowGap: number };
  dispose(): void;
};

export const CARD_W = 2.1;
export const CARD_H = 1.32;
const GAP = 0.03;
const PITCH = CARD_W + GAP;
const SEG_X = 28;
const SEG_Y = 3;
const TABLE = 1200;
const FLY = 0.13;           // scroll needed for a card to fly from the rail's end into its grid slot
const RIBBON = [0.14, 0.63]; // the ribbon slides along the whole rail over this part of the scroll

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const span = (x: number, a: number, b: number) => clamp01((x - a) / (b - a));
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** The rail: starts small along the bottom left, swings close in a shallow arc, wraps around, runs away along the top. */
function buildRail() {
  const pts: Vector3[] = [];
  const ph0 = -1.5, ph1 = Math.PI * 2 + 1.35;
  for (let k = 0; k <= 160; k++) {
    const t = k / 160;
    const ph = ph0 + (ph1 - ph0) * t;
    const cs = Math.cos(ph);
    const depth = cs > 0 ? 7.6 + 16.4 * cs ** 0.9 : 7.6 + 2.2 * cs;
    const edge = 0.84 + 0.5 * span(0.14 - t, 0, 0.14) + 0.8 * span(t, 0.84, 1);
    const u = 2 * t - 1;
    pts.push(new Vector3(edge * Math.sin(ph) * depth * 0.561, 0.5 * Math.sign(u) * Math.abs(u) ** 1.4 * depth * 0.63, -depth));
  }
  const curve = new CatmullRomCurve3(pts, false, 'centripetal');
  curve.arcLengthDivisions = 3000;
  const length = curve.getLength();
  const P = new Float32Array((TABLE + 1) * 3);
  const T = new Float32Array((TABLE + 1) * 3);
  const v = new Vector3();
  for (let i = 0; i <= TABLE; i++) {
    curve.getPointAt(i / TABLE, v); P.set([v.x, v.y, v.z], i * 3);
    curve.getTangentAt(i / TABLE, v); T.set([v.x, v.y, v.z], i * 3);
  }
  /** Point and tangent at arc length s; past either end the rail continues straight along its end tangent. */
  const sample = (s: number, outP: Vector3, outT: Vector3) => {
    if (s <= 0 || s >= length) {
      const i = s <= 0 ? 0 : TABLE;
      outT.fromArray(T, i * 3);
      outP.fromArray(P, i * 3).addScaledVector(outT, s <= 0 ? s : s - length);
      return;
    }
    const f = (s / length) * TABLE;
    const i = Math.floor(f), w = f - i;
    outP.set(
      P[i * 3] + (P[i * 3 + 3] - P[i * 3]) * w,
      P[i * 3 + 1] + (P[i * 3 + 4] - P[i * 3 + 1]) * w,
      P[i * 3 + 2] + (P[i * 3 + 5] - P[i * 3 + 2]) * w,
    );
    outT.set(
      T[i * 3] + (T[i * 3 + 3] - T[i * 3]) * w,
      T[i * 3 + 1] + (T[i * 3 + 4] - T[i * 3 + 1]) * w,
      T[i * 3 + 2] + (T[i * 3 + 5] - T[i * 3 + 2]) * w,
    ).normalize();
  };
  // Last point of the rail still on screen (at 16:9): a card leaves for the grid once it has fully passed it.
  let exit = length;
  for (let i = TABLE; i >= 0; i--) {
    const z = -P[i * 3 + 2];
    if (Math.abs(P[i * 3]) / z < 0.561 && Math.abs(P[i * 3 + 1]) / z < 0.315) { exit = (i / TABLE) * length; break; }
  }
  return { length, exit, sample };
}

/** Card material: analytic rounded rectangle, cover-fit image, invisible until loaded, faint light edge, never mirrored. */
function createCardMaterial(blank: Texture) {
  const uImgAspect = uniform(1.6);
  const uLoaded = uniform(0);
  const cardAspect = CARD_W / CARD_H;

  // Seen from behind on the near pass: flip u so the screenshot still reads the right way round.
  const st = vec2(select(frontFacing, uv().x, float(1).sub(uv().x)), uv().y);
  const r = float(cardAspect).div(uImgAspect); // > 1: card wider than the image → crop top/bottom
  const cuv = vec2(
    select(r.lessThan(1), st.x.sub(0.5).mul(r).add(0.5), st.x),
    select(r.lessThan(1), st.y, st.y.sub(0.5).div(r).add(0.5)),
  );
  const tex = texture(blank, cuv);

  const half = vec2(cardAspect * 0.5, 0.5);
  const rad = float(0.035);
  const q = st.sub(0.5).mul(vec2(cardAspect, 1));
  const d = length(max(abs(q).sub(half).add(rad), 0)).sub(rad);
  const alpha = smoothstep(0, -0.006, d);
  const edge = smoothstep(-0.016, -0.002, d).mul(0.1);

  const mat = new MeshBasicNodeMaterial({ side: DoubleSide, transparent: true });
  mat.colorNode = tex.rgb.add(edge);
  mat.opacityNode = alpha.mul(uLoaded);
  return { mat, tex, uImgAspect, uLoaded };
}

export async function createRibbonScene(canvas: HTMLCanvasElement, tier: Exclude<Tier, 'static'>, images: string[]): Promise<RibbonScene> {
  const gl = await createRenderer(canvas, tier);
  try {
    const { renderer } = gl;
    const scene = new Scene();
    const camera = new PerspectiveCamera(35, 16 / 9, 0.1, 100);
    const rail = buildRail();
    const ribbonLen = images.length * PITCH - GAP;

    const blank = new DataTexture(new Uint8Array([10, 10, 11, 255]), 1, 1);
    blank.needsUpdate = true;
    const loader = new TextureLoader();
    const loaded: Texture[] = [];
    const cards = images.map((src, i) => {
      const geo = new PlaneGeometry(1, 1, SEG_X, SEG_Y);
      const m = createCardMaterial(blank);
      const mesh = new Mesh(geo, m.mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = i;
      scene.add(mesh);
      const card = { mesh, geo, ...m, fade: 0 };
      loader.load(src, (t) => {
        t.colorSpace = SRGBColorSpace;
        t.anisotropy = 8;
        loaded.push(t);
        m.tex.value = t;
        const img = t.image as { width: number; height: number };
        m.uImgAspect.value = img.width / img.height;
        card.fade = 0.0001; // starts fading in on the next frames
      });
      return card;
    });

    // Grid (recomputed on resize)
    let cols = 3, rows = 2, cw = 2, ch = 1.26, vw = 1, vh = 1;
    const slots: Vector3[] = [];
    const GRID_Z = -8;
    const resize = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      const aspect = w / h;
      camera.aspect = aspect;
      // Below 16:9 keep the horizontal view fixed so the ribbon is never squashed.
      // Portrait (phones): keeping the whole width made the ribbon a thin strip; crop its sides instead so the
      // cards come through big and sweep past the screen edges.
      const keep = aspect < 0.9 ? 0.561 * Math.max(0.6, aspect / 0.9 * 0.85) : 0.561;
      camera.fov = aspect < 16 / 9 ? MathUtils.radToDeg(2 * Math.atan(keep / aspect)) : 35;
      camera.updateProjectionMatrix();
      vh = 2 * -GRID_Z * Math.tan(MathUtils.degToRad(camera.fov / 2));
      vw = vh * aspect;
      const narrow = aspect < 0.9;
      cols = narrow ? 2 : 3; rows = narrow ? 3 : 2;
      const gw = vw * (narrow ? 0.88 : 0.74);
      let gap = gw * 0.017;
      cw = (gw - gap * (cols - 1)) / cols;
      ch = cw * (CARD_H / CARD_W);
      const maxH = vh * 0.72;
      const gh = rows * ch + (rows - 1) * gap;
      if (gh > maxH) { const k = maxH / gh; cw *= k; ch *= k; gap *= k; }
      slots.length = 0;
      for (let i = 0; i < cols * rows; i++) {
        const c = i % cols, r = Math.floor(i / cols);
        slots.push(new Vector3(
          (c - (cols - 1) / 2) * (cw + gap),
          ((rows - 1) / 2 - r) * (ch + gap),
          GRID_Z,
        ));
      }
    };
    resize();

    const P = new Vector3(), T = new Vector3(), U = new Vector3(), Y = new Vector3(0, 1, 0), v = new Vector3();
    const mtx = new Matrix4(), q = new Quaternion(), e = new Euler(), one = new Vector3(1, 1, 1);

    const placeOnRail = (pos: BufferAttribute, sHead: number) => {
      for (let ix = 0; ix <= SEG_X; ix++) {
        // u runs head→tail along the rail so the front face looks at the camera on the far runs
        rail.sample(sHead - CARD_W + (ix / SEG_X) * CARD_W, P, T);
        U.copy(Y).addScaledVector(T, -T.dot(Y)).normalize();
        for (let iy = 0; iy <= SEG_Y; iy++) {
          const k = 0.5 - iy / SEG_Y;
          pos.setXYZ(iy * (SEG_X + 1) + ix, P.x + U.x * k * CARD_H, P.y + U.y * k * CARD_H, P.z + U.z * k * CARD_H);
        }
      }
    };
    const placeInGrid = (pos: BufferAttribute, slot: number, t: number) => {
      const c = slot % cols, r = Math.floor(slot / cols);
      const dx = c === 0 ? -1 : c === cols - 1 ? 1 : 0;
      const dy = rows === 1 ? 0 : r === 0 ? 1 : r === rows - 1 ? -1 : 0;
      const k = 1 - easeOut(t);
      // Each card flies in from its own side (top row from above, bottom row from below, outer cards from the sides) with a small tilt.
      v.copy(slots[slot]).add(new Vector3(dx * vw * 0.55 * k, (dy || (dx ? 0 : 1)) * vh * 0.6 * k, 2 * k));
      e.set(-(dy || 1) * 0.35 * k, dx * 0.3 * k, -dx * 0.12 * k);
      mtx.compose(v, q.setFromEuler(e), one);
      for (let ix = 0; ix <= SEG_X; ix++) {
        for (let iy = 0; iy <= SEG_Y; iy++) {
          P.set((ix / SEG_X - 0.5) * cw, (0.5 - iy / SEG_Y) * ch, 0).applyMatrix4(mtx);
          pos.setXYZ(iy * (SEG_X + 1) + ix, P.x, P.y, P.z);
        }
      }
    };

    return {
      render(p, dt) {
        const head = (rail.length + ribbonLen) * span(p, RIBBON[0], RIBBON[1]);
        const total = rail.length + ribbonLen;
        cards.forEach((card, i) => {
          if (card.fade > 0 && card.fade < 1) card.fade = Math.min(1, card.fade + dt * 2.5);
          card.uLoaded.value = card.fade;
          const pos = card.geo.attributes.position as BufferAttribute;
          const sHead = head - i * PITCH;
          // The card leaves the rail once it has fully run off screen, so there is never an empty frame.
          const leaveP = RIBBON[0] + ((rail.exit + i * PITCH + CARD_W) / total) * (RIBBON[1] - RIBBON[0]);
          const inGrid = i < slots.length && p >= leaveP;
          const visible = inGrid ? true : sHead > 0 && sHead - CARD_W < rail.length + 2;
          card.mesh.visible = visible && sHead > 0 && card.fade > 0; // no picture yet: no empty card
          if (!card.mesh.visible) return;
          if (inGrid) placeInGrid(pos, i, span(p, leaveP, leaveP + FLY));
          else placeOnRail(pos, sHead);
          pos.needsUpdate = true;
        });
        renderer.render(scene, camera);
      },
      resize,
      layout() {
        const w = canvas.clientWidth, h = canvas.clientHeight;
        const toPx = (s: Vector3) => ({
          x: (s.x / vw + 0.5) * w - (cw / vw) * w * 0.5,
          y: (0.5 - s.y / vh) * h - (ch / vh) * h * 0.5,
          w: (cw / vw) * w,
          h: (ch / vh) * h,
        });
        const out = slots.map(toPx);
        const rowGap = out.length > cols ? (out[0].y + out[0].h + out[cols].y) / 2 : h / 2;
        return { slots: out, rowGap };
      },
      dispose() {
        cards.forEach((c) => { c.geo.dispose(); c.mat.dispose(); });
        loaded.forEach((t) => t.dispose());
        blank.dispose();
        gl.dispose();
      },
    };
  } catch (err) {
    gl.dispose();
    throw err;
  }
}

import { Scene, PerspectiveCamera, Mesh, IcosahedronGeometry, BufferAttribute, DirectionalLight, AmbientLight, PointLight, MathUtils, Vector3, Color } from 'three/webgpu';
import { createRenderer } from './renderer';
import { createLiquidMaterial } from './liquidMaterial';
import type { Tier } from './quality';
import { themeColor } from './themeColor';

export type LiquidScene = {
  /** 0 AI (neural knot) · 1 Web (rounded slab) · 2 SEO (rising spire) · 3 Social (signal pulse); fractional values blend. */
  setMorph(p: number): void;
  setPointer(x: number, y: number): void;
  render(dt: number, t: number): void;
  resize(): void;
  dispose(): void;
};

/** Target position for a unit-sphere direction `d` for each service shape. */
const SHAPES: ((d: Vector3) => Vector3)[] = [
  // AI: knotted, neural bumps
  (d) => d.clone().multiplyScalar(1 + 0.22 * Math.sin(5 * d.x + 2) * Math.sin(5 * d.y) * Math.cos(5 * d.z)),
  // Web: rounded slab (squashed superellipsoid)
  (d) => {
    const m = Math.max(Math.abs(d.x), Math.abs(d.y) * 1.6, Math.abs(d.z) * 3);
    return new Vector3(d.x / m, (d.y / m) * 0.62, (d.z / m) * 0.3).multiplyScalar(1.15).lerp(d, 0.25);
  },
  // SEO: tapering spire
  (d) => { const y = d.y * 1.5; const taper = 1 - (d.y + 1) * 0.36; return new Vector3(d.x * taper * 0.8, y, d.z * taper * 0.8); },
  // Social: pulse — a lens-shaped disc with concentric signal ripples, facing the camera
  (d) => {
    const r = Math.hypot(d.x, d.y);
    const wave = 1 + 0.1 * Math.sin(r * 14);
    return new Vector3(d.x * 1.15 * wave, d.y * 1.15 * wave, d.z * 0.42 * (1 + 0.35 * Math.cos(r * 14)));
  },
];

export async function createLiquidScene(canvas: HTMLCanvasElement, tier: Exclude<Tier, 'static'>): Promise<LiquidScene> {
  const gl = await createRenderer(canvas, tier);
  try {
    const { renderer } = gl;
    const scene = new Scene();
    const camera = new PerspectiveCamera(30, 1, 0.1, 50);
    camera.position.set(0, 0, 6.2);

    const geo = new IcosahedronGeometry(1, tier === 'high' ? 48 : 24);
    const pos = geo.attributes.position;
    const d = new Vector3();
    geo.morphAttributes.position = SHAPES.map((shape) => {
      const arr = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        d.fromBufferAttribute(pos, i).normalize();
        const v = shape(d);
        arr.set([v.x - pos.getX(i), v.y - pos.getY(i), v.z - pos.getZ(i)], i * 3);
      }
      return new BufferAttribute(arr, 3);
    });
    geo.morphTargetsRelative = true;
    geo.computeVertexNormals();

    const { material } = createLiquidMaterial();
    const mesh = new Mesh(geo, material);
    mesh.morphTargetInfluences = [1, 0, 0, 0];
    scene.add(mesh);

    scene.add(new AmbientLight(0xffffff, 0.4));
    const key = new DirectionalLight(0xffffff, 2.5);
    key.position.set(3, 4, 5);
    scene.add(key);
    const lime = new PointLight(new Color(themeColor('--c-accent', '#9cff33')), 40, 14);
    lime.position.set(-3, -2, 3);
    scene.add(lime);

    let morph = 0;
    let shown = 0;
    const pointer = { x: 0, y: 0, sx: 0, sy: 0 };

    const resize = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();

    return {
      setMorph(p) { morph = MathUtils.clamp(p, 0, SHAPES.length - 1); },
      setPointer(x, y) { pointer.x = x; pointer.y = y; },
      render(dt, t) {
        shown = MathUtils.damp(shown, morph, 3, dt);
        const infl = mesh.morphTargetInfluences!;
        for (let i = 0; i < infl.length; i++) infl[i] = Math.max(0, 1 - Math.abs(shown - i));
        pointer.sx = MathUtils.damp(pointer.sx, pointer.x, 3, dt);
        pointer.sy = MathUtils.damp(pointer.sy, pointer.y, 3, dt);
        mesh.rotation.y = t * 0.25 + pointer.sx * 0.6;
        mesh.rotation.x = Math.sin(t * 0.4) * 0.15 + pointer.sy * 0.4;
        renderer.render(scene, camera);
      },
      resize,
      dispose() { geo.dispose(); material.dispose(); gl.dispose(); },
    };
  } catch (err) {
    gl.dispose(); // scene setup failed: still release the GPU context
    throw err;
  }
}

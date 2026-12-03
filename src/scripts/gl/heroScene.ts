import {
  Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, MeshBasicNodeMaterial, MeshPhysicalNodeMaterial,
  AmbientLight, DirectionalLight, PointLight, Color, MathUtils,
} from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createRenderer } from './renderer';
import { createScreenTexture } from './screenTexture';
import type { Tier } from './quality';
import { themeColor } from './themeColor';

export type HeroScene = {
  /** 0 = slab resting low and tilted back, 1 = upright and centred over the wordmark. */
  setProgress(p: number): void;
  /** Pointer in normalised device coords (-1..1). */
  setPointer(x: number, y: number): void;
  render(dt: number, t: number): void;
  resize(): void;
  dispose(): void;
};

const W = 3.2, H = 2.0, D = 0.12;

export async function createHeroScene(canvas: HTMLCanvasElement, tier: Exclude<Tier, 'static'>): Promise<HeroScene> {
  const gl = await createRenderer(canvas, tier);
  try {
    const { renderer } = gl;
    const scene = new Scene();
    const camera = new PerspectiveCamera(32, 1, 0.1, 50);
    camera.position.set(0, 0, 7.2);

    const device = new Group();
    scene.add(device);

    const seg = tier === 'high' ? 6 : 3;
    const bodyGeo = new RoundedBoxGeometry(W, H, D, seg, 0.09);
    const bodyMat = new MeshPhysicalNodeMaterial({ color: new Color('#0c0c0c'), metalness: 0.6, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.15 });
    const body = new Mesh(bodyGeo, bodyMat);
    device.add(body);

    // Lime rim: a slightly larger lime shell behind the body reads as an edge light.
    const rimGeo = new RoundedBoxGeometry(W + 0.035, H + 0.035, D * 0.6, seg, 0.1);
    const rimMat = new MeshBasicNodeMaterial({ color: new Color(themeColor('--c-accent', '#9cff33')) });
    const rim = new Mesh(rimGeo, rimMat);
    rim.position.z = -0.03;
    device.add(rim);

    const screen = createScreenTexture(tier === 'high' ? 0.8 : 0.6);
    const screenGeo = new PlaneGeometry(W - 0.16, H - 0.16);
    const screenMat = new MeshBasicNodeMaterial({ map: screen.texture });
    const screenMesh = new Mesh(screenGeo, screenMat);
    screenMesh.position.z = D / 2 + 0.002;
    device.add(screenMesh);

    scene.add(new AmbientLight(0xffffff, 0.35));
    const key = new DirectionalLight(0xffffff, 2.2);
    key.position.set(3, 4, 5);
    scene.add(key);
    const lime = new PointLight(new Color(themeColor('--c-accent', '#9cff33')), 30, 12);
    lime.position.set(-3, -2.5, 2);
    scene.add(lime);

    let progress = 0;
    const pointer = { x: 0, y: 0, sx: 0, sy: 0 };

    const resize = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Keep the device a similar visual width on narrow screens.
      camera.position.z = camera.aspect < 1 ? 7.2 / Math.max(camera.aspect, 0.5) * 0.75 : 7.2;
      camera.updateProjectionMatrix();
    };
    resize();

    return {
      setProgress(p) { progress = MathUtils.clamp(p, 0, 1); },
      setPointer(x, y) { pointer.x = x; pointer.y = y; },
      render(dt, t) {
        pointer.sx = MathUtils.damp(pointer.sx, pointer.x, 4, dt);
        pointer.sy = MathUtils.damp(pointer.sy, pointer.y, 4, dt);
        const e = 1 - Math.pow(1 - progress, 3);
        // Portrait screens: keep the device between the wordmark and the intro text.
        const portrait = camera.aspect < 1;
        device.position.y = MathUtils.lerp(portrait ? -0.35 : -1.9, portrait ? 0.55 : 0.05, e) + Math.sin(t * 0.9) * 0.03;
        device.rotation.x = MathUtils.lerp(-0.62, 0, e) - pointer.sy * 0.18;
        device.rotation.y = MathUtils.lerp(0.28, 0, e) + pointer.sx * 0.28;
        device.rotation.z = MathUtils.lerp(-0.06, 0, e);
        const s = portrait ? MathUtils.lerp(0.62, 0.8, e) : MathUtils.lerp(0.78, 1.08, e);
        device.scale.setScalar(s);
        lime.position.x = -3 + pointer.sx * 1.5;
        screen.update(dt, t);
        renderer.render(scene, camera);
      },
      resize,
      dispose() {
        screen.dispose();
        [bodyGeo, rimGeo, screenGeo].forEach((g) => g.dispose());
        [bodyMat, rimMat, screenMat].forEach((m) => m.dispose());
        gl.dispose();
      },
    };
  } catch (err) {
    gl.dispose(); // scene setup failed: still release the GPU context
    throw err;
  }
}

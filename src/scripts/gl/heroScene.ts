import {
  Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, MeshBasicNodeMaterial, MeshPhysicalNodeMaterial,
  AmbientLight, DirectionalLight, PointLight, Color, MathUtils,
  InstancedMesh, IcosahedronGeometry, Object3D, CanvasTexture, SRGBColorSpace,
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

    // Ambience: a soft accent glow behind the device and a slow cloud of particles around it.
    const glowTex = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 256;
      const g = c.getContext('2d')!;
      const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
      const tex = new CanvasTexture(c);
      tex.colorSpace = SRGBColorSpace;
      return tex;
    })();
    const glowGeo = new PlaneGeometry(W * 2.6, H * 2.9);
    const glowMat = new MeshBasicNodeMaterial({ map: glowTex, transparent: true, depthWrite: false, opacity: 0 });
    const glow = new Mesh(glowGeo, glowMat);
    glow.position.z = -0.5;
    device.add(glow);

    const COUNT = tier === 'high' ? 260 : 140;
    const dotGeo = new IcosahedronGeometry(1, 1);
    const dotMat = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, opacity: 0.85 });
    const dots = new InstancedMesh(dotGeo, dotMat, COUNT);
    scene.add(dots);
    const seeds = Array.from({ length: COUNT }, () => ({
      a: Math.random() * Math.PI * 2,                 // angle around the device
      r: 2.1 + Math.random() * 2.4,                   // orbit radius
      y: (Math.random() - 0.5) * 3.4,                 // height
      z: -2.4 + Math.random() * 3.2,                  // depth
      sp: (0.04 + Math.random() * 0.1) * (Math.random() < 0.5 ? -1 : 1),
      ph: Math.random() * Math.PI * 2,
      sz: 0.006 + Math.random() * 0.016,
    }));
    const tmp = new Object3D();
    const applyTheme = () => {
      glowMat.color = new Color(themeColor('--c-accent', '#9cff33'));
      dotMat.color = new Color(themeColor('--c-accent-ink', '#9cff33'));
      // Lime glow reads strongly on graphite; on paper it is a softer wash.
      glowMat.userData.max = document.documentElement.dataset.theme === 'dark' ? 0.32 : 0.34;
    };
    applyTheme();
    document.addEventListener('av:themechange', applyTheme);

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

        // Glow breathes and brightens as the device rises; particles drift, spread with scroll and
        // lean with the pointer.
        glowMat.opacity = (glowMat.userData.max as number) * (0.55 + 0.45 * e) * (0.9 + 0.1 * Math.sin(t * 1.3));
        const spread = 1 + e * 0.35;
        for (let i = 0; i < COUNT; i++) {
          const q = seeds[i];
          const a = q.a + t * q.sp;
          tmp.position.set(
            Math.cos(a) * q.r * 1.25 * spread + pointer.sx * 0.25 * (q.z + 2.4),
            device.position.y + q.y * spread + Math.sin(t * 0.6 + q.ph) * 0.12 - pointer.sy * 0.15 * (q.z + 2.4),
            q.z + Math.sin(a) * 0.6,
          );
          tmp.scale.setScalar(q.sz * (0.75 + 0.25 * Math.sin(t * 2 + q.ph)));
          tmp.updateMatrix();
          dots.setMatrixAt(i, tmp.matrix);
        }
        dots.instanceMatrix.needsUpdate = true;
        screen.update(dt, t);
        renderer.render(scene, camera);
      },
      resize,
      dispose() {
        screen.dispose();
        document.removeEventListener('av:themechange', applyTheme);
        glowTex.dispose();
        [bodyGeo, rimGeo, screenGeo, glowGeo, dotGeo].forEach((g) => g.dispose());
        [bodyMat, rimMat, screenMat, glowMat, dotMat].forEach((m) => m.dispose());
        dots.dispose();
        gl.dispose();
      },
    };
  } catch (err) {
    gl.dispose(); // scene setup failed: still release the GPU context
    throw err;
  }
}

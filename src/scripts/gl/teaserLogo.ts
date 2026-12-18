// The Learnisium Hub logo in 3D for the launch teaser. Its exact outline (traced from the logo image
// into assets/launch/learnisium-mark-shape.json) is extruded into a solid badge, and the logo image
// is painted onto it, so from the front it matches the original exactly and it has real depth, light
// and shine when it turns. It builds itself up in pixels from the bottom, then sways and turns
// towards the pointer.
import {
  Scene, PerspectiveCamera, Mesh, Group, ExtrudeGeometry, Shape, Path, Vector2, Vector3, Box3, Color, MathUtils,
  MeshPhysicalNodeMaterial, AmbientLight, HemisphereLight, DirectionalLight, PMREMGenerator, TextureLoader, SRGBColorSpace,
} from 'three/webgpu';
import { positionWorld, positionLocal, normalLocal, texture, uniform, floor, fract, sin, dot, vec2, vec3, step, mix, abs, smoothstep } from 'three/tsl';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import outline from '../../assets/launch/learnisium-mark-shape.json';
import { createRenderer, type GL } from './renderer';
import { getTier } from './quality';

export type TeaserLogo = { dispose(): void };

type Outline = { w: number; h: number; shapes: { outer: number[][]; holes: number[][][] }[] };

const DEPTH = 0.2;     // thickness of the badge (the logo is 2 units wide)
const BUILD_MS = 2600; // how long the pixel build-up takes
const PIXEL = 15;      // pixel cells per world unit during the build-up

function badgeGeometries(o: Outline): ExtrudeGeometry[] {
  const v = (p: number[]) => new Vector2(p[0], p[1]);
  return o.shapes.map((s) => {
    const shape = new Shape(s.outer.map(v));
    s.holes.forEach((h) => shape.holes.push(new Path(h.map(v))));
    return new ExtrudeGeometry(shape, { depth: DEPTH, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.008, bevelSegments: 3, curveSegments: 1 });
  });
}

export async function mountTeaserLogo(canvas: HTMLCanvasElement, src: string, pointerArea: HTMLElement): Promise<TeaserLogo | null> {
  const tier = await getTier();
  if (tier === 'static') return null;
  const tex = await new TextureLoader().loadAsync(src);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;

  let gl: GL;
  try { gl = await createRenderer(canvas, tier); } catch { tex.dispose(); return null; }
  const { renderer } = gl;

  const scene = new Scene();
  const camera = new PerspectiveCamera(28, 1, 0.1, 50);

  // Soft studio reflections, so the surface reads as a real object.
  let env: { dispose(): void } | null = null;
  try {
    const pmrem = new PMREMGenerator(renderer);
    const rt = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = rt.texture;
    scene.environmentIntensity = 0.22;
    env = rt;
    pmrem.dispose();
  } catch { /* lights alone still work */ }
  scene.add(new AmbientLight(0xffffff, 0.2));
  scene.add(new HemisphereLight(0xf2fffc, 0x0b3b39, 0.35));
  const key = new DirectionalLight(0xffffff, 1.0);
  key.position.set(2.5, 3, 5);
  const rim = new DirectionalLight(new Color('#5fe3cf'), 1.2);
  rim.position.set(-4, 2, -3);
  scene.add(key, rim);

  // Pixel build-up: everything above the rising line is hidden; at the line the surface breaks
  // into square cells that switch on one by one, so it assembles in pixels from the bottom.
  const build = uniform(-3);
  const cell = floor(positionWorld.mul(PIXEL));
  const rnd = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))).mul(43758.5453));
  const shown = step(rnd.mul(0.5), build.sub(positionWorld.y));

  // The logo image painted onto the shape (front and back), its own colours carried round the sides,
  // a little darker there so the edges read as depth.
  const o = outline as Outline;
  const paint = texture(tex, vec2(positionLocal.x.div(o.w), positionLocal.y.div(o.h)));
  // Face: the logo's own colours, partly self-lit so they stay true to the original while the
  // light still models the surface. Sides: a solid deep teal, so the depth reads cleanly.
  const facing = abs(normalLocal.z);
  const deep = vec3(0.016, 0.2, 0.19);
  const front = smoothstep(0.82, 0.97, facing); // 1 on the face, 0 on the sides and bevel
  const base = mix(deep, paint.rgb, front);
  const mat = new MeshPhysicalNodeMaterial({ roughness: 0.5, metalness: 0.0, clearcoat: 0.2, clearcoatRoughness: 0.35 });
  mat.colorNode = base.mul(0.45);
  mat.emissiveNode = paint.rgb.mul(front).mul(0.7);
  mat.opacityNode = shown;
  mat.alphaTest = 0.5;

  const logo = new Group();
  badgeGeometries(o).forEach((g) => logo.add(new Mesh(g, mat)));
  logo.position.set(-o.w / 2, -o.h / 2, -DEPTH / 2); // turn about the middle
  const badge = new Group();
  badge.add(logo);
  scene.add(badge);
  const size = new Box3().setFromObject(logo).getSize(new Vector3());
  const bottom = -size.y / 2 - 0.15, top = size.y / 2 + 0.7;

  // Pointer: the logo turns towards it; on touch screens it just sways.
  const aim = { x: 0, y: 0 };
  const onMove = (e: PointerEvent) => {
    const rc = pointerArea.getBoundingClientRect();
    aim.x = ((e.clientX - rc.left) / rc.width - 0.5) * 2;
    aim.y = ((e.clientY - rc.top) / rc.height - 0.5) * 2;
  };
  pointerArea.addEventListener('pointermove', onMove);

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const fitH = size.y * 1.06, fitW = size.x * 1.1;
    const vFov = MathUtils.degToRad(camera.fov);
    const dist = Math.max(fitH / 2 / Math.tan(vFov / 2), fitW / 2 / Math.tan(vFov / 2) / camera.aspect);
    camera.position.set(0, 0, dist + size.z / 2);
    camera.updateProjectionMatrix();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  // The build-up clock starts after the first frames, once the shaders are compiled, so it is seen.
  let born = 0, frames = 0, last = performance.now(), ry = 0, rx = 0;
  renderer.setAnimationLoop((now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (frames < 3) { frames++; born = now; }
    const k = Math.min(1, (now - born) / BUILD_MS);
    build.value = bottom + (1 - Math.pow(1 - k, 2)) * (top - bottom);
    const s = now / 1000;
    const tY = Math.sin(s * 0.5) * 0.38 + aim.x * 0.45;
    const tX = Math.sin(s * 0.7) * 0.07 + aim.y * 0.22;
    ry += (tY - ry) * Math.min(1, dt * 3);
    rx += (tX - rx) * Math.min(1, dt * 3);
    badge.rotation.set(rx, ry, 0);
    badge.position.y = Math.sin(s * 1.1) * 0.035;
    renderer.render(scene, camera);
  });
  canvas.classList.add('is-ready');

  return {
    dispose() {
      ro.disconnect();
      pointerArea.removeEventListener('pointermove', onMove);
      gl.dispose();
      env?.dispose();
      logo.traverse((ch) => { if ((ch as Mesh).isMesh) (ch as Mesh).geometry.dispose(); });
      mat.dispose();
      tex.dispose();
    },
  };
}

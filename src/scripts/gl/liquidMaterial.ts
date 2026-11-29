import { MeshPhysicalNodeMaterial, Color } from 'three/webgpu';
import { Fn, positionLocal, normalLocal, normalView, positionViewDirection, time, uniform, vec3, float, mix, dot, pow, sin, abs, clamp, mx_noise_float } from 'three/tsl';

/**
 * Liquid chrome with a thin-film iridescent rim. Vertices breathe along their normals with
 * animated noise; the colour shifts lime → cyan → violet at grazing angles. Runs on WebGPU and
 * WebGL2 unchanged (TSL). `uAmp` controls how liquid the surface looks.
 */
export function createLiquidMaterial() {
  const uAmp = uniform(0.12);
  const uSpeed = uniform(0.35);

  const mat = new MeshPhysicalNodeMaterial({ color: new Color('#0b0b0b'), metalness: 1, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08 });

  const displacement = Fn(() => {
    const p = positionLocal.mul(1.6).add(vec3(0, time.mul(uSpeed), 0));
    return mx_noise_float(p).mul(uAmp);
  });
  mat.positionNode = positionLocal.add(normalLocal.mul(displacement()));

  const rim = Fn(() => {
    const f = pow(float(1).sub(clamp(abs(dot(normalView, positionViewDirection)), 0, 1)), 2.2);
    const phase = sin(f.mul(9).add(time.mul(0.6)));
    const lime = vec3(0.61, 1.0, 0.2);
    const cyan = vec3(0.2, 0.9, 1.0);
    const violet = vec3(0.55, 0.35, 1.0);
    const film = mix(mix(lime, cyan, phase.mul(0.5).add(0.5)), violet, f.mul(0.6));
    return film.mul(f).mul(1.6);
  });
  mat.emissiveNode = rim();

  return { material: mat, uAmp, uSpeed };
}

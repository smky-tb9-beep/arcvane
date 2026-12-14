/*
 * Vortex Dust Fall: a bright wire ring in a horizontal plane with a column of dust spilling off its
 * rim and falling away below it. Ported from the supplied Originkit component (React removed).
 * Every particle is analytic: its whole life is a closed-form function of fract(u + phase), so the
 * loop is seamless and the first frame is already at steady state. One drawArrays(POINTS) for the
 * dust, one TRIANGLE_STRIP ribbon for the ring, additive blending on a transparent canvas.
 * Hovering the host tilts the camera toward the cursor, pulls it in and speeds the swirl.
 */

const DPR_CAP = 1.5;
const FOV_DEG = 42;
const TAU = Math.PI * 2;
const PTS_PER_DENSITY = 300;
const RADIUS_REF = 300;
const DOT_REF = 2.0;
const BLUR_REF = 5000;
const LIFE_AT_50 = 3.2;
const DRIFT = 0.05;
const SPIN_LAMBDA = 3.0;
const FALL_EASE = 1.35;
const SPRAY_PEAK = 0.08;
const SPRAY_RIM = 0.5;
const FRAME_SHIFT = 0.24;
const BIRTH_R0 = 0.35;
const ARM_SPREAD = TAU * 0.75;
const ARM_TURNS = 2.0;
const RIBBON = 3.0;
const RING_SEG = 720;

export type VortexOptions = {
  /** Dust colour (rgb 0..1) and intensity. */
  dust: [number, number, number]; dustAlpha: number;
  /** Ring colour (rgb 0..1) and intensity. */
  ring: [number, number, number]; ringAlpha: number;
  density: number; dotSize: number; speed: number; distance: number; tilt: number;
  radius: number; thickness: number; height: number; spin: number; spray: number;
  scatter: number; blur: number; hover: number; hoverEase: number;
  /** Fraction of the frame height the ring sits above centre. */
  frameShift: number;
};

export const VORTEX_DEFAULTS = (): VortexOptions => ({
  dust: [1, 1, 1], dustAlpha: 1, ring: [1, 1, 1], ringAlpha: 1,
  density: 129, dotSize: 107, speed: 46, distance: 1495, tilt: 7,
  radius: 142, thickness: 11, height: 140, spin: 36, spray: 0,
  scatter: 300, blur: 0, hover: 103, hoverEase: 0.6, frameShift: FRAME_SHIFT,
});

const VERT_DUST = `
precision highp float;
attribute vec4 aA;
attribute vec2 aB;
uniform vec2  uRes;
uniform float uFocal, uPhase, uRadius, uRise, uFall, uSpinTurns, uScatter, uDotWorld, uBlurK, uCamDist, uTilt, uYPx, uAlpha;
varying float vAlpha;
const float TAU = 6.2831853;
void main() {
  float tau = fract(aA.y + uPhase);
  float ang = aA.x * ${ARM_SPREAD.toFixed(6)} + aA.y * TAU * ${ARM_TURNS.toFixed(1)};
  float rN = mix(${BIRTH_R0.toFixed(3)}, 1.0, sqrt(aA.z));
  float r  = uRadius * rN * (1.0 + ${DRIFT.toFixed(3)} * tau);
  float tp   = ${SPRAY_PEAK.toFixed(3)};
  float bump = (tau / tp) * exp(1.0 - tau / tp);
  float rimW = smoothstep(${SPRAY_RIM.toFixed(3)}, 1.0, rN);
  float y    = uRise * bump * rimW - uFall * pow(tau, ${FALL_EASE.toFixed(2)});
  float L  = ${SPIN_LAMBDA.toFixed(1)};
  float sp = (1.0 - exp(-L * tau)) / (1.0 - exp(-L));
  float th = ang + uSpinTurns * TAU * sp;
  vec3 p = vec3(r * cos(th), y, r * sin(th));
  float n = aA.w * TAU;
  p.x += uScatter * tau * sin(n * 3.1 + tau * 5.3);
  p.z += uScatter * tau * sin(n * 4.7 + tau * 4.1 + 1.7);
  p.y += uScatter * tau * 0.6 * sin(n * 2.3 + tau * 6.7 + 3.3);
  float ct = cos(uTilt), st = sin(uTilt);
  float y2 =  p.y * ct - p.z * st;
  float z2 =  p.y * st + p.z * ct;
  float rz = uCamDist - z2;
  float live = step(1.0, rz);
  rz = max(rz, 1.0);
  vec2 s = vec2(p.x, y2) * uFocal / rz;
  s.y += uYPx;
  gl_Position = vec4(s / (uRes * 0.5), 0.0, 1.0);
  float sizePx = uDotWorld * (0.6 + 0.8 * aB.x) * uFocal / rz;
  float coc    = uBlurK * uFocal / (rz * rz);
  float tot    = sizePx + coc;
  float ratio  = max(tot / max(sizePx, 0.0001), 1.0);
  gl_PointSize = clamp(tot, 1.0, 64.0);
  float fadeIn  = smoothstep(0.0, 0.02, tau);
  float fadeOut = pow(1.0 - tau, 0.7);
  vAlpha = uAlpha * live * fadeIn * fadeOut * (0.35 + 0.65 * aB.y) * pow(ratio, -1.2);
}`;

const FRAG_DUST = `
precision highp float;
uniform vec3 uColor;
varying float vAlpha;
void main() {
  vec2 d = gl_PointCoord - 0.5;
  float r2 = dot(d, d) * 4.0;
  if (r2 > 1.0) discard;
  float a = vAlpha * exp(-r2 * 3.0);
  gl_FragColor = vec4(uColor * a, a);
}`;

const VERT_RING = `
precision highp float;
attribute vec2 aRing;
uniform vec2  uRes;
uniform float uFocal, uRadius, uCamDist, uTilt, uYPx, uThick, uSeg;
varying float vSide;
varying float vNear;
const float TAU = 6.2831853;
vec2 projPx(float a, out float rz) {
  vec3 p = vec3(uRadius * cos(a), 0.0, uRadius * sin(a));
  float ct = cos(uTilt), st = sin(uTilt);
  float y2 = p.y * ct - p.z * st;
  float z2 = p.y * st + p.z * ct;
  rz = max(uCamDist - z2, 1.0);
  return vec2(p.x, y2) * uFocal / rz + vec2(0.0, uYPx);
}
void main() {
  float a0 = aRing.x * TAU;
  float a1 = a0 + TAU / uSeg;
  float rz0, rz1;
  vec2 s0 = projPx(a0, rz0);
  vec2 s1 = projPx(a1, rz1);
  vec2 d  = s1 - s0;
  float dl = max(length(d), 0.0001);
  vec2 nrm = vec2(-d.y, d.x) / dl;
  float near  = uCamDist / rz0;
  float halfW = uThick * 0.5 * ${RIBBON.toFixed(1)} * near;
  vec2 px = s0 + nrm * aRing.y * halfW;
  gl_Position = vec4(px / (uRes * 0.5), 0.0, 1.0);
  vSide = aRing.y;
  vNear = near;
}`;

const FRAG_RING = `
precision highp float;
uniform vec3  uColor;
uniform float uAlpha;
varying float vSide;
varying float vNear;
void main() {
  float s    = abs(vSide);
  float core = exp(-pow(s * ${RIBBON.toFixed(1)}, 2.0) * 4.0);
  float halo = exp(-s * s * 2.2) * 0.20;
  float a    = (core + halo) * uAlpha * clamp(vNear, 0.7, 1.4);
  gl_FragColor = vec4(uColor * a, a);
}`;

function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function linkProg(gl: WebGLRenderingContext, vs: string, fs: string): WebGLProgram {
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('vortex shader: ' + gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, vs));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('vortex link: ' + gl.getProgramInfoLog(prog));
  return prog;
}

/**
 * Fills `host` (which needs a size) with the vortex. `getOpts` is read every frame. With `still`
 * (reduced motion) it draws one frame and stops. Throws if WebGL is unavailable.
 */
export function mountVortex(host: HTMLElement, getOpts: () => VortexOptions, still = false): () => void {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
  host.appendChild(canvas);
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, depth: false });
  if (!gl) { canvas.remove(); throw new Error('no WebGL'); }

  const dustProg = linkProg(gl, VERT_DUST, FRAG_DUST);
  const ringProg = linkProg(gl, VERT_RING, FRAG_RING);
  const U = (p: WebGLProgram, n: string) => gl.getUniformLocation(p, n);
  const dA = { a: gl.getAttribLocation(dustProg, 'aA'), b: gl.getAttribLocation(dustProg, 'aB') };
  const dU = Object.fromEntries(['uRes', 'uFocal', 'uPhase', 'uRadius', 'uRise', 'uFall', 'uSpinTurns', 'uScatter', 'uDotWorld', 'uBlurK', 'uCamDist', 'uTilt', 'uYPx', 'uAlpha', 'uColor'].map((n) => [n, U(dustProg, n)]));
  const rAttr = gl.getAttribLocation(ringProg, 'aRing');
  const rU = Object.fromEntries(['uRes', 'uFocal', 'uRadius', 'uCamDist', 'uTilt', 'uYPx', 'uThick', 'uSeg', 'uColor', 'uAlpha'].map((n) => [n, U(ringProg, n)]));

  const aBuf = gl.createBuffer()!, bBuf = gl.createBuffer()!;
  let builtDensity = -1, count = 0;
  const buildDust = (d: number) => {
    count = Math.max(1000, Math.round(d * PTS_PER_DENSITY));
    const arrA = new Float32Array(count * 4), arrB = new Float32Array(count * 2);
    const rnd = mulberry32(0x51dd0c7);
    for (let i = 0; i < count; i++) {
      arrA[i * 4] = rnd(); arrA[i * 4 + 1] = rnd(); arrA[i * 4 + 2] = rnd(); arrA[i * 4 + 3] = rnd();
      arrB[i * 2] = rnd(); arrB[i * 2 + 1] = rnd();
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, aBuf); gl.bufferData(gl.ARRAY_BUFFER, arrA, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, bBuf); gl.bufferData(gl.ARRAY_BUFFER, arrB, gl.STATIC_DRAW);
    builtDensity = d;
  };

  const ringBuf = gl.createBuffer()!;
  const ringVerts = (RING_SEG + 1) * 2;
  {
    const arr = new Float32Array(ringVerts * 2);
    for (let i = 0; i <= RING_SEG; i++) {
      const t = i / RING_SEG;
      arr[i * 4] = t; arr[i * 4 + 1] = -1; arr[i * 4 + 2] = t; arr[i * 4 + 3] = 1;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, ringBuf); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
  }

  gl.disable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);

  let dpr = 1;
  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP);
    const w = Math.max(1, Math.round((canvas.clientWidth || host.clientWidth || 1) * dpr));
    const h = Math.max(1, Math.round((canvas.clientHeight || host.clientHeight || 1) * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    if (still) draw(0);
  };

  // Pointer, normalised -1..1 with +y up; eased toward each frame.
  const ptr = { x: 0, y: 0, active: 0 };
  let hoverY = 0, hoverAmt = 0;
  const onMove = (e: PointerEvent) => {
    const r = host.getBoundingClientRect();
    ptr.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    ptr.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
    ptr.active = 1;
  };
  const onLeave = () => { ptr.x = 0; ptr.y = 0; ptr.active = 0; };
  host.addEventListener('pointermove', onMove);
  host.addEventListener('pointerleave', onLeave);

  let phase = 0;
  let last = performance.now();
  let raf = 0;
  let onScreen = true;

  function draw(dt: number) {
    const L = getOpts();
    if (L.density !== builtDensity) buildDust(L.density);
    const k = 1 - Math.exp(-dt / Math.max(0.05, L.hoverEase));
    hoverY += (ptr.y - hoverY) * k;
    hoverAmt += (ptr.active - hoverAmt) * k;
    const amount = L.hover / 100;
    phase = (phase + (dt * ((L.speed / 50) * (1 + hoverAmt * amount * 0.6))) / LIFE_AT_50) % 1;

    const w = canvas.width, h = canvas.height;
    const focal = h / (2 * Math.tan((FOV_DEG / 2) * (Math.PI / 180)));
    const radius = RADIUS_REF * (L.radius / 100);
    const fallH = radius * (L.height / 100);
    const tiltRad = (L.tilt * Math.PI) / 180 + hoverY * amount * hoverAmt * ((10 * Math.PI) / 180);
    const camDist = L.distance - hoverAmt * amount * 150;
    const yPx = h * L.frameShift;

    gl!.clearColor(0, 0, 0, 0);
    gl!.clear(gl!.COLOR_BUFFER_BIT);

    gl!.useProgram(dustProg);
    gl!.uniform2f(dU.uRes, w, h);
    gl!.uniform1f(dU.uFocal, focal);
    gl!.uniform1f(dU.uPhase, phase);
    gl!.uniform1f(dU.uRadius, radius);
    gl!.uniform1f(dU.uRise, fallH * (L.spray / 400));
    gl!.uniform1f(dU.uFall, fallH);
    gl!.uniform1f(dU.uSpinTurns, (L.spin / 100) * 1.5);
    gl!.uniform1f(dU.uScatter, radius * (L.scatter / 100) * 0.15);
    gl!.uniform1f(dU.uDotWorld, DOT_REF * (L.dotSize / 100) * dpr);
    gl!.uniform1f(dU.uBlurK, BLUR_REF * (L.blur / 100) * dpr);
    gl!.uniform1f(dU.uCamDist, camDist);
    gl!.uniform1f(dU.uTilt, tiltRad);
    gl!.uniform1f(dU.uYPx, yPx);
    gl!.uniform1f(dU.uAlpha, L.dustAlpha);
    gl!.uniform3f(dU.uColor, L.dust[0], L.dust[1], L.dust[2]);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, aBuf);
    gl!.enableVertexAttribArray(dA.a);
    gl!.vertexAttribPointer(dA.a, 4, gl!.FLOAT, false, 0, 0);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, bBuf);
    gl!.enableVertexAttribArray(dA.b);
    gl!.vertexAttribPointer(dA.b, 2, gl!.FLOAT, false, 0, 0);
    gl!.drawArrays(gl!.POINTS, 0, count);
    gl!.disableVertexAttribArray(dA.a);
    gl!.disableVertexAttribArray(dA.b);

    gl!.useProgram(ringProg);
    gl!.uniform2f(rU.uRes, w, h);
    gl!.uniform1f(rU.uFocal, focal);
    gl!.uniform1f(rU.uRadius, radius);
    gl!.uniform1f(rU.uCamDist, camDist);
    gl!.uniform1f(rU.uTilt, tiltRad);
    gl!.uniform1f(rU.uYPx, yPx);
    gl!.uniform1f(rU.uThick, L.thickness * dpr);
    gl!.uniform1f(rU.uSeg, RING_SEG);
    gl!.uniform3f(rU.uColor, L.ring[0], L.ring[1], L.ring[2]);
    gl!.uniform1f(rU.uAlpha, L.ringAlpha);
    gl!.bindBuffer(gl!.ARRAY_BUFFER, ringBuf);
    gl!.enableVertexAttribArray(rAttr);
    gl!.vertexAttribPointer(rAttr, 2, gl!.FLOAT, false, 0, 0);
    gl!.drawArrays(gl!.TRIANGLE_STRIP, 0, ringVerts);
    gl!.disableVertexAttribArray(rAttr);
  }

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    if (!onScreen || document.hidden) return;
    draw(dt);
  };

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const io = new IntersectionObserver((es) => { onScreen = es[es.length - 1].isIntersecting; }, { rootMargin: '64px' });
  io.observe(host);
  resize();
  if (still) draw(0);
  else raf = requestAnimationFrame(frame);

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    io.disconnect();
    host.removeEventListener('pointermove', onMove);
    host.removeEventListener('pointerleave', onLeave);
    canvas.remove();
  };
}

/**
 * Prints on a line, drawn in WebGL2 so each one moves like hanging cloth:
 *  - it ripples gently all the time, stronger toward the free bottom edge,
 *  - scrolling swings it on its pegs and bends it back, with a little overshoot,
 *  - the mouse pushes a soft bulge into the print under it,
 *  - folds are shaded and each print casts a soft shadow on the ones behind it.
 * The wire and pegs are drawn on a 2D canvas on top, through the projected peg points.
 */

const VS = `#version 300 es
in vec2 a_uv;
uniform mat4 u_mvp;
uniform float u_w, u_h, u_t, u_ph, u_amp, u_bend, u_hov, u_shadow;
uniform vec2 u_mouse;
out vec2 v_uv;
out float v_shade;
float disp(vec2 q) {
  float hang = pow(q.y, 1.35);
  float w1 = sin(q.x * 5.2 + u_t * 1.7 + u_ph + q.y * 1.5);
  float w2 = sin(q.x * 2.1 - u_t * 1.15 + q.y * 3.4 + u_ph * 1.7);
  float w3 = sin((q.x + q.y) * 9.0 + u_t * 3.3 + u_ph);
  float z = hang * u_amp * (0.62 * w1 + 0.38 * w2 + 0.25 * w3 * u_hov);
  z += u_bend * hang * hang;
  vec2 d = vec2((q.x - u_mouse.x) * u_w / u_h, q.y - u_mouse.y);
  z += u_hov * 0.13 * exp(-dot(d, d) / 0.05) * (0.35 + q.y);
  return z;
}
void main() {
  vec2 q = vec2(a_uv.x, 1.0 - a_uv.y);
  float z = disp(q);
  float e = 0.01;
  float dzx = (disp(q + vec2(e, 0.0)) - z) / e;
  float dzy = (disp(q + vec2(0.0, e)) - z) / e;
  v_shade = clamp(1.0 - dzx * 0.55 + dzy * 0.35, 0.55, 1.22);
  vec3 p = vec3((a_uv.x - 0.5) * u_w, -q.y * u_h - 0.03 * sin(3.14159 * a_uv.x) * (1.0 - q.y * 0.6), z);
  if (u_shadow > 0.5) { p.xy = p.xy * vec2(1.02, 1.04) + vec2(0.05, -0.08); p.z -= 0.06; }
  gl_Position = u_mvp * vec4(p, 1.0);
  v_uv = a_uv;
}`;

const FS = `#version 300 es
precision highp float;
in vec2 v_uv;
in float v_shade;
uniform sampler2D u_tex;
uniform float u_imgAspect, u_w, u_h, u_alpha, u_shadow, u_hasTex;
uniform vec3 u_paper;
out vec4 o;
void main() {
  if (u_shadow > 0.5) {
    vec2 c = abs(v_uv - 0.5) * 2.0;
    float a = (1.0 - smoothstep(0.7, 1.0, c.x)) * (1.0 - smoothstep(0.6, 1.0, c.y));
    o = vec4(0.0, 0.0, 0.0, a * 0.32 * u_alpha);
    return;
  }
  float bx = 0.022, by = bx * u_w / u_h;
  vec3 col = u_paper;
  if (gl_FrontFacing) {
    if (v_uv.x > bx && v_uv.x < 1.0 - bx && v_uv.y > by && v_uv.y < 1.0 - by) {
      vec2 iu = (v_uv - vec2(bx, by)) / (1.0 - 2.0 * vec2(bx, by));
      float printA = (u_w * (1.0 - 2.0 * bx)) / (u_h * (1.0 - 2.0 * by));
      vec2 t = iu;
      if (u_imgAspect < printA) t.y = 1.0 - (1.0 - iu.y) * (u_imgAspect / printA);
      else t.x = 0.5 + (iu.x - 0.5) * (printA / u_imgAspect);
      col = mix(vec3(0.86), texture(u_tex, t).rgb, u_hasTex);
    } else {
      // paper edge: a faint fibre texture so the frame reads as paper
      col *= 0.97 + 0.03 * fract(sin(dot(floor(v_uv * 400.0), vec2(12.9898, 78.233))) * 43758.5453);
    }
  } else {
    col *= 0.8;
  }
  o = vec4(col * v_shade, u_alpha);
}`;

type M4 = Float32Array<ArrayBuffer>;
const mul = (a: M4, b: M4): M4 => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0;
    for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
    o[c * 4 + r] = s;
  }
  return o;
};
const perspective = (fov: number, aspect: number, near: number, far: number): M4 => {
  const f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
};
/** Model matrix: translate(p) · rotateY(yaw) · rotateX(swing). */
const model = (p: number[], yaw: number, swing: number): M4 => {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(swing), sx = Math.sin(swing);
  return new Float32Array([cy, 0, -sy, 0, sy * sx, cx, cy * sx, 0, sy * cx, -sx, cy * cx, 0, p[0], p[1], p[2], 1]);
};
const apply = (m: M4, v: number[]) => {
  const [x, y, z] = v;
  return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14], m[3] * x + m[7] * y + m[11] * z + m[15]];
};

export type ClothLineOptions = {
  canvas: HTMLCanvasElement;
  overlay: HTMLCanvasElement;
  images: string[];
  /** Colours are read on every frame so a theme switch shows at once. */
  colors: () => { paper: [number, number, number]; wire: string; dark: boolean };
};

export type ClothLine = {
  /** Scroll position along the line, in prints. */
  offset: number;
  /** Extra distance that slides the prints in from the far end; animated to 0 once. */
  intro: number;
  hovered: number;
  /** Index of the print under a point in the canvas (CSS px), or -1. */
  pick: (x: number, y: number) => number;
  start: () => void;
  stop: () => void;
  destroy: () => void;
};

export function createClothLine(opts: ClothLineOptions): ClothLine | null {
  const { canvas, overlay, images } = opts;
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
  const g2 = overlay.getContext('2d');
  if (!gl || !g2) return null;

  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  const U = (n: string) => gl.getUniformLocation(prog, n);
  const u = {
    mvp: U('u_mvp'), w: U('u_w'), h: U('u_h'), t: U('u_t'), ph: U('u_ph'), amp: U('u_amp'), bend: U('u_bend'), hov: U('u_hov'),
    mouse: U('u_mouse'), shadow: U('u_shadow'), tex: U('u_tex'), imgAspect: U('u_imgAspect'), alpha: U('u_alpha'), hasTex: U('u_hasTex'), paper: U('u_paper'),
  };

  // A finely divided plane, so it can bend smoothly.
  const SX = 48, SY = 32;
  const uvs: number[] = [], idx: number[] = [];
  for (let j = 0; j <= SY; j++) for (let i = 0; i <= SX; i++) uvs.push(i / SX, j / SY);
  for (let j = 0; j < SY; j++) for (let i = 0; i < SX; i++) {
    const a = j * (SX + 1) + i, b = a + 1, c = a + SX + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const vb = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(uvs), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'a_uv');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const ib = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);

  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

  // Textures load in the background; a print fades in once its screenshot arrives, so no blank paper ever hangs there.
  const tex = images.map((src) => {
    const t = { tex: gl.createTexture()!, aspect: 1.6, ready: false };
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => {
      if (destroyed) return;
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      t.aspect = im.naturalWidth / im.naturalHeight; t.ready = true;
    };
    im.src = src;
    return t;
  });

  // ----- The scene -----
  const W = 1.6, H = 1.0, YAW = -0.78, FOV = 0.62;
  const ORIGIN = [-0.95, -0.02, -3.7], DIR = [0.62, 0.38, -0.95];
  const n = images.length;
  const prints = images.map((_, i) => ({ swing: 0, sv: 0, bend: 0, bv: 0, hov: 0, mouse: [0.5, 0.5], ph: i * 1.37, alpha: 1, shown: 0, m: new Float32Array(16) as M4, s: 0 }));

  const state: ClothLine = {
    offset: 0, intro: 0, hovered: -1,
    pick, start, stop, destroy,
  };

  // Tall screens (phones): keep the sideways view of a 1.2 : 1 frame so the prints are never cropped, and
  // hang the line lower, under the text. Phones and tablets also draw at a lighter resolution.
  let cw = 1, ch = 1, dpr = 1, fov = FOV, lift = 0, shift = 0, yaw = YAW, dir = DIR.slice(), proj = perspective(FOV, 1, 0.1, 100);
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, matchMedia('(hover: none), (pointer: coarse)').matches ? 1.5 : 2);
    cw = canvas.clientWidth || 1; ch = canvas.clientHeight || 1;
    for (const c of [canvas, overlay]) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
    const a = cw / ch;
    fov = a < 1.2 ? 2 * Math.atan((Math.tan(FOV / 2) * 1.2) / a) : FOV;
    // Portrait: the line recedes up and away behind the text instead of running off to the right, and the prints
    // turn to face you more, so the one in front fills the width of the phone.
    const k = Math.min(1, Math.max(0, (1.2 - a) / 0.6));
    lift = -0.35 * k;
    shift = (-0.12 - ORIGIN[0]) * k;
    yaw = YAW + (-0.38 - YAW) * k;
    const D2 = [0.16, 0.44, -1.0];
    dir = DIR.map((d, j) => d + (D2[j] - d) * k);
    proj = perspective(fov, a, 0.1, 100);
  };
  resize();
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);

  const posAt = (s: number) => [ORIGIN[0] + shift + s * dir[0], ORIGIN[1] + lift + s * dir[1], ORIGIN[2] + s * dir[2]];
  const fade = (s: number) => (s < -1.3 ? Math.max(0, 1 + (s + 1.3) / 0.8) : s > 6.5 ? Math.max(0, 1 - (s - 6.5) / 1.5) : 1);

  let raf = 0, last = 0, t0 = performance.now(), lastOffset = 0, vel = 0, destroyed = false;

  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    const t = (now - t0) / 1000;
    // Scroll speed along the line (prints per second), smoothed.
    const v = dt > 0 ? (state.offset - lastOffset) / dt : 0;
    lastOffset = state.offset;
    vel += (v - vel) * Math.min(1, dt * 8);

    const { paper, wire, dark } = opts.colors();
    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.clearColor(0, 0, 0, 0);
    gl!.clear(gl!.COLOR_BUFFER_BIT | gl!.DEPTH_BUFFER_BIT);
    gl!.uniform1f(u.w, W); gl!.uniform1f(u.h, H); gl!.uniform1f(u.t, t);
    gl!.uniform3fv(u.paper, paper);

    // Physics: each print swings on its pegs like a pendulum on a spring. Prints further along
    // feel the scroll a moment later, so a wave runs down the line.
    prints.forEach((p, i) => {
      p.s = i - state.offset + state.intro;
      const lag = Math.max(0, Math.min(1, 0.9 - p.s * 0.08));
      const target = Math.max(-0.55, Math.min(0.55, vel * 0.22 * lag));
      p.sv += ((target - p.swing) * 38 - p.sv * 4.2) * dt;
      p.swing += p.sv * dt;
      const bt = Math.max(-0.35, Math.min(0.35, vel * 0.09 * lag));
      p.bv += ((bt - p.bend) * 30 - p.bv * 5) * dt;
      p.bend += p.bv * dt;
      p.hov += ((state.hovered === i ? 1 : 0) - p.hov) * Math.min(1, dt * 6);
      if (tex[i].ready) p.shown = Math.min(1, p.shown + dt * 2.5);
      p.alpha = fade(p.s) * p.shown;
      p.m = model(posAt(p.s), yaw + Math.sin(t * 0.7 + p.ph) * 0.02 + p.hov * 0.12, p.swing + Math.sin(t * 1.1 + p.ph) * 0.025 - p.hov * 0.1);
    });

    // Far to near, so the near prints and their shadows sit on top.
    const order = prints.map((_, i) => i).filter((i) => prints[i].alpha > 0.01).sort((a, b) => prints[b].s - prints[a].s);
    for (const i of order) {
      const p = prints[i], tx = tex[i];
      const mvp = mul(proj, p.m);
      gl!.uniformMatrix4fv(u.mvp, false, mvp);
      gl!.uniform1f(u.ph, p.ph);
      gl!.uniform1f(u.amp, 0.05 + Math.min(0.12, Math.abs(vel) * 0.05) + p.hov * 0.05);
      gl!.uniform1f(u.bend, p.bend);
      gl!.uniform1f(u.hov, p.hov);
      gl!.uniform2f(u.mouse, p.mouse[0], p.mouse[1]);
      gl!.uniform1f(u.alpha, p.alpha);
      gl!.uniform1f(u.imgAspect, tx.aspect);
      gl!.uniform1f(u.hasTex, tx.ready ? 1 : 0);
      gl!.activeTexture(gl!.TEXTURE0);
      gl!.bindTexture(gl!.TEXTURE_2D, tx.tex);
      gl!.uniform1i(u.tex, 0);
      // soft shadow first, without writing depth, then the print itself
      gl!.depthMask(false);
      gl!.uniform1f(u.shadow, 1);
      gl!.uniform1f(u.alpha, p.alpha * (dark ? 1.4 : 1));
      gl!.drawElements(gl!.TRIANGLES, idx.length, gl!.UNSIGNED_SHORT, 0);
      gl!.depthMask(true);
      gl!.uniform1f(u.shadow, 0);
      gl!.uniform1f(u.alpha, p.alpha);
      gl!.drawElements(gl!.TRIANGLES, idx.length, gl!.UNSIGNED_SHORT, 0);
    }

    drawWire(order.slice().sort((a, b) => a - b), wire);
  }

  const toScreen = (m: M4, v: number[]) => {
    const c = apply(mul(proj, m), v);
    return [(c[0] / c[3] * 0.5 + 0.5) * cw, (1 - (c[1] / c[3] * 0.5 + 0.5)) * ch, c[3]];
  };

  // Wire through both pegs of every visible print, sagging between prints; pegs on top.
  function drawWire(visible: number[], color: string) {
    g2!.setTransform(dpr, 0, 0, dpr, 0, 0);
    g2!.clearRect(0, 0, cw, ch);
    if (!visible.length) return;
    const pegs: { a: number[]; top: number[]; bot: number[]; alpha: number }[] = [];
    for (const i of visible) {
      const p = prints[i];
      for (const px of [-0.36, 0.36]) {
        pegs.push({ a: toScreen(p.m, [px * W, -0.01, 0.02]), top: toScreen(p.m, [px * W, 0.07, 0.03]), bot: toScreen(p.m, [px * W, -0.14, 0.03]), alpha: p.alpha });
      }
    }
    const pts = pegs.map((g) => g.a);
    const first = pts[0], second = pts[1] ?? first, end = pts[pts.length - 1], prev = pts[pts.length - 2] ?? end;
    const head = [first[0] - (second[0] - first[0]) * 3, first[1] - (second[1] - first[1]) * 3 + 30];
    const tail = [end[0] + (end[0] - prev[0]) * 3, end[1] + (end[1] - prev[1]) * 3];
    const all = [head, ...pts, tail];
    g2!.beginPath();
    g2!.moveTo(all[0][0], all[0][1]);
    for (let k = 1; k < all.length; k++) {
      const a = all[k - 1], b = all[k];
      const sag = Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.07;
      g2!.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag, b[0], b[1]);
    }
    g2!.strokeStyle = color; g2!.lineWidth = 1.1; g2!.stroke();
    for (const g of pegs) {
      const dx = g.bot[0] - g.top[0], dy = g.bot[1] - g.top[1];
      const len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx) - Math.PI / 2;
      const w = Math.max(3, len * 0.2);
      g2!.save();
      g2!.globalAlpha = g.alpha;
      g2!.translate(g.top[0], g.top[1]);
      g2!.rotate(ang);
      g2!.shadowColor = 'rgba(0,0,0,0.35)'; g2!.shadowBlur = 6; g2!.shadowOffsetY = 3;
      for (const [off, shade] of [[-w * 0.55, '#d8caa8'], [w * 0.55, '#c4b48f']] as const) {
        const grd = g2!.createLinearGradient(off - w / 2, 0, off + w / 2, 0);
        grd.addColorStop(0, shade); grd.addColorStop(0.45, '#efe4c8'); grd.addColorStop(1, '#b9a881');
        g2!.fillStyle = grd;
        g2!.beginPath();
        g2!.roundRect(off - w / 2, 0, w, len, w * 0.35);
        g2!.fill();
      }
      g2!.restore();
    }
  }

  // Ray from the camera through the point, into each print's own space, onto its (flat) plane.
  function pick(x: number, y: number): number {
    const tanY = Math.tan(fov / 2), tanX = tanY * (cw / ch);
    const d = [((x / cw) * 2 - 1) * tanX, (1 - (y / ch) * 2) * tanY, -1];
    let best = -1, bestT = Infinity;
    prints.forEach((p, i) => {
      if (p.alpha < 0.3) return;
      const m = p.m;
      // inverse of a rigid transform: transpose the rotation, undo the translation
      const o = [-m[12], -m[13], -m[14]];
      const ol = [m[0] * o[0] + m[1] * o[1] + m[2] * o[2], m[4] * o[0] + m[5] * o[1] + m[6] * o[2], m[8] * o[0] + m[9] * o[1] + m[10] * o[2]];
      const dl = [m[0] * d[0] + m[1] * d[1] + m[2] * d[2], m[4] * d[0] + m[5] * d[1] + m[6] * d[2], m[8] * d[0] + m[9] * d[1] + m[10] * d[2]];
      if (Math.abs(dl[2]) < 1e-6) return;
      const tt = -ol[2] / dl[2];
      if (tt <= 0 || tt >= bestT) return;
      const hx = ol[0] + tt * dl[0], hy = ol[1] + tt * dl[1];
      if (hx < -W / 2 || hx > W / 2 || hy > 0 || hy < -H) return;
      best = i; bestT = tt;
      p.mouse = [hx / W + 0.5, -hy / H];
    });
    return best;
  }

  function start() { if (!raf && !destroyed) { last = 0; raf = requestAnimationFrame(frame); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  function destroy() {
    destroyed = true; stop(); ro.disconnect();
    tex.forEach((t) => gl!.deleteTexture(t.tex));
    gl!.deleteBuffer(vb); gl!.deleteBuffer(ib); gl!.deleteVertexArray(vao); gl!.deleteProgram(prog);
    gl!.getExtension('WEBGL_lose_context')?.loseContext(); // give the context back, so page changes never pile them up
  }
  return state;
}

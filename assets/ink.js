/*
 * Stable fluids on the GPU, trimmed and adapted from
 * WebGL-Fluid-Simulation, MIT License, Copyright (c) 2017 Pavel Dobryakov
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
 * associated documentation files (the "Software"), to deal in the Software without restriction,
 * including without limitation the rights to use, copy, modify, merge, publish, distribute,
 * sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all copies or
 * substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT
 * NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
 * DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 *
 *
 * The ink on the cover and around the map button. The page is complete without it: the painting is a
 * plain <img>, the names and dates are plain text, and everything here is one transparent canvas laid
 * between them. Anything that fails removes the canvas and leaves the finished page.
 *
 * The painting is never drawn by this file, so nothing here can bend it. The only thing taken from it
 * is a 48px wide blur, for the colour that seeps into the paper.
 */

export const DONE = 3.4;     // seconds: the painting is complete and exact from here, whatever the flow did
export const NAMED = 1.1;    // the names turn from ink on paper to white on the painting

// A phone that cannot hold 20 frames a second through the reveal gets the finished painting instead.
const SAMPLE = 20, SLOW_MS = 50;
export const tooSlow = (gaps) => gaps.length === SAMPLE && gaps.reduce((a, b) => a + b, 0) / SAMPLE > SLOW_MS;

// The painting stays hidden until the canvas is surely on screen over it. Safari shows a new canvas a
// few frames late, and the finished painting flashed through the gap.
export const ON_SCREEN = 0.3;

const STEP = 1 / 60;
const PRESSURE_ITERATIONS = 18;
const ULTRA = [0.11, 0.19, 0.62], GOLD = [0.80, 0.58, 0.17], PINK = [0.86, 0.36, 0.55], SKY = [0.25, 0.48, 0.95];

// index.html has already blanked the cover to paper if this phone can run the ink and wants motion.
export function playInk(root, view) {
  const hero = root.querySelector(".hero");
  if (!hero.classList.contains("is-blank")) return;
  const painting = hero.querySelector(".hero__painting");
  const venue = root.querySelector(".venue");
  const button = root.getElementById("map-link");

  const canvas = root.createElement("canvas");
  canvas.className = "ink";
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false });

  let raf = 0, dead = false;
  function fail(why) {
    if (dead) return;
    dead = true;
    console.warn("ink off:", why);
    view.cancelAnimationFrame(raf);
    canvas.remove();
    hero.classList.remove("is-blank", "is-paper");
  }

  if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) {
    return fail("no float render target");
  }

  // ---------- GL helpers ----------

  const VERT = `#version 300 es
  out vec2 vUv;
  void main() {
    vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    vUv = p;
    gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
  }`;

  const HEAD = `#version 300 es
  precision highp float;
  precision highp sampler2D;
  in vec2 vUv;
  out vec4 o;
  `;

  const FRAG = {
    splat: `
      uniform sampler2D uTarget; uniform vec2 point; uniform vec4 value; uniform float radius, aspect;
      void main() {
        vec2 p = vUv - point; p.y *= aspect;
        o = texture(uTarget, vUv) + exp(-dot(p, p) / (radius * radius)) * value;
      }`,
    advect: `
      uniform sampler2D uVelocity, uSource; uniform vec2 texel; uniform float dt, decay, fade;
      void main() {
        vec2 back = vUv - dt * texture(uVelocity, vUv).xy * texel;
        vec4 v = texture(uSource, back) / (1.0 + decay * dt);
        // fade removes a fixed amount of density, so thin ink reaches exactly zero
        if (fade > 0.0) v *= max(v.a - fade * dt, 0.0) / max(v.a, 1e-5);
        o = v;
      }`,
    reveal: `
      uniform sampler2D uVelocity, uSource, uDye; uniform vec2 texel; uniform float dt;
      void main() {
        vec2 back = vUv - dt * texture(uVelocity, vUv).xy * texel;
        float here = texture(uSource, vUv).x;
        float r = max(here, texture(uSource, back).x);
        o = vec4(min(1.0, r + dt * 1.7 * smoothstep(0.2, 1.1, texture(uDye, vUv).a)), 0.0, 0.0, 1.0);
      }`,
    curl: `
      uniform sampler2D uVelocity; uniform vec2 texel;
      void main() {
        float l = texture(uVelocity, vUv - vec2(texel.x, 0)).y, r = texture(uVelocity, vUv + vec2(texel.x, 0)).y;
        float b = texture(uVelocity, vUv - vec2(0, texel.y)).x, t = texture(uVelocity, vUv + vec2(0, texel.y)).x;
        o = vec4(0.5 * (r - l - t + b), 0.0, 0.0, 1.0);
      }`,
    vorticity: `
      uniform sampler2D uVelocity, uCurl; uniform vec2 texel; uniform float dt, strength;
      void main() {
        float l = texture(uCurl, vUv - vec2(texel.x, 0)).x, r = texture(uCurl, vUv + vec2(texel.x, 0)).x;
        float b = texture(uCurl, vUv - vec2(0, texel.y)).x, t = texture(uCurl, vUv + vec2(0, texel.y)).x;
        float c = texture(uCurl, vUv).x;
        vec2 f = 0.5 * vec2(abs(t) - abs(b), abs(r) - abs(l));
        f /= length(f) + 0.0001;
        f *= strength * c; f.y = -f.y;
        o = vec4(clamp(texture(uVelocity, vUv).xy + f * dt, -1000.0, 1000.0), 0.0, 1.0);
      }`,
    divergence: `
      uniform sampler2D uVelocity; uniform vec2 texel;
      void main() {
        vec2 c = texture(uVelocity, vUv).xy;
        vec2 pl = vUv - vec2(texel.x, 0), pr = vUv + vec2(texel.x, 0), pb = vUv - vec2(0, texel.y), pt = vUv + vec2(0, texel.y);
        float l = pl.x < 0.0 ? -c.x : texture(uVelocity, pl).x;
        float r = pr.x > 1.0 ? -c.x : texture(uVelocity, pr).x;
        float b = pb.y < 0.0 ? -c.y : texture(uVelocity, pb).y;
        float t = pt.y > 1.0 ? -c.y : texture(uVelocity, pt).y;
        o = vec4(0.5 * (r - l + t - b), 0.0, 0.0, 1.0);
      }`,
    pressure: `
      uniform sampler2D uPressure, uDivergence; uniform vec2 texel;
      void main() {
        float l = texture(uPressure, vUv - vec2(texel.x, 0)).x, r = texture(uPressure, vUv + vec2(texel.x, 0)).x;
        float b = texture(uPressure, vUv - vec2(0, texel.y)).x, t = texture(uPressure, vUv + vec2(0, texel.y)).x;
        o = vec4((l + r + b + t - texture(uDivergence, vUv).x) * 0.25, 0.0, 0.0, 1.0);
      }`,
    gradient: `
      uniform sampler2D uPressure, uVelocity; uniform vec2 texel;
      void main() {
        float l = texture(uPressure, vUv - vec2(texel.x, 0)).x, r = texture(uPressure, vUv + vec2(texel.x, 0)).x;
        float b = texture(uPressure, vUv - vec2(0, texel.y)).x, t = texture(uPressure, vUv + vec2(0, texel.y)).x;
        o = vec4(texture(uVelocity, vUv).xy - vec2(r - l, t - b), 0.0, 1.0);
      }`,
    scale: `
      uniform sampler2D uSource; uniform float k;
      void main() { o = texture(uSource, vUv) * k; }`,
    // dye holds (colour * density, density), so pigments mix like paint instead of adding to white
    display: `
      uniform sampler2D uDye, uReveal, uMask, uWash;
      uniform vec2 size, dyeTexel; uniform float painted, time;
      float hash(vec2 p) {
        vec3 q = fract(vec3(p.xyx) * 0.1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
      }
      void main() {
        vec2 css = vec2(vUv.x, 1.0 - vUv.y) * size;          // css px from the top left
        vec2 art = vec2(vUv.x, 1.0 - vUv.y);                 // the same point in the painting
        float fibre = noise(css * 0.55) * 0.6 + noise(css * 0.13) * 0.4;
        vec2 wob = (vec2(noise(css * 0.07), noise(css * 0.07 + 31.0)) - 0.5) * 7.0 / size;

        vec4 d = texture(uDye, vUv + wob);
        float dx = texture(uDye, vUv + wob + vec2(dyeTexel.x * 2.0, 0)).a - texture(uDye, vUv + wob - vec2(dyeTexel.x * 2.0, 0)).a;
        float dy = texture(uDye, vUv + wob + vec2(0, dyeTexel.y * 2.0)).a - texture(uDye, vUv + wob - vec2(0, dyeTexel.y * 2.0)).a;
        float edge = clamp(length(vec2(dx, dy)) * 1.3, 0.0, 1.0);
        vec3 ink = d.rgb / max(d.a, 1e-4);
        float gild = smoothstep(0.0, 0.25, ink.r - ink.b) * smoothstep(-0.1, 0.2, ink.g - ink.b);
        float light = clamp((dy - dx) * 0.9, -1.0, 1.0);
        ink *= 1.0 - 0.28 * edge;                            // watercolour rim
        ink += gild * (max(light, 0.0) * vec3(0.55, 0.45, 0.2) + step(0.86, hash(floor(css * 1.4))) * 0.18);
        float a = clamp((1.0 - exp(-d.a * 1.5)) * (0.9 + 0.2 * fibre) + edge * 0.12 * step(0.02, d.a), 0.0, 1.0);

        a *= mix(1.0, smoothstep(0.0, 0.14, vUv.y), painted);   // no hard line where the cover meets the page
        vec4 col = vec4(0.0);
        float deity = painted * smoothstep(0.02, 0.45, texture(uMask, art).x);
        if (time < ${(DONE).toFixed(2)}) {
          float n = noise(css * 0.016) * 0.7 + noise(css * 0.07) * 0.3;
          float g = (time - 1.9) / 1.35;
          float r = max(texture(uReveal, vUv + wob * 2.5).x, smoothstep(n - 0.2, n + 0.2, g * 1.45 - 0.2));
          r = max(r, smoothstep(0.85, 1.0, g));
          // the deities surface whole, on the clock: never half uncovered by a passing swirl
          r = mix(r, smoothstep(0.9, 2.3, time), deity);
          float cover = 1.0 - smoothstep(0.25, 0.8, r + (fibre - 0.5) * 0.3 * (1.0 - deity));
          vec3 paper = vec3(0.953, 0.914, 0.824) + (hash(floor(css * 1.5)) - 0.5) * 0.045 + (fibre - 0.5) * 0.05;
          // the painting's own colours seep into the paper ahead of the picture, as in wet watercolour
          float seep = r;
          vec2 at = art + wob * 3.0 * (1.0 - deity);
          vec3 stain = texture(uWash, at).rgb;
          for (int i = 0; i < 8; i++) {
            float turn = float(i) * 0.7854;
            vec2 ring = vec2(cos(turn), sin(turn) * size.x / size.y) * (i % 2 == 0 ? 0.05 : 0.11);
            seep += texture(uReveal, vUv + wob * 4.0 + ring).x;
            stain += texture(uWash, at + ring * 0.3).rgb;
          }
          seep = smoothstep(0.0, 0.6, max(seep / 9.0, r) + (fibre - 0.5) * 0.16);
          seep = mix(seep, smoothstep(0.7, 1.5, time), deity) * smoothstep(0.0, 0.16, vUv.y);   // on the figures the wash is still and even, never rippled
          paper = mix(paper, paper * mix(vec3(1.0), stain / 9.0 * 1.25, 0.85), seep);
          float rim = cover * (1.0 - cover) * 4.0 * smoothstep(0.0, 0.16, vUv.y);
          vec3 wet = mix(paper, ink, a * 0.95 * (1.0 - deity));
          wet = mix(wet, wet * vec3(0.72, 0.62, 0.55), rim * 0.55);
          float veil = a * 0.55 * (1.0 - deity) * (1.0 - smoothstep(1.8, ${(DONE).toFixed(2)}, time));
          col = vec4(wet * cover + ink * veil * (1.0 - cover), cover + veil * (1.0 - cover));
        } else {
          float k = min(a, 0.78) * (1.0 - deity);
          col = vec4(ink * k, k);
        }
        o = vec4(clamp(col.rgb, 0.0, col.a), col.a);
      }`,
  };

  const programs = {};
  function program(name) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, HEAD + FRAG[name]]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(name + ': ' + gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ': ' + gl.getProgramInfoLog(p));
    const u = {};
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
      const n = gl.getActiveUniform(p, i).name;
      u[n] = gl.getUniformLocation(p, n);
    }
    programs[name] = { p, u };
  }

  // uniforms: numbers, [x, y], [x, y, z, w] or a field object (bound as a texture)
  function run(name, target, uniforms) {
    const { p, u } = programs[name];
    gl.useProgram(p);
    let unit = 0;
    for (const k in uniforms) {
      const v = uniforms[k];
      if (typeof v === 'number') gl.uniform1f(u[k], v);
      else if (v.tex) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, v.tex);
        gl.uniform1i(u[k], unit++);
      } else if (v.length === 2) gl.uniform2f(u[k], v[0], v[1]);
      else gl.uniform4f(u[k], v[0], v[1], v[2], v[3]);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fbo : null);
    gl.viewport(0, 0, target ? target.w : canvas.width, target ? target.h : canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function texture(filter) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return tex;
  }

  function field(w, h, internal, format) {
    const tex = texture(gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, gl.HALF_FLOAT, null);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('no float render target');
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fbo, w, h };
  }

  const pair = (...args) => ({
    read: field(...args), write: field(...args),
    swap() { [this.read, this.write] = [this.write, this.read]; },
  });

  // ---------- simulation ----------

  let velocity, dye, reveal, pressure, divergence, curl, mask, wash;
  let host = hero, W = 0, H = 0, texel;

  function allocate() {
    for (const f of [velocity, dye, reveal, pressure, divergence, curl].filter(Boolean)) {
      for (const t of f.read ? [f.read, f.write] : [f]) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); }
    }
    W = host.clientWidth; H = host.clientHeight;
    const dpr = Math.min(view.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    const tall = (w) => [w, Math.round(w * H / W)];
    const sim = tall(112);
    texel = [1 / sim[0], 1 / sim[1]];
    velocity = pair(...sim, gl.RG16F, gl.RG);
    pressure = pair(...sim, gl.R16F, gl.RED);
    divergence = field(...sim, gl.R16F, gl.RED);
    curl = field(...sim, gl.R16F, gl.RED);
    dye = pair(...tall(384), gl.RGBA16F, gl.RGBA);
    reveal = pair(...tall(192), gl.R16F, gl.RED);
  }

  // One canvas serves both places: it moves to whichever section is being touched.
  function mount(section) {
    if (section === host && canvas.parentNode) return;
    host = section;
    host.append(canvas);
    allocate();
  }

  function clearAll() {
    gl.clearColor(0, 0, 0, 0);
    for (const f of [velocity, dye, reveal, pressure]) {
      for (const t of [f.read, f.write]) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.clear(gl.COLOR_BUFFER_BIT); }
    }
  }

  // x, y in css px of the column; dx, dy in css px per second
  function splat(x, y, dx, dy, colour, density, radius) {
    const point = [x / W, 1 - y / H];
    const common = { point, aspect: H / W, radius: radius * Math.min(W, 420) / W };
    const toSim = 112 / W;
    run('splat', velocity.write, { uTarget: velocity.read, ...common, value: [dx * toSim, -dy * toSim, 0, 0] });
    velocity.swap();
    run('splat', dye.write, { uTarget: dye.read, ...common, value: [colour[0] * density, colour[1] * density, colour[2] * density, density] });
    dye.swap();
  }

  // The opening: brushes dragged over the paper. [colour, from s, to s, path(u) in painting units, radius]
  const arc = (cx, cy, rx, ry, a0, a1) => (u) => {
    const a = a0 + (a1 - a0) * u;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  };
  const BRUSHES = [
    [ULTRA, 0.00, 1.25, arc(0.52, 0.26, 0.42, 0.20, 3.5, 7.6), 0.075],
    [GOLD, 0.10, 1.35, arc(0.48, 0.66, 0.40, 0.22, 0.4, 4.6), 0.065],
    [PINK, 0.15, 1.20, arc(0.20, 0.84, 0.34, 0.22, 2.6, 5.6), 0.052],
    [PINK, 0.30, 1.30, arc(0.55, 0.43, 0.20, 0.12, -1.0, 4.0), 0.050],
    [GOLD, 0.45, 1.50, arc(0.60, 0.64, 0.16, 0.14, 3.0, -2.0), 0.055],
    [ULTRA, 0.55, 1.75, arc(0.62, 0.74, 0.34, 0.26, 1.9, -2.0), 0.075],
    [GOLD, 0.75, 1.80, arc(0.70, 0.22, 0.28, 0.15, -0.6, -4.4), 0.050],
    [ULTRA, 1.05, 2.10, arc(0.34, 0.48, 0.36, 0.30, 1.4, 5.2), 0.065],
    [PINK, 0.90, 1.95, arc(0.72, 0.50, 0.24, 0.18, 0.2, -3.0), 0.048],
  ];

  function choreograph(t, dt) {
    for (const [colour, from, to, path, radius] of BRUSHES) {
      if (t < from || t >= to) continue;
      const u = (t - from) / (to - from), v = Math.min(u + 0.02, 1);
      const [x, y] = path(u), [x2, y2] = path(v);
      const vx = (x2 - x) * W / (0.02 * (to - from)), vy = (y2 - y) * H / (0.02 * (to - from));
      const push = Math.min(1, 520 / Math.hypot(vx, vy));
      splat(x * W, y * H, vx * push * dt * 9, vy * push * dt * 9, colour, dt * (colour === PINK ? 17 : 11) * (1 - 0.5 * u), radius);
    }
  }

  function step(t, dt) {
    const after = t >= DONE;
    run('curl', curl, { uVelocity: velocity.read, texel });
    run('vorticity', velocity.write, { uVelocity: velocity.read, uCurl: curl, texel, dt, strength: after ? 24 : 20 });
    velocity.swap();
    run('divergence', divergence, { uVelocity: velocity.read, texel });
    run('scale', pressure.write, { uSource: pressure.read, k: 0.8 });
    pressure.swap();
    for (let i = 0; i < PRESSURE_ITERATIONS; i++) {
      run('pressure', pressure.write, { uPressure: pressure.read, uDivergence: divergence, texel });
      pressure.swap();
    }
    run('gradient', velocity.write, { uPressure: pressure.read, uVelocity: velocity.read, texel });
    velocity.swap();
    run('advect', velocity.write, { uVelocity: velocity.read, uSource: velocity.read, texel, dt, decay: after ? 1.1 : 0.45, fade: 0 });
    velocity.swap();
    run('advect', dye.write, { uVelocity: velocity.read, uSource: dye.read, texel, dt, decay: after ? 0.6 : 0.12, fade: after ? 0.12 : 0 });
    dye.swap();
    if (!after) {
      run('reveal', reveal.write, { uVelocity: velocity.read, uSource: reveal.read, uDye: dye.read, texel, dt });
      reveal.swap();
    }
  }

  function draw() {
    run('display', null, {
      uDye: dye.read, uReveal: reveal.read, uMask: mask, uWash: wash, size: [W, H], painted: host === hero ? 1 : 0, time,
      dyeTexel: [1 / dye.read.w, 1 / dye.read.h],
    });
  }

  // ---------- timeline and loop ----------

  let time = 0, last = 0, awakeUntil = 0;
  const gaps = [];
  const queue = [];   // splats from fingers and the button, applied on the next frame

  function finish() {
    time = Math.max(time, DONE);
    clearAll();
    hero.classList.remove("is-blank", "is-paper");
  }

  function frame(now) {
    raf = 0;
    if (last && gaps.length < SAMPLE) {
      gaps.push(now - last);
      if (tooSlow(gaps)) return fail("too slow for this phone");
    }
    const dt = last ? Math.min((now - last) / 1000, 0.1) : STEP;
    last = now;
    const revealing = time < DONE;
    time += dt;
    const simDt = Math.min(dt, 1 / 30);
    if (time >= ON_SCREEN) hero.classList.remove("is-blank");
    if (time >= NAMED) hero.classList.remove("is-paper");
    if (revealing && time >= DONE) finish();
    if (time < DONE) choreograph(time, simDt);
    for (const s of queue.splice(0)) splat(...s);
    step(time, simDt);
    const settled = time > Math.max(DONE, awakeUntil);
    if (settled) clearAll();
    draw();
    if (settled) last = 0; else wake();
  }

  function wake() {
    if (!raf && !dead && !root.hidden) raf = view.requestAnimationFrame(frame);
  }
  function sleep() {
    view.cancelAnimationFrame(raf);
    raf = 0; last = 0;
  }

  function push(section, ...s) {
    if (dead || time < DONE) return;
    mount(section);
    queue.push(s);
    awakeUntil = time + 4.5;
    wake();
  }

  // ---------- input (passive: the page keeps scrolling under the finger) ----------

  let prev = null, turn = 0;
  function drag(section, e) {
    const box = section.getBoundingClientRect();
    const p = { x: e.clientX, y: e.clientY };
    if (prev) {
      const dx = p.x - prev.x, dy = p.y - prev.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 2) return;
      const colour = (turn++ % 14) < 9 ? SKY : GOLD;
      const k = Math.min(1, 45 / dist) * 9;
      // ink to both sides of the finger, pushed apart a little, so the stroke curls
      for (const side of [1, -1]) {
        const ox = -dy / dist * 9 * side, oy = dx / dist * 9 * side;
        push(section, p.x - box.left + ox, p.y - box.top + oy, dx * k + ox * 5, dy * k + oy * 5,
          side > 0 ? colour : (colour === SKY ? ULTRA : GOLD), Math.min(1.1, 0.35 + dist / 40), 0.036);
      }
    }
    prev = p;
  }

  function burst() {
    const b = button.getBoundingClientRect(), v = venue.getBoundingClientRect();
    const cx = b.left - v.left + b.width / 2, cy = b.top - v.top + b.height / 2;
    const colours = [GOLD, SKY, PINK];
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2 + 0.3, c = Math.cos(a), s = Math.sin(a);
      // tangential part of the push makes the burst wind into curls
      push(venue, cx + c * b.width * 0.42, cy + s * b.height * 0.55, c * 380 - s * 190, s * 300 + c * 190, colours[i % 3], 1.6, 0.048);
    }
  }

  function listen() {
    for (const section of [hero, venue]) {
      section.addEventListener("touchstart", (e) => { prev = null; drag(section, e.touches[0]); }, { passive: true });
      section.addEventListener("touchmove", (e) => drag(section, e.touches[0]), { passive: true });
      section.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") { prev = null; drag(section, e); } });
      section.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" && e.buttons & 1) drag(section, e); });
    }
    button.addEventListener("pointerdown", burst);
    // The map opens in a new tab and would hide the ink, so it also greets the button once on arrival.
    new view.IntersectionObserver(([entry], observer) => {
      if (entry.isIntersecting && time >= DONE) { observer.disconnect(); burst(); }
    }, { rootMargin: "0px 0px -20% 0px" }).observe(button);
    // A guest who scrolls past the reveal has asked for the page, not the show.
    new view.IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && time < DONE) { sleep(); finish(); draw(); }
    }).observe(hero);
    root.addEventListener("visibilitychange", () => {
      if (root.hidden) sleep(); else if (time < Math.max(DONE, awakeUntil)) wake();
    });
    new view.ResizeObserver(() => {
      if (dead || (host.clientWidth === W && host.clientHeight === H)) return;
      allocate();
      draw();
    }).observe(root.body);
  }

  // ---------- start ----------

  canvas.addEventListener("webglcontextlost", () => fail("context lost"));

  const image = (source) => {
    const t = { tex: texture(gl.LINEAR) };
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    return t;
  };
  const figures = new view.Image();
  figures.src = "images/wedding/figures-mask.png";

  Promise.all([figures.decode(), painting.decode()]).then(() => {
    Object.keys(FRAG).forEach(program);
    mask = image(figures);
    const small = root.createElement("canvas");
    small.width = 48; small.height = 84;
    const pen = small.getContext("2d");
    pen.imageSmoothingQuality = "high";
    pen.drawImage(painting, 0, 0, 48, 84);
    wash = image(small);
    mount(hero);
    draw();
    listen();
    wake();
  }).catch((err) => fail(err.message));
}

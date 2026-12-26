/* ---------- battle: the real map with your own tank, boxes, drop zones, parachute, flags and trees ---------- */
(() => {
  const E = (id) => document.getElementById(id),
    W = studio.world,
    img = W.gameImg,
    cv = E('btGl'),
    TAU = Math.PI * 2,
    wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
    rnd = (a, b) => a + Math.random() * (b - a),
    raw = (s, T) => new T(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer);
  let g = null,
    P,
    U = {},
    on = false,
    loaded = false,
    no = 0,
    map = null,
    S = null,
    T = 0,
    dyn;
  const tex = {},
    mesh = {},
    keys = {},
    cam = { yaw: 0, pitch: 0.3 };
  /* small 3D helpers, game directions: x right, y forward, z up */
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    unit = (a) => {
      const l = Math.hypot(...a) || 1;
      return a.map((v) => v / l);
    },
    sub = (a, b) => a.map((v, i) => v - b[i]),
    dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const flatten = (V, uv, F, at = (v) => v, out = []) => {
    for (let i = 0; i < F.length; i += 3) {
      const p = [0, 1, 2].map((k) => at([V[F[i + k] * 3], V[F[i + k] * 3 + 1], V[F[i + k] * 3 + 2]])),
        n = unit(cross(sub(p[1], p[0]), sub(p[2], p[0])));
      for (let k = 0; k < 3; k++) out.push(...p[k], ...n, uv[F[i + k] * 2], uv[F[i + k] * 2 + 1]);
    }
    return out;
  };
  const buf = (d) => {
    const b = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, b);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array(d), g.STATIC_DRAW);
    return { b, n: d.length / 8 };
  };
  const model = (h) =>
      (mesh[h] ??= (() => {
        const m = GAME.mod[h];
        return buf(
          flatten(
            [...raw(m.v, Int16Array)].map((v) => v / 10),
            [...raw(m.t, Int16Array)].map((v) => v / 8192),
            raw(m.f, Uint16Array),
          ),
        );
      })()),
    prop = (k, m) =>
      (mesh[k] ??= buf(
        flatten(
          [...raw(m.v, Int16Array)].map((v) => v / 10),
          [...raw(m.t, Int16Array)].map((v) => v / 2048),
          raw(m.f, Uint16Array),
        ),
      ));
  const fromEditor = (d) => {
    const o = Array.from(d);
    for (let i = 0; i < o.length; i += 8)
      for (const k of [0, 3]) {
        const [x, y, z] = [o[i + k], o[i + k + 1], o[i + k + 2]],
          s = k ? 1 : 75;
        o[i + k] = -x * s;
        o[i + k + 1] = z * s;
        o[i + k + 2] = y * s;
      }
    return buf(o);
  };
  const card = (w, h, y = 0) =>
      buf(
        [
          [-w, 0],
          [w, 0],
          [w, 1],
          [-w, 0],
          [w, 1],
          [-w, 1],
        ].flatMap(([x, t]) => [x, 0, y + t * h, 0, 0, 1, (x / w + 1) / 2, 1 - t]),
      ),
    ground = (s) =>
      buf(
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, -1],
          [1, 1],
          [-1, 1],
        ].flatMap(([x, y]) => [x * s, y * s, 0, 0, 0, 1, (x + 1) / 2, (1 - y) / 2]),
      );
  function texture(key, src, soft) {
    const pot = (n) => Math.min(1024, 2 ** Math.round(Math.log2(n))),
      w = pot(src.width),
      h = pot(src.height);
    let c = src;
    if (w !== src.width || h !== src.height) {
      c = mk(w, h);
      const x = c.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(src, 0, 0, w, h);
    }
    const t = (tex[key] ??= g.createTexture());
    g.bindTexture(g.TEXTURE_2D, t);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, c);
    if (!soft) g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, soft ? g.LINEAR : g.LINEAR_MIPMAP_LINEAR);
    for (const q of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, q, g.CLAMP_TO_EDGE);
    const e = g.getExtension('EXT_texture_filter_anisotropic');
    if (e && !soft) g.texParameterf(g.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    return t;
  }
  function start() {
    g = cv.getContext('webgl', { antialias: true, alpha: false });
    if (!g) return false;
    P = g.createProgram();
    for (const [t, s] of [
      [
        g.VERTEX_SHADER,
        'attribute vec3 p,n;attribute vec2 t;uniform mat4 c;uniform mat3 r;uniform vec3 o;uniform float s;varying vec2 v;varying vec3 m;varying float d;void main(){vec4 q=c*vec4(r*(p*s)+o,1.);v=t;m=r*n;d=q.w;gl_Position=q;}',
      ],
      [
        g.FRAGMENT_SHADER,
        'precision mediump float;uniform sampler2D x;uniform vec4 k;uniform vec3 l;varying vec2 v;varying vec3 m;varying float d;void main(){vec4 a=texture2D(x,v)*k.a;if(a.a<l.y)discard;float q=mix(1.,.72+.36*max(dot(normalize(m),vec3(-.36,-.48,.8)),0.),l.x);vec3 c=a.rgb*q*k.rgb;gl_FragColor=vec4(mix(c,vec3(.62,.72,.8)*a.a,l.z*clamp((d-5000.)/22000.,0.,.55)),a.a);}',
      ],
    ]) {
      const o = g.createShader(t);
      g.shaderSource(o, s);
      g.compileShader(o);
      g.attachShader(P, o);
    }
    ['p', 'n', 't'].forEach((a, i) => g.bindAttribLocation(P, i, a));
    g.linkProgram(P);
    g.useProgram(P);
    for (const k of ['c', 'r', 'o', 's', 'k', 'l']) U[k] = g.getUniformLocation(P, k);
    [0, 1, 2].forEach((i) => g.enableVertexAttribArray(i));
    g.enable(g.DEPTH_TEST);
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    dyn = g.createBuffer();
    return true;
  }
  const one = [1, 0, 0, 0, 1, 0, 0, 0, 1],
    spin = (a) => [Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 1],
    apply = (r, v) => [0, 1, 2].map((i) => r[i] * v[0] + r[3 + i] * v[1] + r[6 + i] * v[2]),
    mul = (a, b) => [0, 3, 6].flatMap((i) => apply(a, [b[i], b[i + 1], b[i + 2]]));
  function draw(m, t, o = [0, 0, 0], r = one, { s = 1, light = 1, cut = 0.04, fog = 1, col = [1, 1, 1, 1] } = {}) {
    g.bindTexture(g.TEXTURE_2D, t);
    g.bindBuffer(g.ARRAY_BUFFER, m.b);
    g.vertexAttribPointer(0, 3, g.FLOAT, false, 32, 0);
    g.vertexAttribPointer(1, 3, g.FLOAT, false, 32, 12);
    g.vertexAttribPointer(2, 2, g.FLOAT, false, 32, 24);
    g.uniformMatrix3fv(U.r, false, r);
    g.uniform3f(U.o, ...o);
    g.uniform1f(U.s, s);
    g.uniform4f(U.k, ...col);
    g.uniform3f(U.l, light, cut, fog);
    g.drawArrays(g.TRIANGLES, 0, m.n);
  }
  /* the map: what to draw, where the ground is and where the walls are */
  const C = 50,
    X0 = -9800,
    N = 408,
    cell = (x, y) => {
      const i = Math.floor((x - X0) / C),
        j = Math.floor((y - X0) / C);
      return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i;
    };
  function readMap() {
    const G = GAME.map,
      by = {},
      floor = new Array(N * N),
      wall = new Uint32Array(N * N),
      geo = G.g.map(([v, t, f]) => ({ v: raw(v, Int16Array), t: [...raw(t, Int16Array)].map((q) => q / 2048), f: raw(f, Uint16Array) }));
    for (let i = 0; i < G.i.length; i += 6) {
      const [a, x, X, Y, Z, R] = G.i.slice(i, i + 6),
        c = Math.round(Math.cos((R * Math.PI) / 180)),
        s = Math.round(Math.sin((R * Math.PI) / 180)),
        q = geo[a],
        out = (by[x] ??= []),
        from = out.length;
      flatten(q.v, q.t, q.f, ([u, v, w]) => [u * c - v * s + X, u * s + v * c + Y, w + Z], out);
      for (let k = from; k < out.length; k += 24) {
        const A = out.slice(k, k + 3),
          B = out.slice(k + 8, k + 11),
          D = out.slice(k + 16, k + 19),
          nz = Math.abs(out[k + 5]);
        if (nz > 0.55) {
          const lo = [0, 1].map((q) => Math.floor((Math.min(A[q], B[q], D[q]) - X0) / C)),
            hi = [0, 1].map((q) => Math.floor((Math.max(A[q], B[q], D[q]) - X0) / C)),
            den = (B[1] - D[1]) * (A[0] - D[0]) + (D[0] - B[0]) * (A[1] - D[1]);
          if (Math.abs(den) < 1) continue;
          for (let j = Math.max(0, lo[1]); j <= Math.min(N - 1, hi[1]); j++)
            for (let i = Math.max(0, lo[0]); i <= Math.min(N - 1, hi[0]); i++) {
              const px = X0 + (i + 0.5) * C + 0.13,
                py = X0 + (j + 0.5) * C + 0.07,
                u = ((B[1] - D[1]) * (px - D[0]) + (D[0] - B[0]) * (py - D[1])) / den,
                v = ((D[1] - A[1]) * (px - D[0]) + (A[0] - D[0]) * (py - D[1])) / den;
              if (u < -1e-3 || v < -1e-3 || u + v > 1.001) continue;
              (floor[j * N + i] ??= []).push(u * A[2] + v * B[2] + (1 - u - v) * D[2]);
            }
        } else {
          const e1 = sub(B, A),
            e2 = sub(D, A),
            n = Math.min(60, Math.ceil(Math.max(Math.hypot(...e1), Math.hypot(...e2), Math.hypot(...sub(D, B))) / 40));
          for (let a = 0; a <= n; a++)
            for (let b = 0; b <= n - a; b++) {
              const p = A.map((q, i) => q + (e1[i] * a) / n + (e2[i] * b) / n),
                h = cell(p[0], p[1]);
              if (h >= 0 && p[2] >= 0) wall[h] |= 1 << Math.min(31, (p[2] / 50) | 0);
            }
        }
      }
    }
    map = { floor, wall, parts: Object.entries(by).map(([x, d]) => ({ x: +x, m: buf(d) })), sprites: [] };
    for (let i = 0; i < G.s.length; i += 4) map.sprites.push(G.s.slice(i, i + 4));
  }
  const heightAt = (x, y, z, up = 55) => {
    const c = cell(x, y),
      l = c < 0 ? null : map.floor[c];
    let h = null;
    if (l) for (const q of l) if (q <= z + up && (h === null || q > h)) h = q;
    return h;
  };
  const solidAt = (x, y, z0, z1) => {
    const c = cell(x, y);
    if (c < 0) return true;
    const w = map.wall[c];
    for (let b = Math.max(0, (z0 / 50) | 0); b <= Math.min(31, (z1 / 50) | 0); b++) if (w & (1 << b)) return true;
    return false;
  };
  const RING = [
      [0, 0],
      [95, 120],
      [-95, 120],
      [95, -120],
      [-95, -120],
      [0, 140],
      [0, -140],
    ],
    bumps = (x, y, z, a = 0) => {
      const s = Math.sin(a),
        c = Math.cos(a);
      let n = 0;
      for (const [u, v] of RING) {
        const px = x + u * c - v * s,
          py = y + u * s + v * c,
          h = heightAt(px, py, z);
        if (h === null || (h < z - 400 && !u && !v) || solidAt(px, py, Math.max(h, z) + 70, Math.max(h, z) + 190)) n += u || v ? 1 : 99;
      }
      return n;
    },
    fits = (x, y, z, a) => !bumps(x, y, z, a);
  const clear = (a, b) => {
    const n = Math.ceil(Math.hypot(...sub(b, a)) / 45);
    for (let i = 1; i < n; i++) {
      const p = a.map((q, k) => q + ((b[k] - q) * i) / n);
      if (solidAt(p[0], p[1], p[2], p[2])) return false;
    }
    return true;
  };
  function places() {
    // every place a tank can reach, on flat open ground
    const step = 250,
      seen = new Map();
    let best = [];
    for (let x = -8600; x < 9600; x += step)
      for (let y = -8600; y < 9600; y += step) {
        const k0 = x + ',' + y;
        if (seen.has(k0)) continue;
        const h0 = heightAt(x, y, 0, 1);
        if (h0 === null || !fits(x, y, h0)) continue;
        const area = [],
          q = [[x, y, h0]];
        seen.set(k0, 1);
        while (q.length) {
          const [a, b, h] = q.pop();
          area.push([a, b, h]);
          for (const [dx, dy] of [
            [step, 0],
            [-step, 0],
            [0, step],
            [0, -step],
          ]) {
            const k = a + dx + ',' + (b + dy);
            if (seen.has(k)) continue;
            let z = h,
              ok = true;
            for (let i = 1; i <= 5 && ok; i++) {
              const px = a + (dx * i) / 5,
                py = b + (dy * i) / 5,
                n = heightAt(px, py, z);
              if (n === null || z - n > 60 || !fits(px, py, n)) ok = false;
              else z = n;
            }
            if (ok) {
              seen.set(k, 1);
              q.push([a + dx, b + dy, z]);
            }
          }
        }
        if (area.length > best.length) best = area;
      }
    map.net = new Map(
      best.map(([x, y, z]) => {
        const i = Math.round((x + 8600) / 250),
          j = Math.round((y + 8600) / 250);
        return [i * 100 + j, { i, j, x, y, z }];
      }),
    );
    return best.filter(([x, y, z]) =>
      [
        [230, 0],
        [-230, 0],
        [0, 230],
        [0, -230],
        [170, 170],
        [-170, 170],
        [170, -170],
        [-170, -170],
      ].every(([a, b]) => {
        const h = heightAt(x + a, y + b, z);
        return h !== null && Math.abs(h - z) < 4 && !solidAt(x + a, y + b, z + 60, z + 250);
      }),
    );
  }
  /* sounds */
  let sound = true,
    engine = null;
  const waves = {};
  const play = (n, v = 0.6) => {
    if (!sound || !on) return;
    const l = (waves[n] ??= [new Audio(assetUrl(GAMEFILES[GAME.snd[n]]))]);
    let a = l.find((q) => q.paused || q.ended);
    if (!a) {
      if (l.length > 3) return;
      l.push((a = l[0].cloneNode()));
    }
    a.currentTime = 0;
    a.volume = v;
    a.play().catch(() => {});
    return a;
  };
  const hum = () => {
    if (engine) {
      engine.pause();
      engine = null;
    }
    if (sound && on && !shut) {
      engine = new Audio(assetUrl(GAMEFILES[GAME.snd.engine]));
      engine.loop = true;
      engine.volume = 0.12;
      engine.play().catch(() => {});
    }
  };
  /* what every turret does */
  const GUN = {
    Smoky: ['ray', 'boom', 'shell', 1.5, 24, 90],
    Thunder: ['ray', 'boom', 'thunder', 2.4, 38, 170],
    Railgun: ['beam', 'plasma', 'rail', 3.2, 55, 80],
    Shaft: ['beam', 'gold', 'shaft', 3.2, 60, 80],
    Firebird: ['cone', 'fire', 'fire', 0.07, 2.4, 1100],
    Freeze: ['cone', 'ice', 'ice', 0.07, 2.2, 1100],
    Isida: ['cone', 'heal', 'heal', 0.07, 2.4, 900],
    Twins: ['ball', 'plasma', 'plasma', 0.32, 9, 2600],
    Ricochet: ['ball', 'gold', 'ball', 0.45, 12, 2600],
    Snowman: ['ball', 'ice', 'ice', 0.5, 13, 2200],
    Hammer: ['ray', 'smoke', 'shot', 1.5, 28, 60],
    Vulcan: ['ray', 'flash', 'gun', 0.11, 4, 30],
    Striker: ['ball', 'boom', 'thunder', 2, 34, 2600],
    Magnum: ['ray', 'boom', 'thunder', 3, 50, 220],
    Gauss: ['beam', 'plasma', 'rail', 2.6, 48, 90],
    Tesla: ['beam', 'plasma', 'plasma', 1.1, 20, 90],
    Terminator: ['beam', 'gold', 'rail', 1.6, 34, 90],
    Pumpkin: ['ball', 'fire', 'ball', 0.7, 17, 2200],
  };
  const SHEET = {
    boom: [6, 6, 36],
    fire: [8, 8, 51],
    ice: [4, 4, 13],
    flash: [1, 1, 1],
    smoke: [4, 4, 16],
    heal: [8, 4, 32],
    gold: [4, 4, 10],
    plasma: [4, 4, 10],
  };
  const SUPPLY = { repair: 'Repaired', damage: 'Double damage', nitro: 'Nitro', armor: 'Double armor', crystals: '+100 crystals' };
  /* how a hull drives: top speed, turning, how much it can take */
  const HULL = {
    Wasp: [1.2, 1.25, 0.75],
    Hornet: [1.22, 1.15, 0.85],
    Hunter: [1.06, 1, 1],
    Viking: [1.03, 1, 1.05],
    Dictator: [0.98, 0.92, 1.15],
    Titan: [0.86, 0.82, 1.35],
    Mammoth: [0.8, 0.78, 1.5],
    Juggernaut: [0.76, 0.72, 1.9],
  };
  const FOES = [
      ['Smoky', 'Wasp', 1],
      ['Twins', 'Hunter', 2],
      ['Railgun', 'Mammoth', 2],
      ['Thunder', 'Titan', 2],
      ['Ricochet', 'Viking', 2],
      ['Firebird', 'Hornet', 2],
    ],
    NAMES = ['Falcon', 'Bison', 'Viper', 'Comet', 'Rhino', 'Cobra'];
  const MODES = {
    gold: ['Gold hunt', 'Catch more Gold Boxes than the others before the time runs out.'],
    tanks: ['Tank battle', 'Destroy more tanks than the others before the time runs out.'],
    flags: ['Flag run', 'Bring the blue flag to the red flag three times.'],
    free: ['Free drive', 'No enemies and no clock. Look at your designs in peace.'],
  };
  const LEVELS = {
    easy: { name: 'Easy', dmg: 0.3, miss: 0.6, react: 1.6, speed: 0.78, wait: 1.7 },
    normal: { name: 'Normal', dmg: 0.45, miss: 0.35, react: 0.9, speed: 0.9, wait: 1.3 },
    hard: { name: 'Hard', dmg: 0.75, miss: 0.14, react: 0.4, speed: 1, wait: 1 },
  };
  const opt = { mode: 'gold', level: 'normal', foes: 3, mins: 5, aim: 'mouse', sound: true, best: {} };
  try {
    const o = JSON.parse(localStorage.getItem('event-box-battle') || '{}');
    if (MODES[o.mode]) opt.mode = o.mode;
    if (LEVELS[o.level]) opt.level = o.level;
    if ([1, 2, 3, 4, 5, 6].includes(o.foes)) opt.foes = o.foes;
    if ([3, 5, 10].includes(o.mins)) opt.mins = o.mins;
    if (['mouse', 'keys'].includes(o.aim)) opt.aim = o.aim;
    opt.sound = o.sound !== false;
    for (const k in MODES) if (Number.isFinite(o.best?.[k])) opt.best[k] = o.best[k];
  } catch {}
  sound = opt.sound;
  const keepOpt = () => {
    try {
      localStorage.setItem('event-box-battle', JSON.stringify(opt));
    } catch {}
  };
  const puff = (k, p, size, life = 0.6, v = [0, 0, 0], grow = 0, al = 1) => {
    if (S.fx.length < 520) S.fx.push({ k, p: [...p], size, life, t: 0, v, grow, al, a: Math.random() * TAU });
  };
  const say2 = (t, s = 4) => {
    E('btMsg').textContent = t;
    E('btMsg').classList.remove('in');
    void E('btMsg').offsetWidth;
    E('btMsg').classList.add('in');
    S.msg = T + s;
  };
  const newTank = (at, yaw, body) => ({
    x: at[0],
    y: at[1],
    z: at[2],
    a: yaw,
    tu: 0,
    v: 0,
    w: 0,
    r: one,
    hp: 100,
    next: 0,
    shown: 0,
    lean: 0,
    kick: 0,
    heat: 0,
    golds: 0,
    kills: 0,
    deaths: 0,
    dead: 0,
    safe: 0,
    ...body,
  });
  const tanks = () => [S.me, ...S.enemy],
    alive = (t) => !(t.dead > T),
    others = (t) => tanks().filter((q) => q !== t && alive(q)),
    stat = (t) => HULL[t.hull] ?? HULL.Hunter,
    shake = (n) => {
      S.shake = Math.min(1, (S.shake || 0) + n);
    };
  const zoneOf = (k) =>
    W.zoneOf('z/' + k) ?? { size: 100, move: 'still', speed: 40, beam: 'never', bc: '#ffcf3f', wait: k === 'gold' ? 45 : 20 };
  function begin(o = {}) {
    const mode = o.mode ?? opt.mode,
      L = map.places,
      base = L.reduce((b, p) => (Math.hypot(p[0], p[1]) < Math.hypot(b[0], b[1]) ? p : b)),
      used = [base],
      pick = (lo, hi) => {
        const far = (p) => Math.min(...used.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))),
          l = L.filter((p) => {
            const d = Math.hypot(p[0] - base[0], p[1] - base[1]);
            return d >= lo && d <= hi && far(p) > 650;
          }),
          all = l.length ? l : L.filter((p) => far(p) > 650),
          p = (all.length ? all : L)[(Math.random() * (all.length || L.length)) | 0];
        used.push(p);
        return p;
      };
    S = {
      fx: [],
      balls: [],
      beams: [],
      marks: [],
      pops: [],
      feed: [],
      base,
      mode,
      level: o.level ?? opt.level,
      left: mode === 'free' ? Infinity : opt.mins * 60,
      money: 0,
      flags: 0,
      golds: 0,
      streak: 0,
      buff: {},
      drops: [],
      enemy: [],
      msg: 0,
      gold: T + (mode === 'gold' ? 4 : 8),
      goldState: 'wait',
      kills: 0,
      shake: 0,
    };
    const g0 = pick(900, 2300);
    let yaw = Math.atan2(-(g0[0] - base[0]), g0[1] - base[1]);
    S.me = newTank(base, yaw, W.mine);
    S.me.safe = T + 2;
    cam.yaw = 0;
    cam.pitch = 0.3;
    cam.look = yaw;
    cam.free = document.pointerLockElement === cv;
    S.drops.push({ k: 'gold', at: g0, s: 'none', z: 0 });
    for (const k of Object.keys(SUPPLY)) S.drops.push({ k, at: pick(700, 4200), s: 'fall', z: rnd(900, 2600) });
    S.red = { at: pick(600, 1500) };
    S.blue = { at: pick(3000, 7000), held: false };
    const n = o.foes ?? (mode === 'free' ? 0 : opt.foes);
    map.foes
      .slice(0, n)
      .forEach((b, i) => S.enemy.push({ ...newTank(pick(2400, 6500), rnd(0, TAU), b), name: NAMES[i], plan: T + rnd(0, 1) }));
    E('btFeed').replaceChildren();
    E('btFx').k = null;
    hud();
    say2(
      mode === 'gold'
        ? 'Be the first at the golden zone. The box comes soon.'
        : mode === 'free'
          ? 'Drive around and look at your designs.'
          : MODES[mode][1],
      5,
    );
  }
  const goldSoon = () => {
    const d = S.drops[0];
    if (S.goldState !== 'wait' || d.s !== 'none') return false;
    if (S.golds + S.enemy.reduce((n, e) => n + e.golds, 0) && !S.sameZone) {
      const L = map.places.filter(
        (p) =>
          Math.hypot(p[0] - d.at[0], p[1] - d.at[1]) > 1500 &&
          Math.hypot(p[0] - S.me.x, p[1] - S.me.y) < 5200 &&
          S.drops.every((q) => q === d || Math.hypot(p[0] - q.at[0], p[1] - q.at[1]) > 650),
      );
      if (L.length) d.at = L[(Math.random() * L.length) | 0];
    }
    S.goldState = 'soon';
    S.gold = T + 5;
    play('siren', 0.55);
    say2('A Gold Box will be dropped soon!', 5);
    return true;
  };
  const ends = {},
    endOf = (h) =>
      (ends[h] ??= (() => {
        const v = raw(GAME.mod[h].v, Int16Array),
          l = [];
        for (let i = 0; i < v.length; i += 3) l.push([v[i] / 10, v[i + 1] / 10, v[i + 2] / 10]);
        const far = Math.max(...l.map((q) => q[1])),
          tip = l.filter((q) => q[1] > far - 12);
        return [0, 1, 2].map((k) => tip.reduce((a, q) => a + q[k], 0) / tip.length);
      })()); // turrets without a marked muzzle shoot from the front of the barrel
  const muzzle = (t, i = 0) => {
    const own = Object.values(GAME.mod[t.th].pts),
      pts = own.length ? own : [endOf(t.th)],
      m = pts[i % pts.length],
      r = mul(t.r, spin(t.tu)),
      at = apply(t.r, t.mount),
      q = apply(r, m),
      d = apply(r, [0, 1, 0]);
    return { p: [t.x + at[0] + q[0], t.y + at[1] + q[1], t.z + at[2] + q[2]], d, side: apply(r, [1, 0, 0]) };
  };
  /* the list of who did what, at the right */
  const nameEl = (t) => {
    const b = document.createElement('b');
    if (t === S.me) {
      b.textContent = 'You';
      b.className = 'you';
    } else {
      b.textContent = t.name ?? '?';
      b.translate = false;
    }
    return b;
  };
  const feed = (...l) => {
      const p = document.createElement('p');
      p.append(...l);
      const f = E('btFeed');
      f.prepend(p);
      while (f.children.length > 5) f.lastChild.remove();
      setTimeout(() => p.remove(), 6500);
    },
    sign = (t, c) => {
      const s = document.createElement('span');
      s.textContent = t;
      s.className = c;
      return s;
    };
  const pop = (p, n, col) => {
    const l = S.pops.at(-1);
    if (l && typeof n === 'number' && l.n !== undefined && l.col === col && l.t < 0.3 && Math.hypot(l.p[0] - p[0], l.p[1] - p[1]) < 260) {
      l.n += n;
      l.t = Math.min(l.t, 0.12);
      return;
    }
    S.pops.push({ p: [...p], ...(typeof n === 'number' ? { n } : { s: n }), col, t: 0 });
  };
  const place = (t, near) => {
    const foes = others(t),
      L = map.places,
      far = (p) => (foes.length ? Math.min(...foes.map((q) => Math.hypot(p[0] - q.x, p[1] - q.y))) : 1e4);
    let best = L[0],
      bv = -1;
    for (let i = 0; i < 30; i++) {
      const p = L[(Math.random() * L.length) | 0],
        d = Math.hypot(p[0] - near[0], p[1] - near[1]),
        v = Math.min(far(p), 2500) - Math.max(0, d - 4500) * 0.5;
      if (v > bv) {
        bv = v;
        best = p;
      }
    }
    return best;
  };
  function hurt(t, n, by) {
    if (!alive(t) || t.safe > T || S.over) return;
    if (t === S.me && S.buff.armor > T) n /= 2;
    n /= stat(t)[2];
    t.hp -= n;
    t.shown = T + 4;
    t.foe = by;
    if (by === S.me) {
      S.hitAt = T;
      pop([t.x, t.y, t.z + 330], n, '#fff');
    }
    if (t === S.me) {
      shake(Math.min(0.5, n / 40));
      S.hurtAt = T;
      S.hurtBy = by;
    }
    if (t.hp > 0) return;
    t.hp = 0;
    t.deaths++;
    for (let i = 0; i < 4; i++) puff('boom', [t.x + rnd(-90, 90), t.y + rnd(-90, 90), t.z + 90 + i * 55], 560, 0.75 + i * 0.12);
    for (let i = 0; i < 7; i++)
      puff(
        'smoke',
        [t.x + rnd(-120, 120), t.y + rnd(-120, 120), t.z + 80],
        260,
        rnd(1.2, 2.4),
        [rnd(-60, 60), rnd(-60, 60), rnd(90, 200)],
        320,
        0.8,
      );
    S.marks.push({ p: [t.x, t.y, t.z], t: 0, a: rnd(0, TAU) });
    if (S.marks.length > 14) S.marks.shift();
    const l = Math.hypot(t.x - S.me.x, t.y - S.me.y);
    play('boom', clamp(0.7 - l / 7000, 0.12, 0.7));
    shake(clamp(0.7 - l / 2500, 0, 0.7));
    if (by) feed(nameEl(by), sign('✕', 'x'), nameEl(t));
    if (t === S.me) {
      t.dead = T + 3;
      t.v = 0;
      S.streak = 0;
      if (by) by.kills++;
      if (S.blue.held) {
        S.blue.held = false;
      }
      say2('Your tank was destroyed. You are back in a moment.', 3);
    } else {
      t.dead = T + 4;
      t.path = null;
      if (by === S.me) {
        S.kills++;
        S.me.kills++;
        S.streak++;
        const win = 50 + 25 * Math.min(4, S.streak - 1);
        S.money += win;
        pop([t.x, t.y, t.z + 420], '+' + win, '#ffd84a');
        say2(S.streak > 1 ? `${S.streak} in a row! +${win} crystals` : `Tank destroyed! +${win} crystals`, 2.5);
      } else if (by) by.kills++;
    }
    hud();
  }
  const back2 = (t) => {
    const p = t === S.me ? place(t, S.base) : place(t, [S.me.x, S.me.y]);
    Object.assign(t, {
      x: p[0],
      y: p[1],
      z: p[2],
      a: Math.atan2(p[0] - S.drops[0].at[0], S.drops[0].at[1] - p[1]),
      tu: 0,
      hp: 100,
      v: 0,
      w: 0,
      dead: 0,
      shown: 0,
      safe: T + 2.5,
      next: T + 1,
      heat: 0,
      set: false,
      path: null,
      plan: 0,
    });
    if (t === S.me) {
      cam.look = t.a;
      S.camA = t.a;
      S.eye = null;
      S.far = 0;
    }
  };
  /* where a shot would go: the nearest tank close to the line, or the first wall */
  function sight(t, i = t.shots || 0) {
    const [kind, , , , , size] = GUN[t.gun] ?? GUN.Smoky,
      m = muzzle(t, i),
      reach = kind === 'cone' ? size : kind === 'ball' ? 2900 : 7000;
    let aim = null,
      bd = reach;
    for (const f of others(t)) {
      const v = [f.x - m.p[0], f.y - m.p[1], f.z + 90 - m.p[2]],
        l = Math.hypot(...v),
        c = Math.abs(v[2]) > l * 0.8 ? -1 : dot(unit([v[0], v[1], 0]), unit([m.d[0], m.d[1], 0]));
      if (l < bd && c > (kind === 'cone' ? 0.9 : l < 500 ? 0.94 : l < 1500 ? 0.985 : 0.993) && clear(m.p, [f.x, f.y, f.z + 130])) {
        aim = f;
        bd = l;
      }
    }
    return { m, aim, reach, dir: aim ? unit([aim.x - m.p[0], aim.y - m.p[1], aim.z + 90 - m.p[2]]) : m.d };
  }
  const wallAt = (m, dir, reach) => {
    let end = [...m.p];
    for (let d = 0; d < reach; d += 45) {
      const p = m.p.map((q, i) => q + dir[i] * d),
        h = heightAt(p[0], p[1], p[2], 0);
      end = p;
      if (solidAt(p[0], p[1], p[2], p[2]) || h === null || p[2] < h + 5) return [end, true];
    }
    return [end, false];
  };
  const quickGun = (t) => GUN[t.gun][3] < 0.2;
  const splash = (at, r, n, by, not) => {
    for (const f of others(by))
      if (f !== not) {
        const d = Math.hypot(f.x - at[0], f.y - at[1], f.z + 90 - at[2]);
        if (d < r) hurt(f, n * (1 - d / r), by);
      }
  };
  function fire(t) {
    const [kind, fx, snd, wait, dmg, size] = GUN[t.gun],
      me = t === S.me,
      lv = LEVELS[S.level];
    if (T < t.next || t.hot) return;
    let power = dmg * (me ? (S.buff.damage > T ? 2 : 1) : lv.dmg);
    t.next = T + wait * (me ? 1 : quickGun(t) ? 1 : Math.max(1.1, 2 / wait) * lv.wait);
    t.wait = t.next - T;
    t.shots = (t.shots || 0) + 1;
    if (quickGun(t)) {
      t.heat += wait / 5;
      if (t.heat >= 1) {
        t.heat = 1;
        t.hot = true;
      }
    }
    const { m, aim: a0, reach, dir: d0 } = sight(t);
    let aim = a0,
      dir = d0;
    if (!me && Math.random() < lv.miss) {
      aim = null;
      dir = unit([dir[0] + rnd(-0.09, 0.09), dir[1] + rnd(-0.09, 0.09), dir[2] + rnd(-0.01, 0.05)]);
    }
    const far = Math.hypot(t.x - S.me.x, t.y - S.me.y);
    if (!t.loud || T > t.loud) {
      play(snd, me ? 0.5 : clamp(0.3 - far / 16000, 0.03, 0.3));
      t.loud = T + (wait < 0.2 ? 0.6 : 0);
    }
    if (kind === 'cone') {
      for (let i = 0; i < 2; i++) {
        const s = [rnd(-0.08, 0.08), rnd(-0.08, 0.08), rnd(-0.05, 0.05)];
        puff(
          fx,
          m.p,
          60,
          reach / 1700,
          dir.map((q, k) => (q + s[k]) * 1700),
          260,
        );
      }
      if (aim) hurt(aim, power, t);
      return;
    }
    t.kick = Math.min(1, wait / 1.4 + 0.12);
    if (me) shake(Math.min(0.22, wait * 0.09));
    puff('flash', m.p, 170, 0.1);
    if (wait > 1)
      for (let i = 0; i < 3; i++)
        puff(
          'smoke',
          m.p,
          70,
          rnd(0.5, 0.9),
          m.d.map((q) => q * rnd(120, 380)),
          150,
          0.5,
        );
    if (kind === 'ball') {
      S.balls.push({ p: m.p, v: dir.map((q) => q * 2900), fx, power, by: t, life: reach / 2900, t: 0, size });
      return;
    }
    let end,
      hit = !!aim;
    if (aim) end = [aim.x, aim.y, aim.z + 90];
    else [end, hit] = wallAt(m, dir, reach);
    S.beams.push({ a: m.p, b: end, t: 0, fx, thin: kind !== 'beam' });
    if (hit) {
      puff(
        fx === 'plasma' || fx === 'gold' ? fx : fx === 'boom' ? 'boom' : 'smoke',
        end,
        size * (fx === 'boom' ? 2.6 : 2.2),
        fx === 'boom' ? 0.7 : 0.35,
      );
      if (fx === 'boom') play('boom', me ? 0.25 : 0.08);
    }
    if (aim) hurt(aim, power, t);
    if (hit && fx === 'boom' && size > 150) splash(end, 420, power * 0.6, t, aim);
  }
  function move(t, dt, go, turn) {
    const [sp, tn] = stat(t),
      top = (S.buff.nitro > T && t === S.me ? 1.5 : 1) * 1000 * sp * (t === S.me ? 1 : LEVELS[S.level].speed),
      was = t.v;
    t.v += (go * top - t.v) * (1 - Math.exp(-dt * (go ? (go * t.v < 0 ? 5 : 2.6) : 4.5)));
    t.w += (turn * 1.95 * tn - t.w) * (1 - Math.exp(-dt * 11));
    const a = t.a + t.w * dt;
    if (bumps(t.x, t.y, t.z, a) <= bumps(t.x, t.y, t.z, t.a)) t.a = a;
    else t.w *= 0.3;
    const now = bumps(t.x, t.y, t.z, t.a),
      d = t.v * dt,
      s = -Math.sin(t.a),
      c = Math.cos(t.a),
      near = others(t).filter((e) => Math.hypot(e.x - t.x, e.y - t.y) < 420),
      x0 = t.x,
      y0 = t.y;
    let done = false;
    for (const [x, y] of [
      [t.x + s * d, t.y + c * d],
      [t.x + s * d, t.y],
      [t.x, t.y + c * d],
    ]) {
      const h = heightAt(x, y, t.z);
      if (
        h === null ||
        ((q) => q && q > now - (now > 1 ? 0 : 1))(bumps(x, y, Math.max(h, t.z - 60), t.a)) ||
        near.some((e) => Math.hypot(e.x - x, e.y - y) < 260 && Math.hypot(e.x - x, e.y - y) < Math.hypot(e.x - t.x, e.y - t.y))
      )
        continue;
      t.x = x;
      t.y = y;
      done = true;
      break;
    }
    if (!done || Math.hypot(t.x - x0, t.y - y0) < Math.abs(d) * 0.3) t.v *= Math.exp(-dt * 12); // against a wall
    t.lean += (clamp((t.v - was) / Math.max(dt, 0.004) / 26000, -0.07, 0.07) - t.lean) * (1 - Math.exp(-dt * 9));
    t.dust = (t.dust || 0) + Math.abs(t.v) * dt;
    if (t.dust > 190) {
      t.dust = 0;
      if (Math.hypot(t.x - S.me.x, t.y - S.me.y) < 5000)
        for (const u of [-85, 85])
          puff(
            'smoke',
            [t.x + c * u - s * 125 * Math.sign(t.v), t.y - s * u - c * 125 * Math.sign(t.v), t.z + 25],
            60,
            0.8,
            [0, 0, 50],
            150,
            0.28,
          );
    }
    settle(t, dt);
  }
  function settle(t, dt) {
    const s = -Math.sin(t.a),
      c = Math.cos(t.a),
      h = heightAt(t.x, t.y, t.z) ?? t.z;
    t.z = h >= t.z ? Math.min(h, t.z + 900 * dt) : Math.max(h, t.z - 1100 * dt);
    const at = (u, v) => {
        const q = heightAt(t.x + c * u + s * v, t.y - s * u + c * v, t.z, 90);
        return q === null || Math.abs(q - t.z) > 110 ? t.z : q;
      },
      f = unit([s, c, (at(0, 120) - at(0, -120)) / 240]),
      r0 = unit([c, -s, (at(90, 0) - at(-90, 0)) / 180]),
      u = unit(cross(r0, f)),
      r = cross(f, u),
      k = Math.min(1, dt * 9),
      w = [...r, ...f, ...u].map((q, i) => t.r[i] + (q - t.r[i]) * (t.set ? k : 1));
    t.set = true;
    const F = unit(w.slice(3, 6)),
      Z = unit(cross(unit(w.slice(0, 3)), F));
    t.r = [...cross(F, Z), ...F, ...Z];
  }
  /* the way to a place, over the open ground a tank can reach */
  const G0 = -8600,
    GS = 250,
    nodeAt = (x, y) => {
      const i = Math.round((x - G0) / GS),
        j = Math.round((y - G0) / GS);
      for (let r = 0; r < 5; r++)
        for (let a = -r; a <= r; a++)
          for (let b = -r; b <= r; b++)
            if (Math.max(Math.abs(a), Math.abs(b)) === r) {
              const n = map.net.get((i + a) * 100 + j + b);
              if (n) return n;
            }
      return null;
    };
  const links = (n) =>
    (n.l ??= [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]
      .map(([a, b]) => {
        const m = map.net.get((n.i + a) * 100 + n.j + b);
        if (!m) return null;
        let z = n.z;
        for (let q = 1; q <= 5; q++) {
          const x = n.x + (a * GS * q) / 5,
            y = n.y + (b * GS * q) / 5,
            h = heightAt(x, y, z);
          if (h === null || Math.abs(z - h) > 60 || !fits(x, y, h)) return null;
          z = h;
        }
        return m;
      })
      .filter(Boolean));
  function route(x, y, to) {
    const A = nodeAt(x, y),
      B = nodeAt(to[0], to[1]);
    if (!A || !B) return [];
    const cost = new Map([[A, 0]]),
      from = new Map(),
      far = (n) => Math.abs(n.i - B.i) + Math.abs(n.j - B.j),
      Q = [];
    const add = (n, f) => {
      (Q[f] ??= []).push(n);
    };
    add(A, far(A));
    let f = 0;
    while (f < Q.length) {
      const n = Q[f]?.pop();
      if (!n) {
        f++;
        continue;
      }
      if (n === B) break;
      const c = cost.get(n) + 1;
      for (const m of links(n))
        if (!(cost.get(m) <= c)) {
          cost.set(m, c);
          from.set(m, n);
          const k = c + far(m);
          add(m, k);
          if (k < f) f = k;
        }
    }
    if (!cost.has(B)) return [];
    const out = [];
    for (let n = B; n && n !== A; n = from.get(n)) out.unshift([n.x, n.y]);
    return out.filter((p, i) => {
      const a = out[i - 1],
        b = out[i + 1];
      return !a || !b || a[0] + b[0] !== 2 * p[0] || a[1] + b[1] !== 2 * p[1];
    }); // only the corners of the way
  }
  /* what the other tanks do: drive, hunt, look for boxes, repair and shoot */
  function think(e, dt) {
    const lv = LEVELS[S.level],
      all = others(e),
      eye = [e.x, e.y, e.z + 200],
      sees = (q) => clear(eye, [q.x, q.y, q.z + 200]),
      dist = (q) => Math.hypot(q.x - e.x, q.y - e.y);
    if (T > (e.plan || 0)) {
      e.plan = T + rnd(0.45, 0.8);
      let best = null,
        bv = 1e9;
      for (const q of all) {
        const l = dist(q),
          see = l < 3600 && sees(q),
          v = l + (see ? 0 : 3000) - (q === e.foe ? 900 : 0) - (q === e.aim ? 500 : 0) + (q.safe > T ? 2500 : 0);
        if (v < bv) {
          bv = v;
          best = q;
          e.seen = see;
        }
      }
      if (best !== e.aim || !e.seen) e.since = T;
      e.aim = best;
      const gold = S.drops[0],
        run = S.goldState === 'soon' || S.goldState === 'down',
        fix = e.hp < 40 && S.drops.find((d) => d.k === 'repair' && d.s !== 'gone'),
        l = best ? dist(best) : 1e9,
        cone = GUN[e.gun][0] === 'cone',
        keep = cone ? 700 : 1500;
      let goal;
      if (fix) goal = fix.at;
      else if (run && (S.mode === 'gold' || Math.hypot(gold.at[0] - e.x, gold.at[1] - e.y) < 3500)) goal = gold.at;
      else if (S.blue.held && best === S.me) goal = [S.me.x, S.me.y];
      else if (best && (l > keep || !e.seen)) goal = [best.x, best.y];
      else if (!e.goal || Math.hypot(e.goal[0] - e.x, e.goal[1] - e.y) < 350) {
        const p = nodeAt(e.x + rnd(-1300, 1300), e.y + rnd(-1300, 1300));
        goal = p ? [p.x, p.y] : e.goal;
      } else goal = e.goal;
      if (goal && (!e.path || !e.goal || Math.hypot(goal[0] - e.goal[0], goal[1] - e.goal[1]) > 380)) {
        e.path = route(e.x, e.y, goal);
        e.goal = goal;
      }
    }
    let go = 0,
      turn = 0;
    const w = e.path?.[0];
    if (e.rev > T) {
      go = e.way;
      turn = e.side;
    } else if (w) {
      const dx = w[0] - e.x,
        dy = w[1] - e.y,
        l = Math.hypot(dx, dy);
      if (l < (e.path.length > 1 ? 190 : 90)) {
        e.path.shift();
        if (!e.path.length) e.path = null;
      }
      const d = wrap(Math.atan2(-dx, dy) - e.a);
      turn = clamp(d * 2.6, -1, 1);
      go = Math.abs(d) < 0.45 ? 1 : Math.abs(d) < 1.1 ? 0.4 : 0;
      if (e.path?.length === 1 && l < 420) go *= 0.6;
    }
    if (!(T < e.look)) {
      const far = e.was ? Math.hypot(e.x - e.was[0], e.y - e.was[1]) + Math.abs(wrap(e.a - e.was[2])) * 160 : 1e3;
      e.was = [e.x, e.y, e.a];
      e.look = T + 0.8;
      if (far > 110) e.stuck = Math.max(0, (e.stuck || 0) - 1);
      else if (e.path || e.rev > T - 1) {
        e.stuck = (e.stuck || 0) + 1;
        e.way = e.stuck % 2 ? -0.8 : 0.8;
        e.side = rnd(-1, 1);
        e.rev = T + rnd(0.6, 1.1);
        e.path = null;
        e.goal = null;
        if (e.stuck > 5) {
          const n = nodeAt(e.x, e.y);
          if (n && others(e).every((q) => Math.hypot(q.x - n.x, q.y - n.y) > 280)) {
            e.x = n.x;
            e.y = n.y;
            e.z = n.z;
          }
          e.stuck = 0;
        }
      }
    } // caught on something: back off, turn, try another way
    move(e, dt, go, turn);
    const t = e.aim,
      l = t && alive(t) ? dist(t) : 1e9,
      want = t && l < 3800 && e.seen ? wrap(Math.atan2(-(t.x - e.x), t.y - e.y) - e.a - e.tu) : wrap(-e.tu);
    e.tu = wrap(e.tu + clamp(want, -1.7 * dt, 1.7 * dt));
    const near = GUN[e.gun][0] === 'cone' ? 1050 : 3400;
    if (t && e.seen && l < near && Math.abs(want) < 0.09 && T - (e.since || 0) > lv.react && T > e.next && !(t.safe > T)) fire(e);
  }
  function step(dt) {
    if (!S.over) S.left -= dt;
    const m = S.me,
      k = keys,
      q = pad,
      lock = cam.free;
    for (const t of tanks()) {
      if (t.dead && T > t.dead) back2(t);
      t.kick *= Math.exp(-dt * 7);
      t.heat = Math.max(0, t.heat - (dt / (t.hot ? 3 : 4)) * (T > t.next + 0.1 || t.hot ? 1 : 0));
      if (t.hot && t.heat <= 0.02) t.hot = false;
    }
    if (alive(m) && !S.over) {
      move(
        m,
        dt,
        clamp((k.f ? 1 : 0) - (k.b ? 0.8 : 0) + q.y, -0.8, 1),
        clamp((k.l ? 1 : 0) - (k.r ? 1 : 0) - q.x, -1, 1) * (k.b || q.y < -0.3 ? -1 : 1),
      );
      const z = (k.tl ? 1 : 0) - (k.tr ? 1 : 0);
      if (lock) {
        cam.look += z * 1.9 * dt;
        m.tu = wrap(m.tu + clamp(wrap(cam.look - m.a - m.tu), -2.9 * dt, 2.9 * dt));
      } else m.tu = wrap(m.tu + z * 1.8 * dt);
      if (k.fire) fire(m);
    }
    if (engine) {
      engine.playbackRate = 1 + Math.min(0.7, Math.abs(m.v) / 1500);
      engine.volume = 0.1 + Math.min(0.1, Math.abs(m.v) / 9000);
    }
    if (!S.over) for (const e of S.enemy) if (alive(e)) think(e, dt);
    if (S.goldState === 'wait' && T > S.gold && !S.over) goldSoon();
    if (S.goldState === 'soon' && T > S.gold) {
      S.goldState = 'down';
      Object.assign(S.drops[0], { s: 'fall', z: 2300 });
    }
    for (const d of S.drops) {
      if (d.s === 'fall') {
        d.z -= 330 * dt;
        if (d.z <= 0) {
          d.z = 0;
          d.s = 'down';
          d.landed = T;
          for (let i = 0; i < 6; i++)
            puff(
              'smoke',
              [d.at[0] + Math.cos(i) * 70, d.at[1] + Math.sin(i) * 70, d.at[2] + 20],
              70,
              0.7,
              [Math.cos(i) * 200, Math.sin(i) * 200, 20],
              120,
              0.4,
            );
        }
      } else if (d.s === 'gone' && T > d.back) Object.assign(d, { s: 'fall', z: 2300 });
      if (S.over || !(d.s === 'down' || (d.s === 'fall' && d.z < 160))) continue;
      const r = 215 * Math.max(1, zoneOf(d.k).size / 100);
      for (const t of tanks())
        if (alive(t) && Math.hypot(t.x - d.at[0], t.y - d.at[1]) < r && Math.abs(t.z - d.at[2]) < 200) {
          take(d, t);
          break;
        }
    }
    const near = (p) => alive(m) && Math.hypot(m.x - p[0], m.y - p[1]) < 230;
    if (!S.blue.held && near(S.blue.at)) {
      S.blue.held = true;
      say2('You have the blue flag. Bring it to the red flag.', 5);
      play('horn', 0.4);
    }
    if (S.blue.held && near(S.red.at)) {
      S.blue.held = false;
      S.flags++;
      S.money += 200;
      pop([m.x, m.y, m.z + 380], '+200', '#ffd84a');
      say2('Flag delivered! +200 crystals', 4);
      play('horn', 0.5);
      hud();
      if (S.mode === 'flags' && S.flags >= 3) finish();
    }
    for (const b of S.balls) {
      b.t += dt;
      const n = b.p.map((q, i) => q + b.v[i] * dt),
        f = others(b.by).find((t) => Math.hypot(t.x - n[0], t.y - n[1]) < 190 && Math.abs(t.z + 90 - n[2]) < 170),
        wall = solidAt(n[0], n[1], n[2], n[2]);
      if (f) hurt(f, b.power, b.by);
      if (f || wall || b.t > b.life) {
        b.dead = true;
        puff(b.fx, n, 260, 0.35);
        if (b.fx === 'boom') splash(n, 420, b.power * 0.6, b.by, f);
      }
      b.p = n;
    }
    S.balls = S.balls.filter((b) => !b.dead);
    for (const f of S.fx) {
      f.t += dt;
      f.p = f.p.map((q, i) => q + f.v[i] * dt);
    }
    S.fx = S.fx.filter((f) => f.t < f.life);
    for (const b of S.beams) b.t += dt;
    S.beams = S.beams.filter((b) => b.t < (b.thin ? 0.12 : 0.5));
    for (const p of S.pops) p.t += dt;
    S.pops = S.pops.filter((p) => p.t < 1.1);
    for (const p of S.marks) p.t += dt;
    S.marks = S.marks.filter((p) => p.t < 25);
    S.shake *= Math.exp(-dt * 4.5);
    if (S.msg && T > S.msg) {
      E('btMsg').textContent = '';
      S.msg = 0;
    }
    if (T > (S.hudAt || 0)) hud();
    if (S.left <= 0 && !S.over) finish();
  }
  function take(d, t = S.me) {
    const me = t === S.me,
      z = zoneOf(d.k);
    d.s = 'gone';
    if (me || Math.hypot(t.x - S.me.x, t.y - S.me.y) < 2500) play('pick', me ? 0.7 : 0.2);
    if (d.k === 'gold') {
      d.s = 'none';
      S.goldState = 'wait';
      S.gold = T + z.wait;
      const prize = +(lookOf('gold')?.money || 1000);
      t.golds++;
      if (me) {
        S.money += prize;
        S.golds++;
        pop([t.x, t.y, t.z + 400], '+' + prize, '#ffd84a');
        say2(`You took the Gold Box! +${prize} crystals`, 5);
      } else say2('Another tank took the Gold Box.', 4);
      feed(nameEl(t), sign('◆', 'g'), sign('Gold Box', 'g'));
      for (let i = 0; i < 18; i++)
        puff('gold', [d.at[0] + rnd(-90, 90), d.at[1] + rnd(-90, 90), d.at[2] + rnd(60, 260)], 130, rnd(0.5, 1.1), [
          rnd(-120, 120),
          rnd(-120, 120),
          rnd(120, 320),
        ]);
    } else {
      d.back = T + z.wait;
      if (d.k === 'repair') t.hp = 100;
      else if (!me) t.hp = Math.min(100, t.hp + 15);
      else if (d.k === 'crystals') S.money += 100;
      else S.buff[d.k] = T + 30;
      if (d.k === 'repair')
        for (let i = 0; i < 8; i++) puff('heal', [t.x + rnd(-90, 90), t.y + rnd(-90, 90), t.z + rnd(60, 200)], 120, 0.7, [0, 0, 120]);
      if (me) {
        pop([t.x, t.y, t.z + 380], tr(SUPPLY[d.k]), '#bff28a');
        if (d.k !== 'repair') say2(SUPPLY[d.k], 2);
      }
    }
    hud();
  }
  const scoreOf = (t) => (S.mode === 'gold' ? t.golds : S.mode === 'flags' ? (t === S.me ? S.flags : 0) : t.kills),
    ranks = () => tanks().sort((a, b) => scoreOf(b) - scoreOf(a) || b.kills - a.kills || a.deaths - b.deaths);
  function finish() {
    S.over = true;
    S.streak = 0;
    for (const k in keys) delete keys[k];
    const me = ranks().indexOf(S.me),
      won = S.mode === 'flags' ? S.flags >= 3 : me === 0 && scoreOf(S.me) > 0;
    play(won ? 'horn' : 'siren', 0.4);
    opt.best[S.mode] = Math.max(opt.best[S.mode] ?? 0, S.money);
    keepOpt();
    S.won = won;
    S.place = me + 1;
    if (on) setTimeout(() => S?.over && on && menu('over'), 900);
    hud();
  }
  const clock = (s) => `${(Math.max(0, s) / 60) | 0}:${String(Math.max(0, Math.ceil(s) % 60)).padStart(2, '0')}`;
  function hud() {
    S.hudAt = T + 0.1;
    const hp = Math.max(0, Math.round(S.me.hp)),
      i = E('btLife').firstElementChild;
    i.style.width = hp + '%';
    i.style.background = hp > 50 ? '#6fd23c' : hp > 25 ? '#ffb400' : '#e5342b';
    E('btLife').setAttribute('aria-valuenow', hp);
    E('btHp').textContent = hp;
    E('btMoney').textContent = '◆ ' + S.money;
    E('btGolds').textContent = S.golds;
    E('btKills').textContent = S.kills;
    E('btFlags').textContent = S.flags;
    const rival = Math.max(0, ...S.enemy.map(scoreOf));
    E('btTime').textContent = S.left === Infinity ? '' : clock(Math.ceil(S.left));
    E('btTime').classList.toggle('low', S.left < 31);
    E('btGoal').textContent = S.mode === 'flags' ? `${S.flags} / 3` : S.mode === 'free' ? '' : `${scoreOf(S.me)} : ${rival}`;
    E('btClock').hidden = S.mode === 'free';
    E('btWhat').textContent =
      S.mode === 'gold'
        ? 'Gold Boxes: you and the best rival'
        : S.mode === 'tanks'
          ? 'Tanks destroyed: you and the best rival'
          : 'Flags brought';
    const l = ['damage', 'nitro', 'armor'].filter((k) => S.buff[k] > T),
      key = l.join();
    if (E('btFx').k !== key) {
      E('btFx').k = key;
      E('btFx').replaceChildren(
        ...l.map((k) => {
          const s = document.createElement('span'),
            b = document.createElement('b'),
            t = document.createElement('i');
          b.textContent = SUPPLY[k];
          s.className = k;
          s.append(b, t);
          return s;
        }),
      );
    }
    l.forEach((k, n) => {
      E('btFx').children[n].lastChild.style.width = (S.buff[k] - T) / 0.3 + '%';
    });
    const c = E('btMap').getContext('2d'),
      [bx, by, bs] = map.view,
      k = 190 / bs,
      at = (x, y) => [(x - bx) * k, 190 - (y - by) * k],
      dotAt = (p, col, r) => {
        const [x, y] = at(p[0], p[1]);
        c.fillStyle = col;
        c.strokeStyle = '#000a';
        c.lineWidth = 1;
        c.beginPath();
        c.arc(x, y, r, 0, 7);
        c.fill();
        c.stroke();
      };
    c.clearRect(0, 0, 190, 190);
    c.drawImage(map.pic, (bx - X0) / C, N - (by + bs - X0) / C, bs / C, bs / C, 0, 0, 190, 190);
    for (const d of S.drops)
      if (d.k !== 'gold' && d.s !== 'gone')
        dotAt(d.at, { repair: '#a3c51c', damage: '#e2582c', nitro: '#ffe52b', armor: '#e0a46a', crystals: '#35b9ea' }[d.k], 3);
    dotAt(S.drops[0].at, '#ffc400', S.goldState === 'wait' ? 4 : 5 + Math.sin(T * 8) * 1.5);
    if (S.goldState !== 'wait') {
      const [x, y] = at(...S.drops[0].at);
      c.strokeStyle = '#ffc400';
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(x, y, 6 + ((T * 14) % 14), 0, 7);
      c.stroke();
    }
    dotAt(S.red.at, '#f33', 3);
    if (!S.blue.held) dotAt(S.blue.at, '#36f', 3);
    for (const e of S.enemy) if (alive(e)) dotAt([e.x, e.y], '#ff5a3c', 3.5);
    const [x, y] = at(S.me.x, S.me.y);
    c.save();
    c.translate(x, y);
    c.rotate(-(S.camA ?? 0));
    c.fillStyle = '#ffffff2e';
    c.beginPath();
    c.moveTo(0, 0);
    c.arc(0, 0, 34, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
    c.fill();
    c.restore();
    c.save();
    c.translate(x, y);
    c.rotate(-S.me.a);
    c.fillStyle = '#fff';
    c.strokeStyle = '#000';
    c.beginPath();
    c.moveTo(0, -8);
    c.lineTo(5, 6);
    c.lineTo(-5, 6);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();
  }
  /* picture */
  function render(dt = 0.016) {
    const d = Math.min(1.5, devicePixelRatio || 1),
      w = Math.max(1, (cv.clientWidth * d) | 0),
      h = Math.max(1, (cv.clientHeight * d) | 0);
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    g.viewport(0, 0, w, h);
    g.clearColor(0.1, 0.2, 0.4, 1);
    g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    const calm = (n) => 1 - Math.exp(-dt * n);
    const m = S.me,
      a = cam.free ? cam.look : m.a + m.tu + cam.yaw;
    if (!cam.free) cam.look = m.a + m.tu;
    S.camA = S.camA === undefined ? a : S.camA + wrap(a - S.camA) * calm(cam.free ? 26 : 8);
    const back = [Math.sin(S.camA) * Math.cos(cam.pitch), -Math.cos(S.camA) * Math.cos(cam.pitch), Math.sin(cam.pitch)];
    S.eye ??= [m.x, m.y, m.z];
    if (Math.hypot(S.eye[0] - m.x, S.eye[1] - m.y) > 900) S.eye = [m.x, m.y, m.z];
    S.eye = S.eye.map((v, i) => v + ([m.x, m.y, m.z][i] - v) * calm(i < 2 ? 16 : 7));
    const look = [S.eye[0], S.eye[1], S.eye[2] + 260];
    let far = 1000;
    for (let q = 150; q <= 1000; q += 40) {
      const p = look.map((v, i) => v + back[i] * q),
        gr = heightAt(p[0], p[1], p[2], 0);
      if ((cell(p[0], p[1]) >= 0 && solidAt(p[0], p[1], p[2], p[2])) || (gr !== null && p[2] < gr + 25)) {
        far = Math.max(230, q - 90);
        break;
      }
    }
    S.far = S.far ? S.far + (far - S.far) * calm(far < S.far ? 28 : 3.5) : far;
    const eye = look.map((v, i) => v + back[i] * S.far);
    eye[2] += 60;
    const sk = (S.shake || 0) ** 2 * 60;
    if (sk > 0.3 && !still) {
      const n = T * 38;
      eye[0] += Math.sin(n * 1.1) * sk;
      eye[1] += Math.sin(n * 1.7 + 2) * sk;
      eye[2] += Math.sin(n * 1.4 + 4) * sk;
    }
    S.wide = (S.wide || 0) + ((S.buff.nitro > T && m.v > 600 ? 1 : 0) - (S.wide || 0)) * calm(4);
    const F = unit(sub([look[0] - back[0] * 500, look[1] - back[1] * 500, look[2] - back[2] * 300], eye)),
      R = unit(cross(F, [0, 0, 1])),
      Up = cross(R, F),
      f = 1 / Math.tan(0.5 + S.wide * 0.07),
      near = 20,
      end = 60000,
      as = w / h,
      fx = as > 1 ? f / as : (f * 0.75) / as,
      fy = as > 1 ? f : f * 0.75,
      A = (end + near) / (near - end),
      B = (2 * end * near) / (near - end),
      cols = (i) => [fx * R[i], fy * Up[i], -A * F[i], F[i]],
      mat = (e) => [...cols(0), ...cols(1), ...cols(2), -fx * dot(R, e), -fy * dot(Up, e), A * dot(F, e) + B, -dot(F, e)];
    const face = [R[0], R[1], 0, 0, 0, 0, 0, 0, 1],
      VP = mat(eye); // cards that look at you
    g.disable(g.CULL_FACE);
    g.depthMask(false);
    g.uniformMatrix4fv(U.c, false, mat([0, 0, 0]));
    map.sky.forEach((q, i) => draw(q, tex['sky' + i], [0, 0, 0], one, { light: 0, cut: 0, fog: 0 }));
    g.depthMask(true);
    g.uniformMatrix4fv(U.c, false, VP);
    g.disable(g.BLEND);
    for (const p of map.parts) draw(p.m, tex['m' + p.x], [0, 0, 0], one, { cut: 0.4 });
    g.enable(g.BLEND);
    g.enable(g.POLYGON_OFFSET_FILL);
    g.polygonOffset(-2, -4);
    g.depthMask(false);
    for (const q of S.marks)
      draw(mesh.zone, tex.scorch, [q.p[0], q.p[1], q.p[2] + 2], spin(q.a), {
        s: 1.2,
        light: 0,
        cut: 0.01,
        fog: 0,
        col: [1, 1, 1, Math.min(0.85, (25 - q.t) / 8)],
      });
    for (const q of S.drops) {
      const z = zoneOf(q.k),
        sp = z.speed / 40,
        soon = q.k === 'gold' ? S.goldState !== 'wait' : q.s === 'fall',
        al = z.move === 'blink' && soon ? 0.55 + 0.45 * Math.sin(T * 7 * sp) : 1;
      draw(mesh.zone, tex['z/' + q.k], [q.at[0], q.at[1], q.at[2] + 3], z.move === 'turn' ? spin(T * 0.5 * sp) : one, {
        s: (z.size / 100) * (z.move === 'pulse' ? 1 + 0.08 * Math.sin(T * 3.2 * sp) : 1),
        light: 0,
        cut: 0.005,
        fog: 0,
        col: [1, 1, 1, al],
      });
    }
    const shade = (x, y, z, r, s, k) =>
      draw(mesh.zone, tex.shade, [x, y, z + 4], r, { s, light: 0, cut: 0.005, fog: 0, col: [1, 1, 1, k] });
    for (const t of tanks()) if (alive(t)) shade(t.x, t.y, t.z, t.r, 0.78, 0.62);
    for (const q of S.drops)
      if (q.s === 'fall' || q.s === 'down') shade(q.at[0], q.at[1], q.at[2], one, 0.42 + q.z / 4200, 0.55 * Math.max(0.12, 1 - q.z / 2000));
    g.depthMask(true);
    g.disable(g.POLYGON_OFFSET_FILL);
    for (const t of tanks()) {
      if (!alive(t)) continue;
      const see = { col: [1, 1, 1, t.safe > T ? 0.55 + 0.35 * Math.sin(T * 12) : 1] },
        p = t.lean - t.kick * 0.035,
        cs = Math.cos(p),
        sn = Math.sin(p),
        r = mul(t.r, [1, 0, 0, 0, cs, sn, 0, -sn, cs]);
      draw(model(t.hh), tex[t.ht], [t.x, t.y, t.z], r, see);
      const at = apply(r, t.mount),
        rt = mul(r, spin(t.tu)),
        bk = apply(rt, [0, -t.kick * 22, 0]);
      draw(model(t.th), tex[t.tt], [t.x + at[0] + bk[0], t.y + at[1] + bk[1], t.z + at[2] + bk[2]], rt, see);
    }
    for (const q of S.drops)
      if (q.s === 'fall' || q.s === 'down') {
        const sway = q.s === 'fall' ? Math.sin(T * 1.7 + q.at[0]) * 0.13 : 0,
          r = mul(spin(T * (q.s === 'fall' ? 0.5 : 0)), [Math.cos(sway), 0, -Math.sin(sway), 0, 1, 0, Math.sin(sway), 0, Math.cos(sway)]),
          z = q.at[2] + q.z + 78;
        draw(mesh['b' + q.k], tex['b' + q.k], [q.at[0], q.at[1], z], r);
        const old = T - (q.landed ?? -9);
        if (q.s === 'fall' || old < 1.2) {
          const s = q.s === 'fall' ? 1 : 1 - old / 1.2,
            o = apply(r, [0, 0, 330 * Math.max(0.15, s)]),
            rr = q.s === 'fall' ? r : mul(r, [1, 0, 0, 0, 1, 0, 0, 0, Math.max(0.05, s)]),
            at = [q.at[0] + o[0], q.at[1] + o[1], z + o[2]];
          g.enable(g.CULL_FACE);
          g.cullFace(g.BACK);
          draw(mesh.para0, tex['x/para'], at, rr);
          draw(mesh.para1, tex['x/para_in'], at, rr);
          g.disable(g.CULL_FACE);
          cords(at, [q.at[0], q.at[1], z + 60], rr, s);
        }
      }
    for (const [q, k] of [
      [S.red, 'red'],
      [S.blue, 'blue'],
    ]) {
      draw(mesh['st' + k], tex['st' + k], q.at);
      const held = q.held,
        p = held ? [m.x, m.y, m.z + 190] : [q.at[0], q.at[1], q.at[2] + 40];
      draw(mesh.flag, tex['x/' + k], p, face, { light: 0, cut: 0.3 });
    }
    for (const [i, X, Y, Z] of map.sprites) {
      const l = Math.hypot(X - eye[0], Y - eye[1]),
        ax = m.x - eye[0],
        ay = m.y - eye[1],
        n = Math.hypot(ax, ay) || 1,
        along = ((X - eye[0]) * ax + (Y - eye[1]) * ay) / n,
        off = Math.abs((X - eye[0]) * ay - (Y - eye[1]) * ax) / n,
        near = l < 520 || (along > 0 && along < n && off < 330);
      draw(
        mesh['sp' + i],
        tex[i === map.tree ? 'x/tree' : 'm' + i],
        [X, Y, Z],
        face,
        near ? { light: 0, cut: 0.05, col: [1, 1, 1, 0.22] } : { light: 0, cut: 0.35 },
      );
    } // plants in front of the tank turn clear
    g.depthMask(false);
    for (const q of S.drops) {
      const z = zoneOf(q.k),
        soon = q.k === 'gold' ? (S.goldState !== 'wait' && q.s !== 'none') || S.goldState === 'soon' : q.s === 'fall';
      if (z.beam === 'always' || (z.beam === 'drop' && soon)) {
        const c = [1, 3, 5].map((i) => parseInt(z.bc.slice(i, i + 2), 16) / 255),
          k = 0.55 + 0.12 * Math.sin(T * 3),
          W2 = (150 * z.size) / 100;
        quick(
          [
            [-1, 0],
            [1, 0],
            [1, 1],
            [-1, 0],
            [1, 1],
            [-1, 1],
          ].flatMap(([a, b]) => [q.at[0] + R[0] * a * W2, q.at[1] + R[1] * a * W2, q.at[2] + b * 2700, 0, 0, 1, (a + 1) / 2, 1 - b]),
          tex.ray,
          [...c, k],
          true,
        );
      }
    }
    for (const k of Object.keys(SHEET)) {
      const l = [
        ...S.fx.filter((f) => f.k === k),
        ...S.balls.filter((b) => b.fx === k).map((b) => ({ p: b.p, size: 130, t: b.t % 0.5, life: 0.5, grow: 0, a: 0 })),
      ];
      if (!l.length) continue;
      const [cx, cy, n] = SHEET[k];
      for (const al of [1, 0.8, 0.5, 0.4, 0.28]) {
        const o = [];
        for (const q of l) {
          if ((q.al ?? 1) !== al) continue;
          const i = Math.min(n - 1, ((q.t / q.life) * n) | 0),
            u = (i % cx) / cx,
            v = ((i / cx) | 0) / cy,
            s = (q.size + (q.grow * q.t) / q.life) / 2,
            ca = Math.cos(q.a) * s,
            sa = Math.sin(q.a) * s;
          for (const [a, b] of [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, -1],
            [1, 1],
            [-1, 1],
          ]) {
            const X = a * ca - b * sa,
              Y = a * sa + b * ca;
            o.push(...q.p.map((c, j) => c + R[j] * X + Up[j] * Y), 0, 0, 1, u + (a + 1) / 2 / cx, v + (1 - b) / 2 / cy);
          }
        }
        if (o.length) quick(o, tex['f' + k], k === 'smoke' ? [1, 1, 1, al] : [1.1, 1.1, 1.1, 1], k !== 'smoke');
      }
    }
    for (const b of S.beams) {
      const life = b.thin ? 1 - b.t / 0.12 : 1 - b.t * 2,
        s = unit(cross(sub(b.b, b.a), sub(eye, b.a))).map((q) => q * (b.thin ? 9 : 26 * (1 - b.t))),
        P4 = [
          [b.a, 1, 0.5, 0],
          [b.b, 1, 0.5, 0],
          [b.b, -1, 0.5, 1],
          [b.a, 1, 0.5, 0],
          [b.b, -1, 0.5, 1],
          [b.a, -1, 0.5, 1],
        ];
      quick(
        P4.flatMap(([p, q, u, v]) => [...p.map((c, i) => c + s[i] * q), 0, 0, 1, u, v]),
        tex.beam,
        b.fx === 'gold' || b.thin ? [1, 0.8, 0.4, life] : [0.4, 0.85, 1, life],
        true,
      );
    }
    g.depthMask(true);
    over(VP, dt);
  }
  /* everything drawn flat on top: names, damage, the sight and the way to the Gold Box */
  const top2 = E('btHud'),
    still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  function over(V, dt) {
    const d = Math.min(2, devicePixelRatio || 1),
      w = cv.clientWidth,
      h = cv.clientHeight;
    if (top2.width !== ((w * d) | 0) || top2.height !== ((h * d) | 0)) {
      top2.width = (w * d) | 0;
      top2.height = (h * d) | 0;
    }
    const x = top2.getContext('2d'),
      F2 = 'Barlow Condensed,Bahnschrift,"Arial Narrow",sans-serif';
    x.setTransform(d, 0, 0, d, 0, 0);
    x.clearRect(0, 0, w, h);
    x.textAlign = 'center';
    x.lineJoin = 'round';
    const at = (p) => {
        const q = [0, 1, 3].map((i) => V[i] * p[0] + V[4 + i] * p[1] + V[8 + i] * p[2] + V[12 + i]);
        return [((q[0] / q[2] + 1) / 2) * w, ((1 - q[1] / q[2]) / 2) * h, q[2]];
      },
      ink = (t, X, Y, col, size, k = 1) => {
        x.globalAlpha = k;
        x.font = `700 ${size}px ${F2}`;
        x.lineWidth = size / 6;
        x.strokeStyle = '#000b';
        x.strokeText(t, X, Y);
        x.fillStyle = col;
        x.fillText(t, X, Y);
        x.globalAlpha = 1;
      },
      m = S.me;
    if (shut) return;
    for (const e of S.enemy) {
      if (!alive(e)) continue;
      const l = Math.hypot(e.x - m.x, e.y - m.y);
      if (l > 5200) continue;
      const [X, Y, z] = at([e.x, e.y, e.z + 330]);
      if (z < 50 || X < -80 || X > w + 80 || (!(e.shown > T) && !clear([m.x, m.y, m.z + 260], [e.x, e.y, e.z + 260]))) continue;
      const k = clamp(1.4 - l / 5200, 0.35, 1),
        bw = 64;
      ink(e.name, X, Y - 8, '#fff', 15, k);
      x.globalAlpha = k;
      x.fillStyle = '#000a';
      x.fillRect(X - bw / 2 - 1, Y - 3, bw + 2, 7);
      x.fillStyle = '#ff5a3c';
      x.fillRect(X - bw / 2, Y - 2, (bw * e.hp) / 100, 5);
      x.globalAlpha = 1;
    }
    const mark = (p, col, name, big) => {
      let [X, Y, z] = at([p[0], p[1], p[2] + 330]);
      const out = z < 20 || X < 40 || X > w - 40 || Y < 90 || Y > h - 90;
      if (out) {
        const a = wrap(Math.atan2(-(p[0] - m.x), p[1] - m.y) - S.camA),
          r = Math.min(w, h) * 0.36;
        X = w / 2 - Math.sin(a) * r * 1.2;
        Y = h / 2 - Math.cos(a) * r * 0.9;
        x.save();
        x.translate(X, Y);
        x.rotate(-a);
        x.fillStyle = col;
        x.beginPath();
        x.moveTo(0, -26);
        x.lineTo(9, -14);
        x.lineTo(-9, -14);
        x.fill();
        x.restore();
      }
      const s = big ? 10 + Math.sin(T * 6) * 1.5 : 7;
      x.save();
      x.translate(X, Y);
      x.fillStyle = col;
      x.strokeStyle = '#000b';
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(0, -s);
      x.lineTo(s, 0);
      x.lineTo(0, s);
      x.lineTo(-s, 0);
      x.closePath();
      x.fill();
      x.stroke();
      x.restore();
      ink(Math.round(Math.hypot(p[0] - m.x, p[1] - m.y) / 100) + ' m', X, Y + 27, '#fff', 15);
    };
    if (S.goldState !== 'wait') mark(S.drops[0].at, '#ffc400', '', true);
    if (S.blue.held) mark(S.red.at, '#ff4b40');
    else if (S.mode === 'flags') mark(S.blue.at, '#4f8dff');
    for (const p of S.pops) {
      const [X, Y, z] = at(p.p);
      if (z > 20)
        ink(
          p.s ?? String(Math.max(1, Math.round(p.n))),
          X,
          Y - p.t * 46,
          p.col,
          p.s ? 26 : 22 + Math.min(10, (p.n || 0) / 6),
          Math.min(1, (1.1 - p.t) * 3),
        );
    }
    if (alive(m) && !S.over) {
      const s = sight(m),
        end = s.aim ? [s.aim.x, s.aim.y, s.aim.z + 110] : wallAt(s.m, s.dir, Math.min(s.reach, 4200))[0];
      let [X, Y, z] = at(end);
      if (z > 20 && isFinite(X)) {
        S.cx = S.cx === undefined ? X : S.cx + (X - S.cx) * (1 - Math.exp(-dt * 22));
        S.cy = S.cy === undefined ? Y : S.cy + (Y - S.cy) * (1 - Math.exp(-dt * 22));
        X = S.cx;
        Y = S.cy;
        const col = s.aim ? '#ff5a3c' : '#fff',
          fast = quickGun(m),
          k = fast ? 1 - m.heat : clamp(1 - (m.next - T) / (m.wait || 1), 0, 1);
        x.lineWidth = 5;
        x.strokeStyle = '#0007';
        x.beginPath();
        x.arc(X, Y, 19, 0, 7);
        x.stroke();
        x.lineWidth = 3;
        x.strokeStyle = m.hot ? '#ffb400' : k < 1 ? '#ffd84a' : col;
        x.beginPath();
        x.arc(X, Y, 19, -Math.PI / 2, -Math.PI / 2 + k * TAU);
        x.stroke();
        x.fillStyle = col;
        x.beginPath();
        x.arc(X, Y, 2.6, 0, 7);
        x.fill();
        if (T - (S.hitAt ?? -9) < 0.16) {
          x.strokeStyle = '#fff';
          x.lineWidth = 2.5;
          x.beginPath();
          for (const [a, b] of [
            [1, 1],
            [1, -1],
            [-1, 1],
            [-1, -1],
          ]) {
            x.moveTo(X + a * 7, Y + b * 7);
            x.lineTo(X + a * 14, Y + b * 14);
          }
          x.stroke();
        }
      }
    }
    const hot = T - (S.hurtAt ?? -9);
    if (hot < 0.5) {
      const q = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.62);
      q.addColorStop(0, '#e5342b00');
      q.addColorStop(1, '#e5342b');
      x.globalAlpha = (0.5 - hot) * 1.1;
      x.fillStyle = q;
      x.fillRect(0, 0, w, h);
      x.globalAlpha = 1;
      if (S.hurtBy && S.hurtBy !== m) {
        const a = wrap(Math.atan2(-(S.hurtBy.x - m.x), S.hurtBy.y - m.y) - S.camA);
        x.save();
        x.translate(w / 2, h / 2);
        x.rotate(-a);
        x.strokeStyle = '#ff4b40';
        x.lineWidth = 7;
        x.globalAlpha = 0.9;
        x.beginPath();
        x.arc(0, 0, Math.min(w, h) * 0.3, -Math.PI / 2 - 0.25, -Math.PI / 2 + 0.25);
        x.stroke();
        x.restore();
      }
    }
    if (m.dead > T) ink(String(Math.ceil(m.dead - T)), w / 2, h * 0.52, '#fff', 74);
  }
  function quick(o, t, col, glow) {
    g.bindBuffer(g.ARRAY_BUFFER, dyn);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array(o), g.DYNAMIC_DRAW);
    if (glow) g.blendFunc(g.ONE, g.ONE);
    draw({ b: dyn, n: o.length / 8 }, t, [0, 0, 0], one, { light: 0, cut: 0, fog: 0, col });
    if (glow) g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
  }
  function cords(at, box, r, s) {
    const o = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.26,
        p = apply(r, [Math.cos(a) * map.rim, Math.sin(a) * map.rim, map.low]).map((q, k) => q + at[k]),
        t = [-Math.sin(a) * 2.2, Math.cos(a) * 2.2, 0];
      for (const [q, k] of [
        [p, 1],
        [box, 1],
        [box, -1],
        [p, 1],
        [box, -1],
        [p, -1],
      ])
        o.push(...q.map((c, j) => c + t[j] * k), 0, 0, 1, 0.5, 0.5);
    }
    quick(o, tex.white, [0.12, 0.11, 0.1, 0.9 * s]);
  }
  /* loading */
  const bake = async (v, paint) => {
      const [, , det, lm] = v,
        [d, l] = await Promise.all([img(det), img(lm)]),
        t =
          GAME.paint.find((p) => p[0] === paint + ' (old)') ??
          GAME.paint.find((p) => p[0] === paint) ??
          GAME.paint.find((p) => p[1] === 'One colour'),
        p = await img(t[2]),
        c = mk(d.width),
        x = c.getContext('2d'),
        q = x.createPattern(p, 'repeat');
      q.setTransform(new DOMMatrix().scale(t[3] / p.width));
      x.fillStyle = q;
      x.fillRect(0, 0, c.width, c.width);
      x.globalCompositeOperation = 'hard-light';
      x.drawImage(l, 0, 0, c.width, c.width);
      x.globalCompositeOperation = 'source-over';
      x.drawImage(d, 0, 0);
      return c;
    },
    mountAt = (h) => {
      const p = GAME.mod[h].pts,
        k = Object.keys(p).find((q) => /mount/.test(q));
      return p[k] ?? [0, 0, 160];
    };
  async function loadMap() {
    if (!start()) throw new Error('no 3D');
    readMap();
    map.places = places();
    if (!map.places.length) throw new Error('no place');
    const x = GAME.map.x;
    await Promise.all(x.map(async (q, i) => texture('m' + i, await img(q[0]))));
    await Promise.all(GAME.sky.map(async (q, i) => texture('sky' + i, await img(q), true)));
    await Promise.all(Object.keys(SHEET).map(async (k) => texture('f' + k, await img(GAME.fx[k]), true)));
    const dotc = mk(4),
      y = dotc.getContext('2d');
    y.fillStyle = '#fff';
    y.fillRect(0, 0, 4, 4);
    texture('white', dotc, true);
    const bm = mk(4, 32),
      z = bm.getContext('2d'),
      gr = z.createLinearGradient(0, 0, 0, 32);
    gr.addColorStop(0, '#fff0');
    gr.addColorStop(0.5, '#fff');
    gr.addColorStop(1, '#fff0');
    z.fillStyle = gr;
    z.fillRect(0, 0, 4, 32);
    texture('beam', bm, true);
    const sd = mk(128),
      q1 = sd.getContext('2d'),
      q2 = q1.createRadialGradient(64, 64, 14, 64, 64, 63);
    q2.addColorStop(0, '#000');
    q2.addColorStop(0.5, '#000a');
    q2.addColorStop(1, '#0000');
    q1.fillStyle = q2;
    q1.fillRect(0, 0, 128, 128);
    texture('shade', sd, true);
    const ry = mk(64, 128),
      r1 = ry.getContext('2d');
    for (let i = 0; i < 64; i++) {
      const v = Math.exp(-(((i - 31.5) / 13) ** 2));
      const l = r1.createLinearGradient(0, 0, 0, 128);
      l.addColorStop(0, '#fff0');
      l.addColorStop(1, `rgba(255,255,255,${v * 0.8})`);
      r1.fillStyle = l;
      r1.fillRect(i, 0, 1, 128);
    }
    texture('ray', ry, true);
    texture('scorch', await img(GAME.fx.scorch), true);
    const V = 3e4,
      side = (a, b, c, d) =>
        buf(
          [
            [a, 0, 1],
            [b, 1, 1],
            [c, 1, 0],
            [a, 0, 1],
            [c, 1, 0],
            [d, 0, 0],
          ].flatMap(([p, u, v]) => [...p.map((q) => q * V), 0, 0, 1, 0.002 + u * 0.996, 0.002 + v * 0.996]),
        );
    map.sky = [
      side([-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]),
      side([1, -1, -1], [-1, -1, -1], [-1, -1, 1], [1, -1, 1]),
      side([-1, -1, -1], [-1, 1, -1], [-1, 1, 1], [-1, -1, 1]),
      side([1, 1, -1], [1, -1, -1], [1, -1, 1], [1, 1, 1]),
      side([-1, 1, 1], [1, 1, 1], [1, -1, 1], [-1, -1, 1]),
      side([-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]),
    ];
    for (const i of new Set(map.sprites.map((s) => s[0]))) {
      const [, w, h, o] = x[i];
      mesh['sp' + i] = card(w / 2, h, h * (o > 1 ? 0 : o - 1));
    }
    map.tree = map.sprites.map((s) => s[0]).find((i) => Math.abs(x[i][1] / x[i][2] - 580 / 637.5) < 0.01);
    mesh.zone = ground(235);
    mesh.flag = card(82, 330);
    mesh.para0 = prop('para0', GAME.para[0]);
    mesh.para1 = prop('para1', GAME.para[1]);
    mesh.stred = prop('stred', GAME.stand[0]);
    mesh.stblue = prop('stblue', GAME.stand[1]);
    const pv = raw(GAME.para[0].v, Int16Array);
    map.low = 1e9;
    map.rim = 0;
    for (let i = 0; i < pv.length; i += 3) {
      map.low = Math.min(map.low, pv[i + 2] / 10);
      map.rim = Math.max(map.rim, Math.hypot(pv[i], pv[i + 1]) / 10);
    }
    await Promise.all(['red', 'blue'].map(async (k, i) => texture('st' + k, await img(GAME.stand[i].x))));
    map.foes = await Promise.all(
      FOES.map(async ([t, h, v], i) => {
        const a = GAME.t[t][v],
          b = GAME.h[h][v];
        texture('et' + i, await bake(a, 'Red'));
        texture('eh' + i, await bake(b, 'Red'));
        return { gun: t, hull: h, th: a[1], hh: b[1], tt: 'et' + i, ht: 'eh' + i, mount: mountAt(b[1]) };
      }),
    );
    const net = [...map.net.values()],
      lo = [0, 1].map((q) => Math.min(...net.map((n) => (q ? n.y : n.x)))),
      hi = [0, 1].map((q) => Math.max(...net.map((n) => (q ? n.y : n.x)))),
      span = Math.max(hi[0] - lo[0], hi[1] - lo[1]) + 900;
    map.view = [(lo[0] + hi[0] - span) / 2, (lo[1] + hi[1] - span) / 2, span];
    const c = mk(N),
      p = c.getContext('2d');
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const l = map.floor[j * N + i];
        if (!l) continue;
        const q = Math.max(...l);
        p.fillStyle = q > 500 ? '#a9a18e' : q > 200 ? '#8b8a70' : q > 20 ? '#6f7a56' : '#4d5d3a';
        p.fillRect(i, N - 1 - j, 1, 1);
      }
    map.pic = c;
  }
  async function dressMine() {
    texture('t', await W.pictureOf(W.tankId('t')));
    texture('h', await W.pictureOf(W.tankId('h')));
    const l = E('btPaint');
    if (!l.length)
      for (const [g, t] of W.allPaints()) {
        const o = document.createElement('optgroup');
        o.label = g;
        o.append(...t.map((p) => new Option(p.name, p.id)));
        l.append(o);
      }
    l.value = W.garage.paint;
  }
  let wearNo = 0;
  E('btPaint').onchange = async (e) => {
    const me = ++wearNo;
    try {
      await W.wearPaint(e.target.value);
      if (me === wearNo) await dressMine();
    } catch (x) {
      console.error(x);
      say2('Could not open that paint.', 3);
    }
    cv.focus();
  };
  async function yours() {
    // everything you made, as it is right now
    const G = W.garage,
      a = GAME.t[G.t][G.tv],
      b = GAME.h[G.h][G.hv];
    await dressMine();
    W.mine = { gun: G.t, hull: G.h, th: a[1], hh: b[1], tt: 't', ht: 'h', mount: mountAt(b[1]) };
    if (S) {
      const from = S.me;
      Object.assign(from, W.mine);
    }
    for (const id of Object.keys(W.FLAT)) {
      const at = await W.pictureOf(id),
        k = W.FLAT[id][2];
      if (k === 'flag' || k === 'tree') {
        const r = (W.room === id ? null : W.ROOMS.get(id)?.M.rect) ?? (k === 'flag' ? [64, 0, 128, 256] : [0, 0, 256, 256]),
          c = mk(r[2] * 4, r[3] * 4);
        c.getContext('2d').drawImage(at, -r[0] * 4, -r[1] * 4);
        texture(id, c);
      } else texture(id, at);
    }
    for (const k of ['gold', ...Object.keys(SUPPLY)]) {
      texture('b' + k, compose(k, 512));
      const h = W.hashOf(k);
      mesh['b' + k] = mesh['box' + h] ??= fromEditor(W.boxShape(k));
    }
  }
  /* menu: before, during and after a battle */
  let shut = true,
    first = true;
  const pad = { x: 0, y: 0 },
    mkEl = (t, a = {}, ...k) => {
      const e = document.createElement(t);
      for (const [n, v] of Object.entries(a)) n in e ? (e[n] = v) : e.setAttribute(n, v);
      e.append(...k.flat().filter(Boolean));
      return e;
    };
  const seg = (name, list, now, set) =>
    mkEl(
      'div',
      { className: 'btOpt' },
      mkEl('span', { textContent: name }),
      mkEl(
        'div',
        { className: 'seg in', role: 'group', ariaLabel: name },
        list.map(([v, n]) => {
          const b = mkEl('button', {
            textContent: n,
            onclick: () => {
              set(v);
              keepOpt();
              [...b.parentElement.children].forEach((q) => q.setAttribute('aria-pressed', q === b));
            },
          });
          b.setAttribute('aria-pressed', v === now);
          return b;
        }),
      ),
    );
  const freeze = () => {
    shut = true;
    for (const k in keys) delete keys[k];
    pad.x = pad.y = 0;
    if (document.pointerLockElement === cv) document.exitPointerLock();
    hum();
  };
  const wantLock = () => {
    if (E('tour').hidden && opt.aim === 'mouse' && matchMedia('(pointer:fine)').matches && document.pointerLockElement !== cv)
      try {
        cv.requestPointerLock()?.catch?.(() => {});
      } catch {}
  };
  const play2 = () => {
      E('btMenu').hidden = true;
      shut = false;
      first = false;
      last = performance.now();
      hum();
      cv.focus();
      wantLock();
    },
    fresh = (o) => {
      begin(o);
      play2();
    };
  const table = () => {
    const t = mkEl(
      'table',
      {},
      mkEl(
        'tr',
        {},
        ['', 'Tank', 'Gold Boxes', 'Tanks destroyed', 'Lost'].map((n) => mkEl('th', { textContent: n })),
      ),
    );
    ranks().forEach((q, i) => {
      const r = mkEl(
        'tr',
        { className: q === S.me ? 'you' : '' },
        mkEl('td', { textContent: i + 1 }),
        mkEl('td', {}, nameEl(q)),
        [q.golds, q.kills, q.deaths].map((n) => mkEl('td', { textContent: n })),
      );
      t.append(r);
    });
    return t;
  };
  const KEYS2 = () =>
    mkEl(
      'dl',
      {},
      (opt.aim === 'mouse'
        ? [
            ['W A S D', 'Drive'],
            ['Mouse', 'Aim'],
            ['Click / Space', 'Shoot'],
            ['G', 'Gold Box now'],
            ['Tab', 'Scores'],
            ['Esc', 'Pause'],
          ]
        : [
            ['W A S D', 'Drive'],
            ['Z X', 'Turn the turret'],
            ['Space', 'Shoot'],
            ['G', 'Gold Box now'],
            ['Tab', 'Scores'],
            ['Esc', 'Pause'],
          ]
      ).flatMap(([k, n]) => [mkEl('dt', { textContent: k }), mkEl('dd', { textContent: n })]),
    );
  function menu(kind) {
    freeze();
    E('btScore').hidden = true;
    const m = E('btMenu'),
      box = mkEl('div', { className: 'btCard' }),
      h = (t) => mkEl('h2', { textContent: t }),
      p = (t) => mkEl('p', { textContent: t }),
      b = (t, f, c = '') => mkEl('button', { textContent: t, onclick: f, className: c });
    m.kind = kind;
    m.hidden = false;
    if (kind === 'over') {
      const N2 = S.place;
      box.append(
        h(S.won ? 'You won!' : S.mode === 'flags' ? 'Time is up' : `Place ${N2} of ${tanks().length}`),
        p(`You earned ${S.money} crystals. Your best: ${opt.best[S.mode]}.`),
        table(),
      );
    } else if (kind === 'pause') box.append(h('Paused'), S.enemy.length ? table() : '');
    else box.append(h('Choose a battle'));
    const redraw = () => {
      const y = m.scrollTop;
      menu(kind);
      m.scrollTop = y;
    };
    if (kind !== 'pause')
      box.append(
        mkEl(
          'div',
          { className: 'btModes' },
          Object.entries(MODES).map(([k, [n, t]]) => {
            const q = mkEl(
              'button',
              {
                onclick: () => {
                  opt.mode = k;
                  keepOpt();
                  redraw();
                  E('btMenu').querySelector(`[value=${k}]`).focus();
                },
                value: k,
              },
              mkEl('b', { textContent: n }),
              mkEl('small', { textContent: t }),
            );
            q.setAttribute('aria-pressed', opt.mode === k);
            return q;
          }),
        ),
        opt.mode !== 'free'
          ? mkEl(
              'div',
              {},
              seg(
                'Enemies',
                [1, 2, 3, 4, 5, 6].map((n) => [n, String(n)]),
                opt.foes,
                (v) => {
                  opt.foes = v;
                },
              ),
              seg(
                'Difficulty',
                Object.entries(LEVELS).map(([k, l]) => [k, l.name]),
                opt.level,
                (v) => {
                  opt.level = v;
                },
              ),
              seg(
                'Minutes',
                [3, 5, 10].map((n) => [n, String(n)]),
                opt.mins,
                (v) => {
                  opt.mins = v;
                },
              ),
            )
          : '',
      );
    if (matchMedia('(pointer:fine)').matches)
      box.append(
        seg(
          'Aim with',
          [
            ['mouse', 'Mouse'],
            ['keys', 'Keys'],
          ],
          opt.aim,
          (v) => {
            opt.aim = v;
            if (v === 'keys') cam.free = false;
            redraw();
          },
        ),
        KEYS2(),
      );
    else box.append(p('Left side: drive. Drag on the picture: aim. Big button: shoot.'));
    box.append(
      mkEl(
        'div',
        { className: 'btns' },
        kind === 'pause'
          ? [b('Go on', play2, 'go'), b('Start again', () => fresh()), b('Another battle', () => menu('start'))]
          : [
              b(kind === 'over' ? 'Play again' : 'Start', () => fresh(), 'go'),
              kind === 'start' && !first && !S.over ? b('Back', () => menu('pause')) : '',
            ],
      ),
    );
    m.replaceChildren(box);
    box.querySelector('.btns .go').id = 'btStart';
    box.querySelector('.go').focus({ preventScroll: true });
  }
  let last = 0;
  const tick = (dt) => {
    T += dt;
    step(dt);
  };
  function loop(n) {
    if (!on) return;
    const dt = clamp((n - last) / 1000 || 0, 0, 0.05);
    last = n;
    try {
      if (!shut) {
        const k = Math.max(1, Math.ceil(dt / 0.02));
        for (let i = 0; i < k; i++) tick(dt / k);
      } else if (E('btMenu').kind === 'start' && !still) cam.yaw += dt * 0.1;
      render(dt);
    } catch (e) {
      console.error(e);
      on = false;
      E('btLoad').hidden = false;
      E('btLoad').textContent = 'Something went wrong in the battle. Open it again.';
      return;
    }
    requestAnimationFrame(loop);
  }
  async function open() {
    const me = ++no;
    E('bt').hidden = false;
    E('btLoad').hidden = false;
    E('btLoad').textContent = 'Loading the map…';
    await new Promise((r) => setTimeout(r, 40));
    try {
      if (!loaded) {
        await (loaded = loadMap());
      } else await loaded;
      await yours();
    } catch (e) {
      console.error(e);
      if (!map?.foes) {
        loaded = false;
      }
      E('btLoad').textContent = 'This browser cannot show the battle.';
      return;
    }
    if (me !== no) return;
    on = true;
    const fresh1 = !S;
    if (!S) begin();
    E('btLoad').hidden = true;
    for (const k in keys) delete keys[k];
    last = performance.now();
    menu(fresh1 || first ? 'start' : S.over ? 'over' : 'pause');
    requestAnimationFrame(loop);
  }
  function close() {
    no++;
    freeze();
    on = false;
    hum();
    E('bt').hidden = true;
  }
  studio.battle = {
    open,
    close,
    get state() {
      return S;
    },
    get map() {
      return map;
    },
    keys,
    goldSoon,
    menu,
    play: fresh,
    get paused() {
      return shut;
    },
    route,
    step: (n, dt = 0.05) => {
      for (let i = 0; i < n; i++) tick(dt);
    },
  };
  const goldNow = () => {
    if (!S || S.over) return;
    if (!goldSoon())
      say2(S.goldState === 'soon' ? 'The Gold Box is already on its way.' : 'The Gold Box is waiting at the golden zone.', 3);
  };
  E('btGold').onclick = () => {
    if (shut) play2();
    goldNow();
    cv.focus();
  };
  const sndText = () => {
    E('btSnd').textContent = sound ? 'Sound on' : 'Sound off';
  };
  sndText();
  E('btSnd').onclick = () => {
    opt.sound = sound = !sound;
    keepOpt();
    sndText();
    hum();
    if (!shut) cv.focus();
  };
  E('btNew').onclick = () => {
    if (S) fresh();
  };
  E('btPause').onclick = () => {
    if (S && on) shut ? play2() : menu('pause');
  };
  const KEY = {
    KeyW: 'f',
    ArrowUp: 'f',
    KeyS: 'b',
    ArrowDown: 'b',
    KeyA: 'l',
    ArrowLeft: 'l',
    KeyD: 'r',
    ArrowRight: 'r',
    KeyZ: 'tl',
    KeyQ: 'tl',
    KeyX: 'tr',
    KeyE: 'tr',
    Space: 'fire',
  };
  addEventListener(
    'keydown',
    (e) => {
      if (E('bt').hidden || (e.code === 'Escape' && !E('tour').hidden) || E('tour').contains(e.target)) return;
      e.stopImmediatePropagation();
      if (e.code === 'Escape' && S && on) {
        e.preventDefault();
        if (!shut) menu('pause');
        else if (E('btMenu').kind === 'pause') play2();
        return;
      }
      if (e.target.matches('select,input') || e.ctrlKey || e.metaKey || e.altKey || shut) return;
      if (e.code === 'Tab') {
        e.preventDefault();
        if (S.enemy.length) {
          E('btScore').replaceChildren(table());
          E('btScore').hidden = false;
        }
        return;
      }
      if (e.code === 'KeyG' && !e.repeat) return goldNow();
      const k = KEY[e.code];
      if (!k || (k === 'fire' && e.target.matches('button'))) return;
      e.preventDefault();
      keys[k] = true;
    },
    true,
  );
  addEventListener(
    'keyup',
    (e) => {
      if (e.code === 'Tab') E('btScore').hidden = true;
      const k = KEY[e.code];
      if (k) delete keys[k];
    },
    true,
  );
  addEventListener('blur', () => {
    for (const k in keys) delete keys[k];
  });
  /* touch: a stick at the left, drag to aim, one button to shoot */
  {
    const st = E('btStick'),
      knob = st.firstElementChild,
      put = (e) => {
        const r = st.getBoundingClientRect(),
          R2 = r.width / 2,
          x = (e.clientX - r.left - R2) / R2,
          y = (e.clientY - r.top - R2) / R2,
          l = Math.max(1, Math.hypot(x, y));
        pad.x = Math.abs(x / l) < 0.18 ? 0 : x / l;
        pad.y = Math.abs(y / l) < 0.18 ? 0 : -y / l;
        knob.style.transform = `translate(${(x / l) * R2 * 0.6}px,${(y / l) * R2 * 0.6}px)`;
      };
    st.onpointerdown = (e) => {
      e.preventDefault();
      st.setPointerCapture(e.pointerId);
      st.on = true;
      put(e);
    };
    st.onpointermove = (e) => st.on && put(e);
    st.onpointerup = st.onpointercancel = () => {
      st.on = false;
      pad.x = pad.y = 0;
      knob.style.transform = '';
    };
    const b = E('btFire');
    b.onpointerdown = (e) => {
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      keys.fire = true;
    };
    b.onpointerup = b.onpointercancel = () => {
      delete keys.fire;
    };
  }
  let drag = null;
  const turnBy = (x, y, k = 1) => {
    if (opt.aim === 'mouse' || !matchMedia('(pointer:fine)').matches) {
      cam.free = true;
      cam.look -= x * 0.0032 * k;
    } else cam.yaw -= x * 0.006;
    cam.pitch = clamp(cam.pitch + y * 0.0026 * k, -0.05, 1.1);
  };
  cv.onpointerdown = (e) => {
    if (shut) return;
    if (e.pointerType === 'mouse' && opt.aim === 'mouse') {
      if (document.pointerLockElement === cv) {
        if (!e.button) keys.fire = true;
        return;
      }
      wantLock();
    }
    drag = [e.clientX, e.clientY];
    try {
      cv.setPointerCapture(e.pointerId);
    } catch {}
  };
  cv.onpointermove = (e) => {
    if (shut || document.pointerLockElement === cv || !drag) return;
    turnBy(e.clientX - drag[0], e.clientY - drag[1], 1.7);
    drag = [e.clientX, e.clientY];
  };
  cv.onpointerup = cv.onpointercancel = () => {
    drag = null;
    delete keys.fire;
  };
  document.addEventListener('mousemove', (e) => {
    if (!shut && document.pointerLockElement === cv) turnBy(clamp(e.movementX, -200, 200), clamp(e.movementY, -200, 200));
  });
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === cv) {
      if (shut) document.exitPointerLock();
      else {
        cam.look = S.camA ?? cam.look;
        cam.free = true;
        drag = null;
      }
    } else {
      delete keys.fire;
      if (on && !shut) menu('pause');
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (E('bt').hidden) return;
    if (document.hidden) {
      if (on && S && !shut) menu('pause');
      if (engine) engine.pause();
    } else {
      last = performance.now();
      if (sound && engine) engine.play().catch(() => {});
    }
  });
})();

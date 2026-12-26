'use strict';
/* The 8 game files (o = the untouched file, i = icon row, c = row without icons), icon outlines and extras. */
const BOXES = [
  ['repair', 'Repair', 0],
  ['armor', 'Armor', 0],
  ['damage', 'Damage', 0],
  ['nitro', 'Nitro', 0],
  ['crystals', 'Crystals', 0],
  ['gold', 'Gold', 1],
  ['container', 'Container', 1],
  ['exotic-container', 'Exotic Container', 1],
];
const KEYS = BOXES.map((b) => b[0]),
  NAME = Object.fromEntries(BOXES),
  METAL = Object.fromEntries(BOXES.map((b) => [b[0], b[2]]));
const $ = (id) => document.getElementById(id),
  R = 1024;
const mk = (w, h = w) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};
const ctxOf = (c, read) => c.getContext('2d', read ? { willReadFrequently: true } : undefined);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hex = (c) => '#' + c.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const load = (src) =>
  new Promise((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = no;
    i.src = assetUrl(src);
  });
const tick = () => new Promise((r) => setTimeout(r, 30));

/* ---------- state ---------- */
let designs = {}; // designs.all, plus one per box that has its own
let cur = 'all',
  view = 'boxes',
  sel = new Set(),
  nextId = 1;
const undoS = [],
  redoS = [];
const DEF = {
  size: 100,
  ox: 0,
  oy: 0,
  icons: true,
  outline: 70,
  frame: 'orig',
  frameCol: '#ffb400',
  relief: 45,
  lid: true,
  awning: false,
  mask: false,
  logo: false,
  hue: 0,
  sat: 100,
  bri: 0,
  con: 100,
  detail: 100,
  pat: '',
  patCol: '#ffffff',
  patSize: 100,
  patOp: 40,
};
const own = (k) => Object.hasOwn(designs, k);
const scope = () => (cur !== 'all' && own(cur) ? cur : 'all');
const D = () => designs[scope()] || null;
const designOf = (k) => (own(k) ? designs[k] : designs.all || null);
const clone = (d) => d && { ...d, shapes: d.shapes.map((s) => ({ ...s })), pal: [...d.pal], canvas: null };
const snap = () => Object.fromEntries(Object.entries(designs).map(([k, d]) => [k, clone(d)]));
let last = snap();
function commit() {
  undoS.push(last);
  if (undoS.length > 60) undoS.shift();
  redoS.length = 0;
  last = snap();
  syncTop();
  studio.keep();
}
function travel(from, to) {
  if (!from.length) return;
  to.push(last);
  last = from.pop();
  designs = Object.fromEntries(Object.entries(last).map(([k, d]) => [k, clone(d)]));
  sel.clear();
  syncAll();
  refresh();
  studio.keep();
}

/* ---------- image reading ---------- */
const lab = (r, g, b) => {
  const f = (v) => {
      v /= 255;
      return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92;
    },
    g3 = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  r = f(r);
  g = f(g);
  b = f(b);
  const x = g3((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505),
    y = g3(0.2126 * r + 0.7152 * g + 0.0722 * b),
    z = g3((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
};
function toCanvas(img) {
  // limits size and fills see-through parts with the main colour
  const k = Math.min(1, 2048 / Math.max(img.width, img.height)),
    c = mk(Math.max(1, Math.round(img.width * k)), Math.max(1, Math.round(img.height * k))),
    x = ctxOf(c, 1);
  x.drawImage(img, 0, 0, c.width, c.height);
  const s = mk(40),
    sx = ctxOf(s, 1);
  sx.drawImage(c, 0, 0, 40, 40);
  const d = sx.getImageData(0, 0, 40, 40).data,
    n = {};
  let clear = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 200) {
      clear++;
      continue;
    }
    const k2 = [d[i] >> 5, d[i + 1] >> 5, d[i + 2] >> 5].join();
    n[k2] ??= [0, 0, 0, 0];
    n[k2][0]++;
    for (let j = 0; j < 3; j++) n[k2][j + 1] += d[i + j];
  }
  if (clear) {
    const m = Object.values(n).sort((a, b) => b[0] - a[0])[0];
    x.globalCompositeOperation = 'destination-over';
    x.fillStyle = m ? hex(m.slice(1).map((v) => v / m[0])) : '#808080';
    x.fillRect(0, 0, c.width, c.height);
  }
  return c;
}
function autoCrop(c) {
  // cuts a plain border off, then takes the middle square
  const n = 200,
    s = mk(n),
    x = ctxOf(s, 1);
  x.drawImage(c, 0, 0, n, n);
  const d = x.getImageData(0, 0, n, n).data;
  const near = (px, py) => {
    const i = (py * n + px) * 4;
    return Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) < 36;
  };
  const plain = (row, i) => {
    for (let j = 0; j < n; j++) if (!(row ? near(j, i) : near(i, j))) return false;
    return true;
  };
  let t = 0,
    b = n - 1,
    l = 0,
    r = n - 1;
  while (t < b && plain(1, t)) t++;
  while (b > t && plain(1, b)) b--;
  while (l < r && plain(0, l)) l++;
  while (r > l && plain(0, r)) r--;
  let [w, h] = [(r - l + 1) / n, (b - t + 1) / n];
  if (w * h < 0.06 || w * h > 0.97) {
    l = t = 0;
    w = h = 1;
  } else {
    l = (l + 1) / n;
    t = (t + 1) / n;
    w = Math.max(0.05, w - 2 / n);
    h = Math.max(0.05, h - 2 / n);
  }
  const pw = w * c.width,
    ph = h * c.height,
    q = Math.min(pw, ph);
  return { x: l * c.width + (pw - q) / 2, y: t * c.height + (ph - q) / 2, s: q };
}
/** Is this a full game texture: 4 matching sides in a row, and an empty strip below? */
function isBoxTexture(c) {
  if (Math.abs(c.width / c.height - 1) > 0.03) return false;
  const s = mk(128),
    x = ctxOf(s, 1);
  x.drawImage(c, 0, 0, 128, 128);
  const d = x.getImageData(0, 0, 128, 128).data;
  const cell = (cx, cy) => {
    const v = [];
    for (let y = 3; y < 29; y++)
      for (let k = 3; k < 29; k++) {
        const i = ((cy * 32 + y) * 128 + cx * 32 + k) * 4;
        v.push(d[i], d[i + 1], d[i + 2]);
      }
    const m = v.reduce((a, b) => a + b) / v.length,
      q = Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0)) || 1;
    return v.map((a) => (a - m) / q);
  };
  const dot = (a, b) => a.reduce((t, v, i) => t + v * b[i], 0),
    f = [0, 1, 2, 3].map((i) => cell(i, 1));
  const same = (dot(f[0], f[1]) + dot(f[1], f[2]) + dot(f[2], f[3])) / 3;
  let e = 0,
    n = 0;
  for (let y = 106; y < 114; y++)
    for (let k = 1; k < 127; k++) {
      const i = (y * 128 + k) * 4;
      e += Math.abs(d[i] - d[i + 4]) + Math.abs(d[i + 1] - d[i + 5]);
      n += 2;
    }
  return same > 0.72 && e / n < 4 && dot(f[1], cell(1, 3)) < 0.95;
}

/* ---------- automatic detection ---------- */
function detect(d) {
  const N = 320,
    small = mk(N),
    sx = ctxOf(small, 1);
  sx.imageSmoothingQuality = 'high';
  sx.drawImage(d.src, 0, 0, N, N);
  const raw = sx.getImageData(0, 0, N, N).data,
    n = N * N,
    L = new Float32Array(n * 3),
    w9 = new Uint8Array(9);
  const med = [0, 1, 2].map(() => new Uint8Array(n));
  for (let c = 0; c < 3; c++)
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        // 3x3 median: removes noise, keeps edges
        let k = 0;
        for (let j = -1; j < 2; j++)
          for (let i = -1; i < 2; i++) w9[k++] = raw[(clamp(y + j, 0, N - 1) * N + clamp(x + i, 0, N - 1)) * 4 + c];
        w9.sort();
        med[c][y * N + x] = w9[4];
      }
  for (let i = 0; i < n; i++) {
    const q = lab(med[0][i], med[1][i], med[2][i]);
    L[i * 3] = q[0];
    L[i * 3 + 1] = q[1];
    L[i * 3 + 2] = q[2];
  }
  // group the colours (k-means), then join groups that look the same
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const want = d.k || 0,
    K = want || 14,
    idx = Array.from({ length: 12000 }, () => (rnd() * n) | 0),
    dist = (i, c) => (L[i * 3] - c[0]) ** 2 + (L[i * 3 + 1] - c[1]) ** 2 + (L[i * 3 + 2] - c[2]) ** 2;
  let cen = [[L[idx[0] * 3], L[idx[0] * 3 + 1], L[idx[0] * 3 + 2]]];
  const best = idx.map((i) => dist(i, cen[0]));
  while (cen.length < K) {
    let t = best.reduce((a, b) => a + b, 0) * rnd(),
      j = 0;
    if (t <= 0) break;
    while (j < idx.length - 1 && (t -= best[j]) > 0) j++;
    const c = [0, 1, 2].map((q) => L[idx[j] * 3 + q]);
    cen.push(c);
    idx.forEach((i, q) => {
      best[q] = Math.min(best[q], dist(i, c));
    });
  }
  const nearest = (i) => {
    let b = 0,
      bd = 1e9;
    for (let c = 0; c < cen.length; c++) {
      const q = dist(i, cen[c]);
      if (q < bd) {
        bd = q;
        b = c;
      }
    }
    return b;
  };
  let cnt = [];
  for (let it = 0; it < 12; it++) {
    const s = cen.map(() => [0, 0, 0, 0]);
    for (const i of idx) {
      const c = s[nearest(i)];
      c[0]++;
      for (let q = 0; q < 3; q++) c[q + 1] += L[i * 3 + q];
    }
    cen = cen.map((c, j) => (s[j][0] ? [1, 2, 3].map((q) => s[j][q] / s[j][0]) : c));
    cnt = s.map((v) => v[0]);
  }
  for (;;) {
    let m = 1e9,
      a = 0,
      b = 0;
    for (let i = 0; i < cen.length; i++)
      for (let j = 0; j < i; j++) {
        const q = Math.hypot(...cen[i].map((v, t) => v - cen[j][t]));
        if (q < m) {
          m = q;
          a = j;
          b = i;
        }
      }
    if (cen.length < 2 || m > (want ? 3 : 12)) break;
    const t = cnt[a] + cnt[b] || 1;
    cen[a] = cen[a].map((v, q) => (v * cnt[a] + cen[b][q] * cnt[b]) / t);
    cnt[a] = t;
    cen.splice(b, 1);
    cnt.splice(b, 1);
  }
  const lb = new Uint8Array(n);
  for (let i = 0; i < n; i++) lb[i] = nearest(i);
  // blurry edges make thin lines of in-between colours: give those pixels to the closest solid colour beside them
  const thick = (d.lvl ?? 1) === 2 ? 2 : 3;
  for (let pass = 0; pass < 2; pass++) {
    const solid = new Uint8Array(n);
    for (let y = 0; y <= N - thick; y++)
      for (let x = 0; x <= N - thick; x++) {
        const c = lb[y * N + x];
        let ok = 1;
        for (let j = 0; j < thick && ok; j++)
          for (let i = 0; i < thick; i++)
            if (lb[(y + j) * N + x + i] !== c) {
              ok = 0;
              break;
            }
        if (ok) for (let j = 0; j < thick; j++) for (let i = 0; i < thick; i++) solid[(y + j) * N + x + i] = 1;
      }
    const old = lb.slice();
    for (let i = 0; i < n; i++)
      if (!solid[i]) {
        const x = i % N,
          y = (i / N) | 0;
        let b = -1,
          bd = 1e9;
        for (let j = -3; j < 4; j++)
          for (let q = -3; q < 4; q++) {
            const X = x + q,
              Y = y + j;
            if (X < 0 || Y < 0 || X >= N || Y >= N) continue;
            const u = Y * N + X;
            if (!solid[u]) continue;
            const e = dist(i, cen[old[u]]) + (q * q + j * j) * 6;
            if (e < bd) {
              bd = e;
              b = old[u];
            }
          }
        if (b >= 0) lb[i] = b;
      }
  }
  // connected areas; tiny ones melt into the neighbour they touch most
  let comp, areas, start;
  const minA = [220, 45, 12][d.lvl ?? 1];
  const label = () => {
    comp = new Int32Array(n).fill(-1);
    areas = [];
    start = [];
    const st = new Int32Array(n);
    for (let i = 0; i < n; i++)
      if (comp[i] < 0) {
        const id = areas.length,
          c = lb[i];
        let p = 0,
          a = 0;
        st[p++] = i;
        comp[i] = id;
        start.push(i);
        while (p) {
          const v = st[--p],
            x = v % N;
          a++;
          for (const [ok, u] of [
            [x > 0, v - 1],
            [x < N - 1, v + 1],
            [v >= N, v - N],
            [v < n - N, v + N],
          ])
            if (ok && comp[u] < 0 && lb[u] === c) {
              comp[u] = id;
              st[p++] = u;
            }
        }
        areas.push(a);
      }
  };
  let lim = minA;
  for (let pass = 0; pass < 14; pass++) {
    label();
    const tiny = areas.filter((a) => a < lim).length;
    if (!tiny) {
      if (areas.length <= 700) break;
      lim *= 1.6;
      continue;
    }
    const touch = new Map();
    for (let i = 0; i < n; i++) {
      const c = comp[i];
      if (areas[c] >= lim) continue;
      const x = i % N;
      for (const [ok, u] of [
        [x > 0, i - 1],
        [x < N - 1, i + 1],
        [i >= N, i - N],
        [i < n - N, i + N],
      ])
        if (ok && comp[u] !== c) {
          const m = touch.get(c) ?? touch.set(c, {}).get(c);
          m[lb[u]] = (m[lb[u]] || 0) + (areas[comp[u]] >= lim ? 4 : 1);
        }
    }
    const to = new Map();
    for (const [c, m] of touch) to.set(c, +Object.entries(m).sort((a, b) => b[1] - a[1])[0][0]);
    for (let i = 0; i < n; i++) if (to.has(comp[i])) lb[i] = to.get(comp[i]);
  }
  label();
  const sum = cen.map(() => [0, 0, 0, 0]);
  for (let i = 0; i < n; i++) {
    const s = sum[lb[i]];
    s[0]++;
    for (let c = 0; c < 3; c++) s[c + 1] += med[c][i];
  }
  const used = sum
      .map((s, i) => [s[0], i])
      .filter((s) => s[0])
      .sort((a, b) => b[0] - a[0]),
    map = {};
  used.forEach(([, i], j) => {
    map[i] = j;
  });
  d.pal = used.map(([, i]) => hex(sum[i].slice(1).map((v) => v / sum[i][0])));
  d.pal0 = [...d.pal];
  // outline of every area -> box, circle, triangle, stripe or free shape
  const k = R / N,
    shapes = [];
  for (let id = 0; id < areas.length; id++) shapes.push(classify(trace(comp, N, start[id], id), map[lb[start[id]]], k));
  shapes.sort((a, b) => b.area - a.area);
  d.shapes = [
    { id: nextId++, kind: 'bg', name: 'Background', x: R / 2, y: R / 2, w: R, h: R, rot: 0, c: 0, op: 0, pat: '', c2: '#ffffff' },
    ...shapes.filter(Boolean),
  ];
  d.gen = d.shapes.map((s) => ({ ...s }));
  d.canvas = null;
  d.res = null;
  const flat = renderShapes(d, R, d.gen, d.pal0),
    a = ctxOf(flat, 1).getImageData(0, 0, R, R).data,
    b = ctxOf(d.src, 1).getImageData(0, 0, R, R).data,
    res = new Int16Array(R * R * 3);
  for (let i = 0, j = 0; i < a.length; i += 4, j += 3) {
    res[j] = b[i] - a[i];
    res[j + 1] = b[i + 1] - a[i + 1];
    res[j + 2] = b[i + 2] - a[i + 2];
  }
  d.res = res;
}
function trace(comp, N, i0, id) {
  // walks around the area with the area on the right hand
  const at = (x, y) => x >= 0 && y >= 0 && x < N && y < N && comp[y * N + x] === id,
    sx = i0 % N,
    sy = (i0 / N) | 0,
    DX = [1, 0, -1, 0],
    DY = [0, 1, 0, -1],
    AR = [
      [0, 0],
      [-1, 0],
      [-1, -1],
      [0, -1],
    ],
    AL = [
      [0, -1],
      [0, 0],
      [-1, 0],
      [-1, -1],
    ],
    p = [];
  let x = sx,
    y = sy,
    d = 0,
    guard = 0;
  do {
    p.push([x, y]);
    x += DX[d];
    y += DY[d];
    if (!at(x + AR[d][0], y + AR[d][1])) d = (d + 1) % 4;
    else if (at(x + AL[d][0], y + AL[d][1])) d = (d + 3) % 4;
  } while ((x !== sx || y !== sy || d !== 0) && ++guard < 200000);
  return p;
}
function simplify(p, eps) {
  let far = 0,
    fd = -1;
  p.forEach((q, i) => {
    const v = (q[0] - p[0][0]) ** 2 + (q[1] - p[0][1]) ** 2;
    if (v > fd) {
      fd = v;
      far = i;
    }
  });
  const run = (a, b) => {
    const out = [],
      st = [[a, b]],
      keep = new Set([a, b]);
    while (st.length) {
      const [i, j] = st.pop(),
        A = p[i],
        B = p[j % p.length],
        dx = B[0] - A[0],
        dy = B[1] - A[1],
        l = Math.hypot(dx, dy) || 1;
      let m = 0,
        mi = 0;
      for (let q = i + 1; q < j; q++) {
        const e = Math.abs((p[q][0] - A[0]) * dy - (p[q][1] - A[1]) * dx) / l;
        if (e > m) {
          m = e;
          mi = q;
        }
      }
      if (m > eps) {
        keep.add(mi);
        st.push([i, mi], [mi, j]);
      }
    }
    [...keep]
      .sort((u, v) => u - v)
      .forEach((q) => {
        if (q !== b) out.push(p[q]);
      });
    return out;
  };
  return [...run(0, far), ...run(far, p.length)];
}
function classify(p, c, k) {
  const poly = simplify(p, 1.05);
  if (poly.length < 3) poly.splice(0, 9, ...p.filter((_, i) => i % Math.max(1, p.length >> 2) === 0));
  let area = 0,
    per = 0;
  p.forEach((q, i) => {
    const r = p[(i + 1) % p.length];
    area += q[0] * r[1] - r[0] * q[1];
  });
  area = Math.abs(area) / 2;
  let m = null;
  for (let a = 0; a < 90; a += 2) {
    const C = Math.cos((a * Math.PI) / 180),
      S = Math.sin((a * Math.PI) / 180);
    let l = 1e9,
      r = -1e9,
      t = 1e9,
      b = -1e9;
    for (const [x, y] of poly) {
      const u = x * C + y * S,
        v = y * C - x * S;
      l = Math.min(l, u);
      r = Math.max(r, u);
      t = Math.min(t, v);
      b = Math.max(b, v);
    }
    const w = r - l,
      h = b - t;
    if (!m || w * h < m.w * m.h * 0.985) {
      const cx = (l + r) / 2,
        cy = (t + b) / 2;
      m = { a, w, h, x: cx * C - cy * S, y: cx * S + cy * C };
    }
  }
  const base = { id: nextId++, area, c, op: 0, pat: '', c2: '#ffffff', auto: 1 },
    fill = area / (m.w * m.h);
  const prim = (kind, name) => ({ ...base, kind, name, x: m.x * k, y: m.y * k, w: m.w * k, h: m.h * k, rot: m.a });
  if (fill > (m.a ? 0.88 : 0.93) && Math.min(m.w, m.h) >= 2) {
    const long = Math.max(m.w, m.h) / Math.min(m.w, m.h) > 4;
    return prim('rect', long ? 'Stripe' : 'Box');
  }
  if (fill > 0.73 && fill < 0.84 && poly.length > 5) {
    const C = Math.cos((m.a * Math.PI) / 180),
      S = Math.sin((m.a * Math.PI) / 180),
      tol = Math.max(0.1, (1.6 / Math.min(m.w, m.h)) * 2);
    if (
      p.every(([x, y]) => {
        const u = (((x - m.x) * C + (y - m.y) * S) / m.w) * 2,
          v = (((y - m.y) * C - (x - m.x) * S) / m.h) * 2;
        return Math.abs(Math.hypot(u, v) - 1) < tol;
      })
    )
      return prim('ellipse', 'Circle');
  }
  const tri = simplify(p, 0.07 * Math.sqrt(area));
  let pts = poly,
    name = 'Shape';
  if (tri.length === 3 && fill < 0.62 && fill > 0.4) {
    pts = tri;
    name = 'Triangle';
  }
  let l = 1e9,
    r = -1e9,
    t = 1e9,
    b = -1e9;
  for (const [x, y] of pts) {
    l = Math.min(l, x);
    r = Math.max(r, x);
    t = Math.min(t, y);
    b = Math.max(b, y);
  }
  const w = Math.max(1, r - l),
    h = Math.max(1, b - t);
  return {
    ...base,
    kind: 'poly',
    name,
    pts: [pts.map(([x, y]) => [(x - l) / w - 0.5, (y - t) / h - 0.5])],
    soft: name === 'Shape',
    x: ((l + r) / 2) * k,
    y: ((t + b) / 2) * k,
    w: w * k,
    h: h * k,
    rot: 0,
    asp: w / h,
  };
}

/* ---------- drawing the paint ---------- */
const unit = new WeakMap(),
  PRIM = {};
function unitPath(s) {
  if (s.kind === 'rect' || s.kind === 'bg') {
    if (!PRIM.r) {
      PRIM.r = new Path2D();
      PRIM.r.rect(-0.5, -0.5, 1, 1);
    }
    return PRIM.r;
  }
  if (s.kind === 'ellipse') {
    if (!PRIM.e) {
      PRIM.e = new Path2D();
      PRIM.e.arc(0, 0, 0.5, 0, 7);
    }
    return PRIM.e;
  }
  let p = unit.get(s.pts);
  if (p) return p;
  p = new Path2D();
  for (const q of s.pts) {
    const n = q.length,
      A = s.asp || 1;
    if (!s.soft) q.forEach((v, i) => (i ? p.lineTo(...v) : p.moveTo(...v)));
    else {
      // keep sharp corners, round the gentle ones
      const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      p.moveTo(...mid(q[n - 1], q[0]));
      for (let i = 0; i < n; i++) {
        const a = q[(i + n - 1) % n],
          b = q[i],
          c = q[(i + 1) % n],
          t = Math.atan2(b[1] - a[1], (b[0] - a[0]) * A) - Math.atan2(c[1] - b[1], (c[0] - b[0]) * A),
          turn = Math.abs(Math.atan2(Math.sin(t), Math.cos(t)));
        if (turn > 0.8) {
          p.lineTo(...b);
          p.lineTo(...mid(b, c));
        } else p.quadraticCurveTo(...b, ...mid(b, c));
      }
    }
    p.closePath();
  }
  unit.set(s.pts, p);
  return p;
}
function pathOf(s) {
  const p = new Path2D();
  p.addPath(
    unitPath(s),
    new DOMMatrix()
      .translate(s.x, s.y)
      .rotate(s.rot)
      .scale(s.w || 1, s.h || 1),
  );
  return p;
}
const colOf = (s, pal) => (typeof s.c === 'number' ? (pal[s.c] ?? '#888888') : s.c);
const PATS = {
  '': 'None',
  stripes: 'Stripes',
  checks: 'Checks',
  diamonds: 'Diamonds',
  dots: 'Dots',
  hex: 'Hexagons',
  stars: 'Stars',
  confetti: 'Confetti',
};
const patCache = {};
function starPath(x, cx, cy, r) {
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2,
      q = i % 2 ? r * 0.42 : r;
    x.lineTo(cx + q * Math.cos(a), cy + q * Math.sin(a));
  }
  x.closePath();
}
function patTile(name, col) {
  const key = name + col;
  if (patCache[key]) return patCache[key];
  const c = mk(128, name === 'hex' ? 222 : 128),
    x = ctxOf(c);
  x.fillStyle = x.strokeStyle = col;
  if (name === 'stripes') {
    for (let i = -1; i < 3; i++) {
      x.beginPath();
      x.moveTo(i * 64 * 2, 128);
      x.lineTo(i * 128 + 64, 128);
      x.lineTo(i * 128 + 192, 0);
      x.lineTo(i * 128 + 128, 0);
      x.fill();
    }
  }
  if (name === 'checks') {
    x.fillRect(0, 0, 64, 64);
    x.fillRect(64, 64, 64, 64);
  }
  if (name === 'diamonds') {
    x.beginPath();
    x.moveTo(64, 0);
    x.lineTo(128, 64);
    x.lineTo(64, 128);
    x.lineTo(0, 64);
    x.fill();
  }
  if (name === 'dots')
    for (const [a, b] of [
      [32, 32],
      [96, 96],
    ]) {
      x.beginPath();
      x.arc(a, b, 19, 0, 7);
      x.fill();
    }
  if (name === 'stars')
    for (const [a, b] of [
      [32, 34],
      [96, 98],
    ]) {
      starPath(x, a, b, 25);
      x.fill();
    }
  if (name === 'hex') {
    x.lineWidth = 9;
    for (const [a, b] of [
      [64, 74],
      [0, 185],
      [128, 185],
      [0, -37],
      [128, -37],
      [64, 296],
    ]) {
      x.beginPath();
      for (let i = 0; i < 6; i++) x.lineTo(a + 74 * Math.sin((i * Math.PI) / 3), b + 74 * Math.cos((i * Math.PI) / 3));
      x.closePath();
      x.stroke();
    }
  }
  if (name === 'confetti') {
    const cs = [col, '#ffcc00', '#e6213c', '#18b45b', '#1b94f0', '#8e2de2'];
    [
      [14, 20, 0.3],
      [52, 12, 1.2],
      [96, 26, 2],
      [30, 58, 2.6],
      [74, 52, 0.7],
      [114, 68, 1.7],
      [16, 98, 1],
      [56, 92, 2.2],
      [92, 104, 0.1],
      [116, 116, 2.9],
    ].forEach(([a, b, r], i) => {
      x.save();
      x.translate(a, b);
      x.rotate(r);
      x.fillStyle = cs[i % 6];
      x.fillRect(-7, -4, 14, 8);
      x.restore();
    });
  }
  return (patCache[key] = c);
}
function patFill(x, name, col, scale) {
  const p = x.createPattern(patTile(name, col), 'repeat');
  p.setTransform(new DOMMatrix().scale(scale));
  return p;
}
function renderShapes(d, size, shapes, pal) {
  const c = mk(size),
    x = ctxOf(c, 1),
    k = size / R;
  x.scale(k, k);
  x.lineJoin = 'round';
  for (const s of shapes) {
    const p = pathOf(s),
      col = colOf(s, pal);
    x.globalAlpha = 1 - s.op / 100;
    x.fillStyle = x.strokeStyle = col;
    x.fill(p, 'evenodd');
    if (s.auto && !s.op) {
      x.lineWidth = 1.6;
      x.stroke(p);
    }
    if (s.pat) {
      x.fillStyle = patFill(x, s.pat, s.c2, 0.5);
      x.fill(p, 'evenodd');
    }
  }
  return c;
}
const G = ['x', 'y', 'w', 'h', 'rot'];
function renderPaint(d, size = R) {
  const c = renderShapes(d, size, d.shapes, d.pal),
    x = ctxOf(c, 1),
    k = size / R,
    step = R / size;
  const img = x.getImageData(0, 0, size, size),
    a = img.data;
  // Fine detail = what the flat shapes miss. It is dropped where a shape moved and loses its tint where a colour changed.
  let mask = null;
  const gen = new Map(d.gen.map((s) => [s.id, s])),
    now = new Set(d.shapes.map((s) => s.id));
  const state = d.shapes.map((s) => {
    const o = gen.get(s.id);
    return !o || G.some((q) => s[q] !== o[q]) || s.pat || s.op ? 2 : colOf(s, d.pal) !== colOf(o, d.pal0) ? 1 : 0;
  });
  if (d.detail && (state.some(Boolean) || now.size !== gen.size || d.gen.some((s) => !now.has(s.id)))) {
    const m = mk(size),
      mx = ctxOf(m, 1);
    mx.scale(k, k);
    mx.lineWidth = 13;
    const put = (s, col) => {
      const p = pathOf(s);
      mx.fillStyle = mx.strokeStyle = col;
      mx.fill(p, 'evenodd');
      if (col === '#f00') mx.stroke(p);
    };
    mx.fillStyle = '#000';
    mx.fillRect(0, 0, R, R);
    const moved = new Set(d.shapes.filter((s, i) => state[i] === 2).map((s) => s.id));
    for (const s of d.gen) if (!now.has(s.id) || moved.has(s.id)) put(s, '#f00');
    d.shapes.forEach((s, i) => put(s, ['#000', '#0f0', '#f00'][state[i]]));
    mx.strokeStyle = '#f00';
    for (const s of d.gen) if (s.kind !== 'bg' && (!now.has(s.id) || moved.has(s.id))) mx.stroke(pathOf(s));
    mask = mx.getImageData(0, 0, size, size).data;
  }
  const t = d.detail / 100,
    h = (d.hue * Math.PI) / 180,
    C = Math.cos(h),
    S = Math.sin(h),
    sat = d.sat / 100,
    con = d.con / 100,
    off = 128 - 128 * con + d.bri * 2.55;
  const H = [
      [0.213 + C * 0.787 - S * 0.213, 0.715 - C * 0.715 - S * 0.715, 0.072 - C * 0.072 + S * 0.928],
      [0.213 - C * 0.213 + S * 0.143, 0.715 + C * 0.285 + S * 0.14, 0.072 - C * 0.072 - S * 0.283],
      [0.213 - C * 0.213 - S * 0.787, 0.715 - C * 0.715 + S * 0.715, 0.072 + C * 0.928 + S * 0.072],
    ],
    W = [0.213, 0.715, 0.072];
  const M = H.map((_, r) => [0, 1, 2].map((q) => con * (H[r][q] * sat + (1 - sat) * (W[0] * H[0][q] + W[1] * H[1][q] + W[2] * H[2][q])))),
    adj = d.hue || d.sat !== 100 || d.con !== 100 || d.bri,
    res = d.res;
  if (t || adj) {
    for (let y = 0, i = 0; y < size; y++)
      for (let q = 0; q < size; q++, i += 4) {
        let r = a[i],
          g = a[i + 1],
          b = a[i + 2];
        if (t) {
          const j = (y * step * R + q * step) * 3;
          let f = t,
            dr = res[j],
            dg = res[j + 1],
            db = res[j + 2];
          if (mask) {
            f *= 1 - mask[i] / 255;
            if (mask[i + 1] > 100) dr = dg = db = dr * 0.3 + dg * 0.59 + db * 0.11;
          }
          r += dr * f;
          g += dg * f;
          b += db * f;
        }
        if (adj) {
          const r0 = r,
            g0 = g,
            b0 = b;
          r = M[0][0] * r0 + M[0][1] * g0 + M[0][2] * b0 + off;
          g = M[1][0] * r0 + M[1][1] * g0 + M[1][2] * b0 + off;
          b = M[2][0] * r0 + M[2][1] * g0 + M[2][2] * b0 + off;
        }
        a[i] = r;
        a[i + 1] = g;
        a[i + 2] = b;
      }
    x.putImageData(img, 0, 0);
  }
  x.setTransform(k, 0, 0, k, 0, 0);
  x.globalAlpha = 1;
  if (d.pat) {
    x.globalAlpha = d.patOp / 100;
    x.fillStyle = patFill(x, d.pat, d.patCol, d.patSize / 100);
    x.fillRect(0, 0, R, R);
    x.globalAlpha = 1;
  }
  return c;
}

/* ---------- putting the paint on a box ---------- */
const BASE = {},
  EXTRA = {};
async function loadBase() {
  for (const k in DATA.X) EXTRA[k] = await load(DATA.X[k]);
  await Promise.all(
    KEYS.map(async (key) => {
      const [o, i, c] = await Promise.all([DATA.B[key].o, DATA.B[key].i, DATA.B[key].c].map(load)),
        clean = mk(512),
        x = ctxOf(clean, 1);
      x.drawImage(o, 0, 0, 512, 512);
      x.drawImage(c, 0, 128, 512, 128);
      const relief = mk(512),
        rx = ctxOf(relief),
        im = x.getImageData(0, 0, 512, 512),
        a = im.data,
        metal = METAL[key];
      const ref = [
        [150, 235],
        [15, 120],
        [270, 375],
      ].map(([t, b]) => {
        const v = [];
        for (let y = t; y < b; y += 3)
          for (let q = metal ? 164 : 146; q < (metal ? 240 : 240); q += 3) {
            const j = (y * 512 + q) * 4;
            v.push(a[j] + a[j + 1] + a[j + 2]);
          }
        v.sort((p, q) => p - q);
        return v[v.length >> 1] || 1;
      });
      for (let j = 0; j < a.length; j += 4) {
        const y = (j / 2048) | 0,
          r = ref[y < 128 ? 1 : y < 256 ? 0 : 2],
          v = 225 * ((a[j] + a[j + 1] + a[j + 2]) / r) ** 0.85;
        a[j] = a[j + 1] = a[j + 2] = v;
      }
      rx.putImageData(im, 0, 0);
      BASE[key] = { o, i, clean, relief, n: o.width };
    }),
  );
}
// The 6 faces in 256ths of the texture: middle, half size, corner radius, turn (so the picture stands upright in the game).
const FACES = [
  [...[32, 96, 160, 224].map((x) => [x, 95.5, 26, 24.5, 0, 0]), [96, 32, 25, 25, 0, Math.PI], [96, 160, 25, 25, 0, Math.PI]],
  [
    ...[37.3, 101.2, 165, 228.8].map((x) => [x, 101.5, 25.3, 25.3, 9, 0]),
    [101.2, 37.6, 25, 25, 10, -Math.PI / 2],
    [101.2, 165.4, 25, 25, 10, Math.PI / 2],
  ],
];
function drawIcons(x, key, k, size, outline, awning) {
  const B = BASE[key],
    metal = METAL[key];
  // the original icons from the game file, a little smaller when the awning hangs above them
  const s = awning ? 0.8 : 1,
    n = size * 1,
    ic = mk(size, size / 4),
    ix = ctxOf(ic);
  ix.imageSmoothingQuality = 'high';
  ix.scale(k, k);
  for (let i = 0; i < 4; i++) {
    const cx = FACES[metal][i][0],
      x0 = cx - 26,
      w = Math.min(52, 256 - x0),
      cy = metal ? 38 : 32,
      to = awning ? cy + (metal ? 4 : 4.6) : cy;
    ix.save();
    ix.translate(cx, to);
    ix.scale(s, s);
    ix.drawImage(B.i, x0 * 4, 0, w * 4, 256, -26, -cy, w, 64);
    ix.restore();
  }
  if (outline) {
    x.shadowColor = '#000';
    x.shadowBlur = (2.4 * k * outline) / 100;
    const t = Math.round(outline / 25) + 1;
    for (let i = 0; i < t; i++) x.drawImage(ic, 0, 64, 256, 64);
    x.shadowBlur = 0;
    x.shadowColor = 'transparent';
  }
  x.drawImage(ic, 0, 64, 256, 64);
}
function extras(x, metal, k, d) {
  if (d.awning) for (let i = -1; i < 5; i++) x.drawImage(EXTRA.awning, (metal ? 5.1 : 0) + i * 64, (metal ? 74.7 : 64.8) - 2, 64, 25);
  const stick = (im, f, w) => {
    x.save();
    x.translate(f[0], f[1]);
    x.rotate(f[5]);
    x.shadowColor = '#000b';
    x.shadowBlur = 2 * k;
    const h = (w * im.height) / im.width;
    x.drawImage(im, -w / 2, -h / 2, w, h);
    x.restore();
  };
  if (d.mask) stick(EXTRA.mask, FACES[metal][4], 54);
  if (d.logo) stick(EXTRA.logo, FACES[metal][5], 54);
}
let tr = (s) => s; // set by the language part at the end
const studio = { on: () => false, draw: null, clear() {}, keep() {}, restore: async () => false }; // filled in by the Gold Box editor
function compose(key, size) {
  return key === 'gold' && studio.on() ? studio.draw(size) : composeBase(key, size);
}
function composeBase(key, size) {
  const d = designOf(key),
    c = mk(size),
    x = ctxOf(c),
    B = BASE[key],
    metal = METAL[key],
    k = size / 256;
  x.imageSmoothingQuality = 'high';
  if (!d) {
    x.drawImage(studio.look?.(STD[key]) ?? B.o, 0, 0, size, size);
    return c;
  }
  if (d.full) {
    x.filter = `hue-rotate(${d.hue}deg) saturate(${d.sat}%) brightness(${100 + d.bri}%) contrast(${d.con}%)`;
    x.drawImage((d.skin && studio.look?.(d.skin)) || d.full, 0, 0, size, size);
    return c;
  }
  const paint = d.canvas ?? (d.canvas = renderPaint(d));
  x.drawImage(B.clean, 0, 0, size, size);
  x.scale(k, k);
  const picture = (face, whole) => {
    const [cx, cy, w, h, , turn] = face;
    x.save();
    x.translate(cx, cy);
    x.rotate(turn);
    const f = ((whole ? 64 : Math.max(w, h) * 2) * d.size) / 100,
      p = x.createPattern(paint, 'repeat');
    p.setTransform(new DOMMatrix().translate(-f / 2 + (d.ox / 100) * f, -f / 2 + (d.oy / 100) * f).scale(f / paint.width));
    x.fillStyle = p;
    x.fillRect(-41, -41, 82, 82);
    x.restore();
  };
  const shade = (s) => {
    x.globalCompositeOperation = 'multiply';
    x.globalAlpha = s;
    x.drawImage(B.relief, 0, 0, 256, 256);
    x.globalCompositeOperation = 'source-over';
    x.globalAlpha = 1;
  };
  if (d.frame !== 'orig') {
    if (d.frame === 'color') {
      if (metal) {
        x.globalCompositeOperation = 'color';
        x.fillStyle = d.frameCol;
        x.fillRect(0, 0, 256, 256);
        x.globalCompositeOperation = 'source-over';
      } else {
        x.fillStyle = d.frameCol;
        x.fillRect(0, 0, 256, 256);
        shade(1);
      }
    } else {
      FACES[metal].forEach((f, i) => {
        const cy = metal ? f[1] : Math.round(f[1] / 64 - 0.5) * 64 + 32,
          q = metal && i > 3 ? 40 : 32,
          r = metal ? (i > 3 ? 40 : 38) : 32;
        x.save();
        x.beginPath();
        x.rect(f[0] - q, cy - r, 2 * q, 2 * r);
        x.clip();
        picture(f, true);
        x.restore();
      });
      if (metal) {
        x.globalCompositeOperation = 'luminosity';
        x.globalAlpha = 0.55;
        x.drawImage(B.clean, 0, 0, 256, 256);
        x.globalAlpha = 1;
        x.globalCompositeOperation = 'source-over';
      } else shade(0.9);
    }
  }
  FACES[metal].forEach((f, i) => {
    const [cx, cy, w, h, r] = f;
    if (i > 3 && !d.lid) return;
    x.save();
    x.beginPath();
    r ? x.roundRect(cx - w, cy - h, 2 * w, 2 * h, r) : x.rect(cx - w, cy - h, 2 * w, 2 * h);
    x.clip();
    picture(f, d.frame === 'pic');
    if (!metal) shade(d.relief / 100);
    else if (i > 3) shade(d.relief / 160);
    x.strokeStyle = '#000';
    for (const [lw, al] of [
      [7, 0.1],
      [4, 0.16],
      [1.6, 0.4],
    ]) {
      x.globalAlpha = al;
      x.lineWidth = lw;
      x.beginPath();
      r ? x.roundRect(cx - w, cy - h, 2 * w, 2 * h, r) : x.rect(cx - w, cy - h, 2 * w, 2 * h);
      x.stroke();
    }
    x.restore();
  });
  if (d.icons) drawIcons(x, key, k, size, d.outline, d.awning);
  extras(x, metal, k, d);
  return c;
}

/* ---------- small drawing helpers and the icons for your own layers ---------- */
const mix = (a, b, t) => {
    const p = rgb(a),
      q = rgb(b);
    return hex(p.map((v, i) => v + (q[i] - v) * t));
  },
  light = (c, t = 0.4) => mix(c, '#ffffff', t),
  dark = (c, t = 0.4) => mix(c, '#000000', t);
const lin = (x, c, y0 = -1, y1 = 1) => {
  const g = x.createLinearGradient(0, y0, 0, y1);
  c.forEach((q, i) => g.addColorStop(i / (c.length - 1), q));
  return g;
};
function shp(x, d, c, lw = 0.09, y0 = -1, y1 = 1) {
  const p = d instanceof Path2D ? d : new Path2D(d);
  x.fillStyle = lin(x, [light(c, 0.42), c, dark(c, 0.32)], y0, y1);
  x.fill(p, 'evenodd');
  if (lw) {
    x.lineWidth = lw;
    x.strokeStyle = dark(c, 0.68);
    x.lineJoin = 'round';
    x.stroke(p);
  }
  return p;
}
const circ = (cx, cy, r, ry = r) => {
  const p = new Path2D();
  p.ellipse(cx, cy, r, ry, 0, 0, 7);
  return p;
};
const pol = (n, f) => {
  const p = new Path2D();
  for (let i = 0; i < n; i++) p.lineTo(...f(i));
  p.closePath();
  return p;
};
const dot = (x, c, cx, cy, r, ry) => {
  x.fillStyle = c;
  x.fill(circ(cx, cy, r, ry));
};
const line = (x, c, w, d) => {
  x.strokeStyle = c;
  x.lineWidth = w;
  x.lineCap = 'round';
  x.stroke(new Path2D(d));
};
const FONT = '"Arial Rounded MT Bold","Arial Black","Segoe UI Black",Arial,sans-serif';
const ICON = {
  gem(x, c) {
    shp(x, 'M-.6 -.72H.6L1 -.22L0 .9L-1 -.22Z', c);
    x.fillStyle = '#ffffff70';
    x.fill(new Path2D('M-.6 -.72L-.3 -.22L0 -.72ZM.6 -.72L.3 -.22L0 -.72ZM-.3 -.22H.3L0 .9Z'));
    line(x, dark(c, 0.55), 0.05, 'M-1 -.22H1M-.6 -.72L-.3 -.22L0 -.72L.3 -.22L.6 -.72M-.3 -.22L0 .9L.3 -.22');
  },
  heart(x, c) {
    shp(x, 'M0 .88C-1.25 .05 -1.05 -.8 -.5 -.8C-.2 -.8 0 -.55 0 -.4C0 -.55 .2 -.8 .5 -.8C1.05 -.8 1.25 .05 0 .88Z', c);
    line(x, '#ffffffb0', 0.11, 'M-.68 -.32C-.68 -.5 -.55 -.58 -.44 -.58');
  },
  butterfly(x, c) {
    shp(
      x,
      'M0 -.1C-.3 -1 -1.1 -.95 -.95 -.25C-.9 .05 -.6 .15 -.45 .15C-.9 .3 -.7 .95 -.3 .8C-.1 .7 0 .4 0 .2C0 .4 .1 .7 .3 .8C.7 .95 .9 .3 .45 .15C.6 .15 .9 .05 .95 -.25C1.1 -.95 .3 -1 0 -.1Z',
      c,
    );
    for (const s of [-1, 1]) {
      dot(x, '#ffffffa0', 0.6 * s, -0.4, 0.16);
      dot(x, '#ffffffa0', 0.4 * s, 0.48, 0.1);
    }
    dot(x, dark(c, 0.7), 0, 0.12, 0.09, 0.42);
    line(x, dark(c, 0.7), 0.05, 'M0 -.25C-.05 -.6 -.2 -.75 -.3 -.78M0 -.25C.05 -.6 .2 -.75 .3 -.78');
  },
  question(x, c) {
    shp(x, 'M-.55 -.35C-.6 -1.05 .65 -1.1 .62 -.3C.6 .1 .2 .1 .2 .42H-.18C-.2 -.05 .2 -.08 .22 -.32C.22 -.6 -.18 -.55 -.17 -.3Z', c);
    shp(x, circ(0, 0.72, 0.22), c, 0.08, 0.5, 0.95);
  },
  star(x, c) {
    const P = (i) => {
      const a = (i * Math.PI) / 5 - Math.PI / 2,
        r = i % 2 ? 0.42 : 1;
      return [r * Math.cos(a), r * Math.sin(a) + 0.06];
    };
    shp(x, pol(10, P), light(c, 0.12));
    for (let i = 0; i < 10; i++) {
      x.beginPath();
      x.moveTo(0, 0.06);
      x.lineTo(...P(i));
      x.lineTo(...P(i + 1));
      x.fillStyle = i % 2 ? '#00000016' : '#ffffff58';
      x.fill();
    }
  },
  slice(x, c) {
    shp(x, 'M-.95 -.1L.5 -.62L.95 -.3V.62L-.95 .85Z', '#5a2c1a');
    x.fillStyle = '#fff3dc';
    x.fill(new Path2D('M-.92 .2L.92 .02V.2L-.92 .4Z'));
    shp(x, 'M-.95 -.1L.5 -.62L.95 -.3V-.12L.6 .04L.4 -.1L.1 .1L-.15 0L-.5 .22L-.7 .06L-.95 .2Z', c, 0.06);
    shp(x, circ(0.25, -0.6, 0.2), '#d9163a', 0.06, -0.8, -0.4);
    line(x, '#3f8b2d', 0.06, 'M.27 -.78C.3 -.95 .42 -1 .5 -1');
  },
  pumpkin(x, c, face = 1) {
    for (const [a, w] of [
      [-0.55, 0.42],
      [0.55, 0.42],
      [-0.28, 0.42],
      [0.28, 0.42],
      [0, 0.38],
    ])
      shp(x, circ(a, 0.12, w, 0.68), c, 0.06, -0.6, 0.85);
    shp(x, 'M-.12 -.5C-.1 -.75 -.02 -.9 .22 -.98L.3 -.82C.16 -.76 .14 -.65 .16 -.5Z', '#4e7a28', 0.06);
    if (face) {
      x.shadowColor = '#ff9000';
      x.shadowBlur = 6;
      x.fillStyle = '#ffe45c';
      x.fill(
        new Path2D(
          'M-.62 -.1L-.14 .12L-.55 .2ZM.62 -.1L.14 .12L.55 .2ZM-.68 .34L-.45 .44L-.3 .36L-.1 .48L.1 .48L.3 .36L.45 .44L.68 .34C.55 .72 -.55 .72 -.68 .34Z',
        ),
      );
      x.shadowBlur = 0;
    }
  },
  tree(x) {
    shp(x, 'M-.14 .6H.14V.95H-.14Z', '#7a4a22', 0.06);
    for (const [y, w, h] of [
      [0.68, 0.82, 0.75],
      [0.25, 0.64, 0.7],
      [-0.15, 0.46, 0.62],
    ])
      shp(x, `M0 ${y - h}L${w} ${y}C${w * 0.5} ${y + 0.1} ${-w * 0.5} ${y + 0.1} ${-w} ${y}Z`, '#1f9a45', 0.06, y - h, y);
    [
      ['#ff3b4e', -0.35, 0.5],
      ['#ffd21f', 0.3, 0.55],
      ['#4cc4ff', 0.05, 0.2],
      ['#ff3b4e', 0.25, -0.02],
      ['#ffd21f', -0.15, -0.25],
    ].forEach(([c, a, b]) => dot(x, c, a, b, 0.09));
    x.save();
    x.translate(0, -0.8);
    x.scale(0.24, 0.24);
    ICON.star(x, '#ffc71f');
    x.restore();
  },
  flower(x, c) {
    line(x, '#2f8f3a', 0.1, 'M0 .3C.05 .6 0 .8 -.05 1');
    shp(x, 'M0 .75C.3 .4 .6 .45 .75 .5C.6 .8 .3 .85 0 .75Z', '#37a545', 0.05);
    for (let i = 0; i < 6; i++) {
      x.save();
      x.translate(0, -0.2);
      x.rotate((i * Math.PI) / 3);
      shp(x, circ(0, -0.45, 0.27, 0.34), c, 0.06, -0.8, -0.1);
      x.restore();
    }
    shp(x, circ(0, -0.2, 0.23), '#ffc928', 0.06, -0.45, 0.05);
  },
  clown(x, c) {
    for (const s of [-1, 1])
      for (const [a, b] of [
        [0.72, -0.15],
        [0.85, 0.15],
        [0.68, 0.4],
      ])
        shp(x, circ(a * s, b, 0.27), c, 0.06);
    shp(x, circ(0, 0.1, 0.7, 0.76), '#ffe3cf', 0.07);
    shp(x, 'M-.42 -.5L0 -1.05L.42 -.5C.2 -.38 -.2 -.38 -.42 -.5Z', '#2b7de0', 0.06);
    dot(x, '#ffd21f', 0, -1, 0.11);
    for (const s of [-1, 1]) {
      dot(x, '#fff', 0.28 * s, -0.08, 0.19, 0.24);
      dot(x, '#23314a', 0.25 * s, -0.04, 0.09, 0.12);
      line(x, c, 0.07, `M${0.12 * s} -.38C${0.2 * s} -.48 ${0.35 * s} -.46 ${0.42 * s} -.36`);
    }
    shp(x, 'M-.45 .38C-.2 .5 .2 .5 .45 .38C.4 .85 -.4 .85 -.45 .38Z', '#d81e3f', 0.06);
    x.fillStyle = '#fff';
    x.fill(new Path2D('M-.33 .45C-.15 .52 .15 .52 .33 .45L.28 .56C.1 .6 -.1 .6 -.28 .56Z'));
    shp(x, circ(0, 0.2, 0.17), '#f01f3a', 0.05, 0, 0.4);
  },
  cake(x, c) {
    shp(x, 'M-.85 .25H.85V.85H-.85Z', c);
    shp(x, 'M-.6 -.25H.6V.25H-.6Z', '#fff0d8', 0.07);
    x.fillStyle = '#ff6f9c';
    x.fill(new Path2D('M-.85 .25H.85V.4C.7 .58 .55 .58 .42 .4C.28 .58 .14 .58 0 .4C-.14 .58 -.28 .58 -.42 .4C-.55 .58 -.7 .58 -.85 .4Z'));
    x.fill(new Path2D('M-.6 -.25H.6V-.12C.45 .04 .3 .04 .2 -.12C.1 .04 -.1 .04 -.2 -.12C-.3 .04 -.45 .04 -.6 -.12Z'));
    for (const [a, q] of [
      [-0.36, '#39a7ff'],
      [0, '#3dc25a'],
      [0.36, '#8f5cff'],
    ]) {
      x.fillStyle = q;
      x.fillRect(a - 0.06, -0.62, 0.12, 0.37);
      shp(x, `M${a} -1C${a + 0.16} -.8 ${a + 0.1} -.65 ${a} -.65C${a - 0.1} -.65 ${a - 0.16} -.8 ${a} -1Z`, '#ffb11a', 0.04);
    }
  },
  bow(x, c) {
    for (const s of [-1, 1]) {
      shp(x, `M0 0C${0.3 * s} -.75 ${1.05 * s} -.7 ${0.95 * s} -.1C${0.9 * s} .3 ${0.35 * s} .25 0 0Z`, c, 0.07, -0.7, 0.3);
      shp(x, `M0 0L${0.62 * s} .85L${0.34 * s} .75L${0.2 * s} .95Z`, c, 0.06, 0, 1);
    }
    shp(x, circ(0, 0, 0.2), c, 0.07, -0.2, 0.2);
  },
  gift(x, c, r = '#ffc928') {
    shp(x, 'M-.72 -.12H.72V.9H-.72Z', c);
    shp(x, 'M-.85 -.38H.85V-.06H-.85Z', c, 0.08, -0.4, 0);
    x.fillStyle = r;
    x.fillRect(-0.14, -0.38, 0.28, 1.28);
    x.save();
    x.translate(0, -0.42);
    x.scale(0.55, 0.55);
    ICON.bow(x, r);
    x.restore();
  },
  planet(x) {
    shp(x, circ(0, 0, 0.68), '#2a86e0');
    x.save();
    x.clip(circ(0, 0, 0.65));
    x.fillStyle = '#4fbf5a';
    x.fill(
      new Path2D(
        'M-.6 -.4C-.3 -.7 0 -.6 0 -.35C0 -.1 -.35 0 -.3 .25C-.5 .15 -.7 0 -.6 -.4ZM.2 .05C.5 -.1 .75 .1 .6 .4C.4 .7 .15 .6 .2 .35Z',
      ),
    );
    x.fillStyle = '#ffffff50';
    x.fill(circ(-0.25, -0.3, 0.35, 0.25));
    x.restore();
    x.save();
    x.rotate(-0.35);
    x.lineWidth = 0.1;
    x.strokeStyle = '#ffd86b';
    x.beginPath();
    x.ellipse(0, 0.02, 1, 0.26, 0, -0.35, 3.5);
    x.stroke();
    x.restore();
  },
  sun(x, c) {
    for (let i = 0; i < 12; i++) {
      x.save();
      x.rotate((i * Math.PI) / 6);
      shp(x, 'M-.13 -.58L0 -1L.13 -.58Z', c, 0.05);
      x.restore();
    }
    shp(x, circ(0, 0, 0.55), c);
    dot(x, '#ffffff80', -0.18, -0.2, 0.17, 0.12);
  },
  tank(x, c) {
    shp(x, 'M.15 -.42L1 -.62L1.03 -.46L.2 -.2Z', c, 0.06);
    shp(x, 'M-.5 -.55H.12L.32 -.15H-.62Z', c, 0.07, -0.6, 0);
    shp(x, 'M-.95 -.12H.8L.95 .22H-.85Z', c, 0.07, -0.2, 0.3);
    shp(x, 'M-.8 .2H.82C1.08 .2 1.02 .68 .72 .68H-.68C-1 .68 -1.05 .2 -.8 .2Z', dark(c, 0.5), 0.06);
    for (const a of [-0.62, -0.22, 0.2, 0.6]) shp(x, circ(a, 0.44, 0.17), c, 0.05, 0.2, 0.7);
  },
  egg(x, c, s = ['#ffd54a', '#ff7a3d', '#7ac143']) {
    const e = shp(x, 'M0 -.98C.5 -.98 .78 -.2 .78 .22C.78 .7 .45 .98 0 .98C-.45 .98 -.78 .7 -.78 .22C-.78 -.2 -.5 -.98 0 -.98Z', c);
    x.save();
    x.clip(e);
    s.forEach((q, i) => {
      const y = -0.42 + i * 0.42;
      line(x, q, 0.2, `M-1 ${y}L-.66 ${y + 0.16}L-.33 ${y}L0 ${y + 0.16}L.33 ${y}L.66 ${y + 0.16}L1 ${y}`);
    });
    x.restore();
    line(x, '#ffffff90', 0.1, 'M-.42 -.3C-.38 -.55 -.28 -.7 -.2 -.76');
  },
  lantern(x, c) {
    line(x, '#ffcf4a', 0.07, 'M0 -1V-.7M0 .66V.98M-.12 .7V.92M.12 .7V.92');
    for (const w of [0.92, 0.6, 0.26]) shp(x, circ(0, 0, w, 0.6), c, 0.05, -0.6, 0.6);
    shp(x, 'M-.38 -.7H.38V-.5H-.38ZM-.38 .5H.38V.7H-.38Z', '#ffcf4a', 0.05);
  },
  clover(x, c) {
    line(x, dark(c, 0.25), 0.14, 'M0 .1C.05 .5 .2 .75 .35 .95');
    for (const a of [-2.1, 0, 2.1]) {
      x.save();
      x.translate(0, -0.08);
      x.rotate(a);
      x.translate(0, -0.43);
      x.scale(0.5, 0.52);
      shp(x, 'M0 .88C-1.25 .05 -1.05 -.8 -.5 -.8C-.2 -.8 0 -.55 0 -.4C0 -.55 .2 -.8 .5 -.8C1.05 -.8 1.25 .05 0 .88Z', c, 0.12);
      x.restore();
    }
  },
  lolly(x, c) {
    line(x, '#5b4a63', 0.2, 'M.25 .3L.62 .98');
    line(x, '#fff', 0.12, 'M.25 .3L.62 .98');
    shp(x, circ(-0.1, -0.25, 0.7), '#ffffff');
    for (let i = 0; i < 6; i++) {
      x.save();
      x.translate(-0.1, -0.25);
      x.rotate((i * Math.PI) / 3);
      x.fillStyle = c;
      x.fill(new Path2D('M0 0C.1 -.3 .4 -.4 .36 -.57A.67 .67 0 0 0 .02 -.67C.05 -.4 -.12 -.25 0 0Z'));
      x.restore();
    }
  },
  fuel(x, c) {
    shp(x, 'M-.62 -.55H.3L.62 -.25V.9H-.62Z', c);
    shp(x, 'M-.42 -.88H.12V-.55H0V-.72H-.3V-.55H-.42Z', c, 0.06);
    x.fillStyle = '#fff';
    x.fill(new Path2D('M.12 -.3L-.35 .32H-.05L-.15 .75L.36 .1H.05Z'));
  },
  skull(x, c) {
    shp(
      x,
      'M0 -.92C.6 -.92 .85 -.5 .82 -.1C.8 .2 .6 .3 .52 .38V.78C.4 .92 -.4 .92 -.52 .78V.38C-.6 .3 -.8 .2 -.82 -.1C-.85 -.5 -.6 -.92 0 -.92Z',
      c,
    );
    const d = dark(c, 0.8);
    for (const s of [-1, 1]) dot(x, d, 0.34 * s, -0.1, 0.22, 0.25);
    x.fillStyle = d;
    x.fill(new Path2D('M0 .12L.12 .35H-.12Z'));
    line(x, d, 0.06, 'M-.22 .58V.8M0 .58V.82M.22 .58V.8');
    for (const s of [-1, 1]) dot(x, '#ffcf3b', 0.34 * s, -0.1, 0.08);
  },
  ginger(x) {
    const c = '#c57a35';
    shp(
      x,
      'M0 -.95C.35 -.95 .45 -.6 .3 -.36H.75C1 -.34 .98 .02 .75 .02H.36V.3L.55 .75C.58 1 .22 1.02 .15 .82L0 .5L-.15 .82C-.22 1.02 -.58 1 -.55 .75L-.36 .3V.02H-.75C-.98 .02 -1 -.34 -.75 -.36H-.3C-.45 -.6 -.35 -.95 0 -.95Z',
      c,
    );
    for (const s of [-1, 1]) {
      dot(x, '#3b1d0b', 0.12 * s, -0.68, 0.05);
      line(x, '#fff', 0.05, `M${0.66 * s} -.3V-.04M${0.24 * s} .66L${0.46 * s} .58`);
    }
    line(x, '#fff', 0.05, 'M-.13 -.52C-.05 -.44 .05 -.44 .13 -.52');
    dot(x, '#e8263f', 0, -0.2, 0.07);
    dot(x, '#3ac35c', 0, 0.04, 0.07);
  },
  apple(x, c) {
    shp(
      x,
      'M0 -.42C.25 -.7 .9 -.65 .88 .05C.86 .65 .5 1 .22 .92C.08 .88 -.08 .88 -.22 .92C-.5 1 -.86 .65 -.88 .05C-.9 -.65 -.25 -.7 0 -.42Z',
      c,
    );
    line(x, '#5b3a1c', 0.1, 'M0 -.42C0 -.65 .02 -.8 .1 -.95');
    shp(x, 'M.08 -.68C.25 -1.02 .6 -1.02 .8 -.9C.65 -.62 .35 -.52 .08 -.68Z', '#4da635', 0.05);
    line(x, '#ffffffa0', 0.12, 'M-.58 -.02C-.6 -.2 -.5 -.34 -.4 -.38');
  },
  gear(x, c) {
    const p = pol(48, (i) => {
      const a = (i * Math.PI) / 24,
        r = i % 6 < 3 ? 0.98 : 0.74;
      return [r * Math.cos(a), r * Math.sin(a)];
    });
    p.addPath(circ(0, 0, 0.28));
    shp(x, p, c, 0.07);
    shp(
      x,
      (() => {
        const q = circ(0, 0, 0.55);
        q.addPath(circ(0, 0, 0.28));
        return q;
      })(),
      light(c, 0.2),
      0.05,
    );
  },
  sputnik(x) {
    line(x, '#cfd9e2', 0.06, 'M.2 -.1L1 -.95M.3 .05L1 .1M.05 .3L.25 1M.2 .2L.95 .8');
    shp(x, circ(-0.25, 0.02, 0.58), '#8fa9bd');
    line(x, '#4d6373', 0.05, 'M-.8 .1C-.5 .25 0 .25 .3 .1');
    dot(x, '#ffffff90', -0.45, -0.2, 0.17, 0.13);
    x.save();
    x.translate(-0.25, -0.03);
    x.scale(0.2, 0.2);
    ICON.star(x, '#e5243b');
    x.restore();
  },
  ufo(x) {
    x.fillStyle = lin(x, ['#9dffb900', '#9dffb9b0'].reverse(), 0.15, 1);
    x.fill(new Path2D('M-.3 .1H.3L.62 1H-.62Z'));
    shp(x, 'M-.45 -.18C-.45 -.85 .45 -.85 .45 -.18Z', '#7fe3ff', 0.06);
    shp(x, circ(0, -0.05, 1, 0.3), '#8b98a6');
    for (const a of [-0.65, -0.22, 0.22, 0.65]) dot(x, '#ffe45c', a, 0, 0.09);
  },
  snowflake(x, c) {
    for (let i = 0; i < 6; i++) {
      x.save();
      x.rotate((i * Math.PI) / 3);
      line(x, dark(c, 0.55), 0.24, 'M0 0V-.9M0 -.55L.25 -.78M0 -.55L-.25 -.78');
      x.restore();
    }
    for (let i = 0; i < 6; i++) {
      x.save();
      x.rotate((i * Math.PI) / 3);
      line(x, c, 0.13, 'M0 0V-.9M0 -.55L.25 -.78M0 -.55L-.25 -.78');
      x.restore();
    }
  },
  clapper(x) {
    shp(x, 'M-.85 -.2H.85V.8H-.85Z', '#3a3f45');
    x.save();
    x.translate(-0.85, -0.25);
    x.rotate(-0.24);
    shp(x, 'M0 -.32H1.7V0H0Z', '#f2f2f2', 0.06);
    x.fillStyle = '#23272b';
    for (let i = 0; i < 4; i++) x.fill(new Path2D(`M${0.1 + i * 0.42} 0L${0.3 + i * 0.42} -.32H${0.5 + i * 0.42}L${0.3 + i * 0.42} 0Z`));
    x.restore();
    x.fillStyle = '#ffc928';
    x.fill(new Path2D('M-.25 .05L.4 .32L-.25 .6Z'));
  },
  moon(x, c) {
    shp(
      x,
      'M.25 -.92C-.55 -.95 -.95 -.4 -.92 .1C-.88 .7 -.3 1.02 .3 .9C.6 .84 .8 .65 .9 .45C.2 .7 -.35 .3 -.35 -.2C-.35 -.5 -.15 -.8 .25 -.92Z',
      c,
    );
    for (const [a, b, r] of [
      [-0.6, 0, 0.12],
      [-0.45, 0.45, 0.09],
      [0, 0.68, 0.1],
    ])
      dot(x, '#00000028', a, b, r);
    for (const [a, b] of [
      [0.35, -0.35],
      [0.65, 0.05],
    ]) {
      x.save();
      x.translate(a, b);
      x.scale(0.17, 0.17);
      ICON.star(x, '#ffe27a');
      x.restore();
    }
  },
  pad(x, c) {
    shp(x, 'M-.6 -.45H.6C1 -.45 1.1 .4 .95 .62C.8 .85 .6 .7 .4 .35H-.4C-.6 .7 -.8 .85 -.95 .62C-1.1 .4 -1 -.45 -.6 -.45Z', c);
    x.fillStyle = '#fff';
    x.fill(new Path2D('M-.62 -.25H-.44V-.09H-.28V.09H-.44V.25H-.62V.09H-.78V-.09H-.62Z'));
    [
      ['#ff4d5e', 0.5, -0.2],
      ['#ffd21f', 0.68, 0],
      ['#3ee07a', 0.5, 0.2],
      ['#4cc4ff', 0.32, 0],
    ].forEach(([q, a, b]) => dot(x, q, a, b, 0.1));
  },
  core(x, c) {
    const h = (r) => pol(6, (i) => [r * Math.sin((i * Math.PI) / 3), r * Math.cos((i * Math.PI) / 3)]);
    shp(x, h(1), '#c98420');
    x.shadowColor = c;
    x.shadowBlur = 14;
    shp(x, h(0.62), c, 0.06, -0.7, 0.7);
    x.shadowBlur = 0;
    x.fillStyle = '#ffffffc0';
    x.fill(new Path2D('M.12 -.42L-.3 .1H-.02L-.12 .45L.32 -.08H.04Z'));
  },
  medal(x, c) {
    for (const [a, q] of [
      [-1, '#e5243b'],
      [1, '#c01530'],
    ]) {
      x.fillStyle = q;
      x.fill(new Path2D(`M${0.05 * a} -.95H${0.6 * a}L${0.25 * a} -.05H${-0.08 * a}Z`));
    }
    shp(x, circ(0, 0.35, 0.58), c);
    x.save();
    x.translate(0, 0.33);
    x.scale(0.38, 0.38);
    ICON.star(x, light(c, 0.35));
    x.restore();
  },
  cup(x, c) {
    line(x, dark(c, 0.3), 0.13, 'M-.5 -.6C-1.05 -.65 -.95 .05 -.38 0M.5 -.6C1.05 -.65 .95 .05 .38 0');
    shp(x, 'M-.58 -.85H.58C.58 -.1 .4 .2 .13 .28V.55H.4V.85H-.4V.55H-.13V.28C-.4 .2 -.58 -.1 -.58 -.85Z', c);
    x.save();
    x.translate(0, -0.35);
    x.scale(0.28, 0.28);
    ICON.star(x, '#fff0b0');
    x.restore();
  },
  percent(x, c) {
    shp(x, 'M-1 .1L-.1 -.85H.75C.9 -.85 .95 -.8 .95 -.65V.15L.05 1Z', c);
    dot(x, '#fff', 0.62, -0.52, 0.12);
    line(x, '#fff', 0.13, 'M-.22 .42L.3 -.22');
    for (const [a, b] of [
      [-0.2, -0.05],
      [0.28, 0.28],
    ]) {
      x.lineWidth = 0.1;
      x.strokeStyle = '#fff';
      x.stroke(circ(a, b, 0.13));
    }
  },
  mask(x) {
    x.drawImage(EXTRA.mask, 10, 30, 236, 170, -1.25, -0.9, 2.5, 1.8);
  },
  chest(x) {
    x.drawImage(BASE.container.i, 317, 82, 178, 132, -1, -0.74, 2, 1.48);
  },
};
const fillAll = (x, c) => {
  x.fillStyle = c;
  x.fillRect(-32, -32, 64, 64);
};
const spread = (seed, n, f) => {
  let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) f(r() * 54 - 27, r() * 54 - 27, r, i);
};
const glow = (x, a, b, r = 34) => {
  const g = x.createRadialGradient(0, -2, 2, 0, 0, r);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  x.fillStyle = g;
  x.fillRect(-32, -32, 64, 64);
};
function gemAt(x, cx, cy, c, r = 9.4) {
  x.save();
  x.translate(cx, cy);
  x.scale(r, r);
  const o = 'M-.45 -1H.45L1 -.45V.45L.45 1H-.45L-1 .45V-.45Z';
  x.fillStyle = dark(c, 0.55);
  x.fill(new Path2D(o));
  x.scale(0.88, 0.88);
  x.fillStyle = c;
  x.fill(new Path2D(o));
  for (const [p, q] of [
    ['M-.45 -1H.45L.25 -.5H-.25Z', '#ffffff99'],
    ['M-1 -.45L-.45 -1L-.25 -.5L-.5 -.25Z', '#ffffff66'],
    ['M.45 -1L1 -.45L.5 -.25L.25 -.5Z', '#ffffff30'],
    ['M-1 -.45L-.5 -.25V.25L-1 .45Z', '#ffffff20'],
    ['M1 -.45V.45L.5 .25V-.25Z', '#00000030'],
    ['M-.45 1H.45L.25 .5H-.25Z', '#00000050'],
    ['M1 .45L.45 1L.25 .5L.5 .25Z', '#00000048'],
    ['M-1 .45L-.45 1L-.25 .5L-.5 .25Z', '#00000028'],
  ]) {
    x.fillStyle = q;
    x.fill(new Path2D(p));
  }
  x.fillStyle = '#ffffffc0';
  x.fill(circ(-0.12, -0.16, 0.14, 0.09));
  x.restore();
}

/* ---------- 3D ---------- */
const glc = $('gl'),
  gl = glc.getContext('webgl', { antialias: true, alpha: true, preserveDrawingBuffer: true }),
  cam = { yaw: -0.6, pitch: 0.45, zoom: 1 },
  TEX = {};
let prog,
  MESH,
  hits = [];
function initGL() {
  if (!gl) return;
  const sh = (t, s) => {
    const o = gl.createShader(t);
    gl.shaderSource(o, s);
    gl.compileShader(o);
    return o;
  };
  prog = gl.createProgram();
  gl.attachShader(
    prog,
    sh(
      gl.VERTEX_SHADER,
      'attribute vec3 p,n;attribute vec2 t;uniform mat3 r;uniform vec2 s;varying vec2 v;varying vec3 m;void main(){vec3 q=r*p;v=t;m=r*n;float w=6.-q.z;gl_Position=vec4(q.x*s.x,q.y*s.y,(-q.z*.3)*w*.5,w);}',
    ),
  );
  gl.attachShader(
    prog,
    sh(
      gl.FRAGMENT_SHADER,
      'precision mediump float;uniform sampler2D x;varying vec2 v;varying vec3 m;void main(){vec3 N=normalize(m),L=normalize(vec3(-.35,.6,.75));float y=max(dot(N,L),0.),l=.79+.05*N.y+.25*y,h=pow(max(dot(N,normalize(L+vec3(0.,0.,1.))),0.),26.),e=pow(1.-abs(N.z),3.);vec3 c=texture2D(x,v).rgb;gl_FragColor=vec4(c*l+(.1*h+.05*e)*(c+.15),1.);}',
    ),
  );
  ['p', 'n', 't'].forEach((a, i) => gl.bindAttribLocation(prog, i, a));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  MESH = [MODELS.crate, MODELS.beveled].map((faces) => {
    const o = [];
    for (const f of faces) {
      const P = f.map((v) => [v[0] / 75, v[2] / 75, -v[1] / 75]),
        e = (a, b) => P[a].map((q, i) => q - P[b][i]),
        [a, b] = [e(1, 0), e(2, 0)];
      let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const l = Math.hypot(...n),
        out = n[0] * P[0][0] + n[1] * P[0][1] + n[2] * P[0][2] > 0;
      n = n.map((q) => (q / l) * (out ? 1 : -1));
      for (let i = 1; i < f.length - 1; i++) for (const j of out ? [0, i, i + 1] : [0, i + 1, i]) o.push(...P[j], ...n, f[j][3], f[j][4]);
    }
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(o), gl.STATIC_DRAW);
    return { buf, n: o.length / 8 };
  });
}
function upload(key, c) {
  if (!gl) return;
  const t = (TEX[key] ??= gl.createTexture());
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const e = gl.getExtension('EXT_texture_filter_anisotropic');
  if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8);
}
function draw3D() {
  if (gl && !MESH) return; // still loading
  if (!gl) {
    $('tip').textContent = 'This browser cannot show 3D. You can still edit the paint and download the boxes.';
    return;
  }
  const r = $('stage').getBoundingClientRect(),
    dpr = Math.min(2, devicePixelRatio || 1),
    W = Math.round(r.width * dpr),
    H = Math.round(r.height * dpr);
  if (glc.width !== W || glc.height !== H) {
    glc.width = W;
    glc.height = H;
  }
  gl.disable(gl.SCISSOR_TEST);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.SCISSOR_TEST);
  const list = cur === 'all' ? KEYS : [cur],
    foot = 50 * dpr;
  let cols = 1,
    bs = 0;
  for (let q = 1; q <= list.length; q++) {
    const s = Math.min(W / q, (H - foot) / Math.ceil(list.length / q));
    if (s > bs) {
      bs = s;
      cols = q;
    }
  }
  const rows = Math.ceil(list.length / cols),
    cw = W / cols,
    ch = (H - foot) / rows,
    [cy, sy, cp, sp] = [Math.cos(cam.yaw), Math.sin(cam.yaw), Math.cos(cam.pitch), Math.sin(cam.pitch)],
    z = Math.min(cw, ch) * 2.45 * cam.zoom * (cur === 'all' ? 0.95 : 1);
  gl.uniformMatrix3fv(gl.getUniformLocation(prog, 'r'), false, [cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy]);
  $('labels').textContent = '';
  hits = [];
  list.forEach((key, i) => {
    const cx = i % cols,
      ry = (i / cols) | 0,
      x = cx * cw,
      y = H - (ry + 1) * ch;
    gl.viewport(x, y, cw, ch);
    gl.scissor(x, y, cw, ch);
    gl.uniform2f(gl.getUniformLocation(prog, 's'), z / cw, z / ch);
    const m = meshOf(hashOf(key));
    gl.bindBuffer(gl.ARRAY_BUFFER, m.buf);
    [
      [0, 3, 0],
      [1, 3, 12],
      [2, 2, 24],
    ].forEach(([l, n, o]) => {
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, n, gl.FLOAT, false, 32, o);
    });
    gl.bindTexture(gl.TEXTURE_2D, TEX[key]);
    gl.drawArrays(gl.TRIANGLES, 0, m.n);
    hits.push([x / dpr, (ry * ch) / dpr, cw / dpr, ch / dpr, key]);
    if (cur === 'all') {
      const s = document.createElement('span');
      s.textContent = NAME[key];
      s.style.left = (x + cw / 2) / dpr + 'px';
      s.style.top = ((ry + 1) * ch) / dpr - 20 + 'px';
      $('labels').append(s);
    }
  });
}

/* ---------- refresh ---------- */
let queued = false,
  quick = false;
function refresh(fast) {
  quick = !!fast;
  for (const d of [D()]) if (d && !d.full) d.dirty = true;
  if (!queued) {
    queued = true;
    requestAnimationFrame(paintAll);
  }
}
function paintAll() {
  queued = false;
  const d = D();
  if (d && !d.full && (d.dirty || !d.canvas)) {
    d.canvas = renderPaint(d, quick ? 512 : R);
    d.small = quick;
    d.dirty = quick;
  }
  if (view === 'boxes') {
    const list = cur === 'all' ? KEYS : [cur];
    for (const k of list) {
      const q = designOf(k);
      if (q && !q.full && (!q.canvas || (q.small && !quick))) {
        q.canvas = renderPaint(q);
        q.small = false;
      }
      upload(k, compose(k, quick && cur === 'all' ? 256 : cur === 'all' ? 512 : 1024));
    }
    draw3D();
  } else if (view !== 'gold') drawEd();
}

/* ---------- editor ---------- */
const edc = $('ed'),
  vw = { z: 1, x: 0, y: 0 };
let drag = null;
const frameEd = () => {
  const r = $('stage').getBoundingClientRect(),
    s = (Math.min(r.width - 40, r.height - 76) / R) * vw.z;
  return { r, s, x: (r.width - R * s) / 2 + vw.x, y: (r.height - 26 - R * s) / 2 + vw.y };
};
const picked = () => D()?.shapes.filter((s) => sel.has(s.id)) ?? [];
function drawEd() {
  const d = D(),
    f = frameEd(),
    dpr = Math.min(2, devicePixelRatio || 1);
  edc.width = f.r.width * dpr;
  edc.height = f.r.height * dpr;
  const x = ctxOf(edc);
  x.scale(dpr, dpr);
  if (!d?.canvas) return;
  x.imageSmoothingQuality = 'high';
  x.drawImage(d.canvas, f.x, f.y, R * f.s, R * f.s);
  if (view !== 'edit') return;
  x.save();
  x.translate(f.x, f.y);
  x.scale(f.s, f.s);
  for (const s of picked()) {
    const p = pathOf(s);
    x.lineWidth = 4 / f.s;
    x.strokeStyle = '#000';
    x.stroke(p);
    x.lineWidth = 2 / f.s;
    x.strokeStyle = '#fff';
    x.stroke(p);
  }
  x.restore();
  const h = handles();
  if (h) {
    x.lineWidth = 2;
    for (const [n, px, py] of h) {
      x.beginPath();
      n === 'rot' ? x.arc(px, py, 7, 0, 7) : x.rect(px - 6, py - 6, 12, 12);
      x.fillStyle = n === 'rot' ? '#ffb400' : '#fff';
      x.fill();
      x.strokeStyle = '#1b2420';
      x.stroke();
    }
  }
}
function handles() {
  const p = picked();
  if (p.length !== 1 || p[0].kind === 'bg') return null;
  const s = p[0],
    f = frameEd(),
    a = (s.rot * Math.PI) / 180,
    C = Math.cos(a),
    S = Math.sin(a),
    at = (u, v, e = 0) => {
      const X = u * s.w,
        Y = v * s.h - e / f.s;
      return [f.x + (s.x + X * C - Y * S) * f.s, f.y + (s.y + X * S + Y * C) * f.s];
    };
  return [
    ['tl', ...at(-0.5, -0.5)],
    ['tr', ...at(0.5, -0.5)],
    ['br', ...at(0.5, 0.5)],
    ['bl', ...at(-0.5, 0.5)],
    ['rot', ...at(0, -0.5, 26)],
  ];
}
const hx = ctxOf(mk(4));
function hit(px, py) {
  const f = frameEd(),
    X = (px - f.x) / f.s,
    Y = (py - f.y) / f.s;
  if (X < 0 || Y < 0 || X > R || Y > R) return null;
  hx.lineWidth = 6 / f.s;
  const l = D().shapes;
  for (let i = l.length - 1; i > 0; i--) {
    const p = pathOf(l[i]);
    if (hx.isPointInPath(p, X, Y, 'evenodd') || ((l[i].w * f.s < 14 || l[i].h * f.s < 14) && hx.isPointInStroke(p, X, Y))) return l[i];
  }
  return l[0];
}
edc.onpointerdown = (e) => {
  if (view !== 'edit' || !D()) return;
  edc.setPointerCapture(e.pointerId);
  const px = e.offsetX,
    py = e.offsetY;
  if (e.button === 1 || e.altKey) {
    drag = { t: 'pan', px, py, x: vw.x, y: vw.y };
    return;
  }
  const h = handles()?.find(([, a, b]) => Math.hypot(a - px, b - py) < 13);
  if (h) {
    drag = { t: h[0], o: { ...picked()[0] }, px, py };
    return;
  }
  const s = hit(px, py);
  if (!s) {
    sel.clear();
    syncShape();
    drawEd();
    return;
  }
  if (e.shiftKey) sel.has(s.id) ? sel.delete(s.id) : sel.add(s.id);
  else if (!sel.has(s.id)) sel = new Set([s.id]);
  drag = { t: 'move', px, py, o: picked().map((q) => ({ ...q })) };
  syncShape();
  drawEd();
};
edc.onpointermove = (e) => {
  if (!drag) return;
  const f = frameEd(),
    dx = (e.offsetX - drag.px) / f.s,
    dy = (e.offsetY - drag.py) / f.s;
  if (drag.t === 'pan') {
    vw.x = drag.x + e.offsetX - drag.px;
    vw.y = drag.y + e.offsetY - drag.py;
    drawEd();
    return;
  }
  if (!drag.on && Math.hypot(dx, dy) * f.s < 4) return;
  if (!drag.on) {
    drag.on = true;
    if (drag.t === 'move') {
      // a dragged shape comes to the front and takes along what lies inside it
      const d = D(),
        l = d.shapes,
        take = new Set(sel);
      l.forEach((s, i) => {
        if (s.kind === 'bg' || take.has(s.id)) return;
        if (
          l.some(
            (o, j) =>
              j < i &&
              sel.has(o.id) &&
              o.kind !== 'bg' &&
              s.w * s.h < o.w * o.h &&
              [
                [0, 0],
                [-0.4, 0],
                [0.4, 0],
                [0, -0.4],
                [0, 0.4],
              ].every(([u, v]) => hx.isPointInPath(pathOf(o), s.x + u * s.w, s.y + v * s.h)),
          )
        )
          take.add(s.id);
      });
      drag.ids = l.filter((s) => take.has(s.id) && s.kind !== 'bg').map((s) => s.id);
      d.shapes = [...l.filter((s) => s.kind === 'bg' || !take.has(s.id)), ...l.filter((s) => s.kind !== 'bg' && take.has(s.id))];
      drag.o = d.shapes.filter((s) => drag.ids.includes(s.id)).map((s) => ({ ...s }));
    }
  }
  const p = drag.ids ? D().shapes.filter((s) => drag.ids.includes(s.id)) : picked();
  if (drag.t === 'move')
    p.forEach((s, i) => {
      if (s.kind !== 'bg') {
        s.x = drag.o[i].x + dx;
        s.y = drag.o[i].y + dy;
      }
    });
  else {
    const s = p[0],
      o = drag.o,
      a = (o.rot * Math.PI) / 180,
      C = Math.cos(a),
      S = Math.sin(a);
    if (drag.t === 'rot') {
      s.rot = Math.round((Math.atan2((e.offsetY - f.y) / f.s - o.y, (e.offsetX - f.x) / f.s - o.x) * 180) / Math.PI + 90);
      if (e.shiftKey) s.rot = Math.round(s.rot / 15) * 15;
      if (s.rot > 180) s.rot -= 360;
    } else {
      const u = dx * C + dy * S,
        v = dy * C - dx * S,
        sx = drag.t.includes('r') ? 1 : -1,
        sy = drag.t.includes('b') ? 1 : -1;
      s.w = Math.max(6, o.w + u * sx);
      s.h = Math.max(6, o.h + v * sy);
      const mx = ((s.w - o.w) / 2) * sx,
        my = ((s.h - o.h) / 2) * sy;
      s.x = o.x + mx * C - my * S;
      s.y = o.y + mx * S + my * C;
    }
  }
  refresh(true);
};
edc.onpointerup = edc.onpointercancel = () => {
  if (drag?.on) {
    syncShape();
    refresh();
    commit();
  }
  drag = null;
};
edc.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    const f = frameEd(),
      z = clamp(vw.z * Math.exp(-e.deltaY * 0.0012), 1, 10),
      q = z / vw.z,
      cx = f.r.width / 2,
      cy = (f.r.height - 26) / 2;
    vw.x = (e.offsetX - cx) * (1 - q) + vw.x * q;
    vw.y = (e.offsetY - cy) * (1 - q) + vw.y * q;
    vw.z = z;
    if (z === 1) vw.x = vw.y = 0;
    drawEd();
  },
  { passive: false },
);

let g3 = null;
glc.onpointerdown = (e) => {
  glc.setPointerCapture(e.pointerId);
  g3 = { x: e.clientX, y: e.clientY, m: 0 };
};
glc.onpointermove = (e) => {
  if (!g3) return;
  const dx = e.clientX - g3.x,
    dy = e.clientY - g3.y;
  if (!g3.m && Math.hypot(dx, dy) < 4) return;
  g3 = { x: e.clientX, y: e.clientY, m: 1 };
  cam.yaw += dx * 0.008;
  cam.pitch = clamp(cam.pitch + dy * 0.008, -1.57, 1.57);
  draw3D();
};
glc.onpointerup = (e) => {
  if (g3 && !g3.m && cur === 'all') {
    const h = hits.find(([x, y, w, q]) => e.offsetX >= x && e.offsetX < x + w && e.offsetY >= y && e.offsetY < y + q);
    if (h) choose(h[4]);
  }
  g3 = null;
};
glc.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    cam.zoom = clamp(cam.zoom * Math.exp(-e.deltaY * 0.001), 0.4, 3);
    draw3D();
  },
  { passive: false },
);

/* ---------- interface ---------- */
const say = (t, bad) => {
  $('status').textContent = t;
  $('status').className = bad ? 'bad' : '';
};
function choose(k) {
  cur = k;
  sel.clear();
  syncAll();
  refresh();
}
function setView(v) {
  view = v;
  if (v !== 'edit') sel.clear();
  syncAll();
  refresh();
}
function syncTop() {
  $('undo').disabled = !undoS.length;
  $('redo').disabled = !redoS.length;
  $('dl1').disabled = cur === 'all';
  $('reset').disabled =
    !(studio.on() && (cur === 'all' || cur === 'gold')) &&
    !(cur === 'all' ? KEYS : [cur]).some(isMade) &&
    (!Object.keys(designs).length || (cur !== 'all' && !designOf(cur)));
}
function palette(box, onPick) {
  const d = D();
  box.textContent = '';
  d.pal.forEach((c, i) => {
    const el = document.createElement('input');
    el.type = 'color';
    el.value = c;
    el.title = 'Colour ' + (i + 1);
    el.setAttribute('aria-label', el.title);
    el.oninput = () => {
      d.pal[i] = el.value;
      refresh(true);
    };
    el.onchange = () => {
      refresh();
      commit();
      syncShape();
    };
    box.append(el);
  });
}
function syncAll() {
  const d = D(),
    pic = d && !d.full;
  if (!pic && view !== 'boxes' && view !== 'gold') view = 'boxes';
  for (const b of $('views').children) {
    b.setAttribute('aria-pressed', b.dataset.v === view);
    b.disabled = b.dataset.v !== 'boxes' && !pic;
  }
  $('chips').textContent = '';
  for (const [k, n] of [['all', 'All boxes'], ...BOXES]) {
    const b = document.createElement('button');
    b.textContent = n;
    b.setAttribute('aria-pressed', k === cur);
    if (k !== 'all' && own(k)) {
      b.className = 'own';
      b.title = 'Has its own design';
    }
    b.onclick = () => choose(k);
    $('chips').append(b);
  }
  $('onlyRow').hidden = cur === 'all';
  $('only').checked = own(cur);
  $('onlyText').textContent = `Change only the ${NAME[cur] ?? ''} box`;
  $('reset').textContent = cur === 'all' ? 'All back to standard' : 'This box back to standard';
  $('gl').hidden = $('labels').hidden = view !== 'boxes';
  $('ed').hidden = view === 'boxes' || view === 'gold';
  $('gallery').hidden = view !== 'gold';
  $('tip').hidden = view === 'gold';
  syncLook();
  $('tip').textContent =
    view === 'boxes'
      ? cur === 'all'
        ? 'Drag to turn, scroll to zoom, click a box to open it.'
        : 'Drag to turn, scroll to zoom.'
      : view === 'edit'
        ? 'Click a shape and drag it. Scroll to zoom, Alt+drag to move around.'
        : 'The clean paint, without box, icons or extras.';
  $('tools').hidden = !d;
  for (const id of ['secPic', 'secPat', 'secAuto', 'secBox']) $(id).hidden = !pic || (view === 'edit' && id === 'secBox');
  $('secFull').hidden = !d?.full || !!d.skin;
  $('secSkin').hidden = !d?.skin;
  $('secShape').hidden = view !== 'edit';
  $('secCol').hidden = !d;
  document.querySelector('[data-k=detail]').parentElement.hidden = !pic;
  $('pal').nextElementSibling.hidden = !pic;
  $('pal').hidden = !pic;
  if (d) {
    document.querySelectorAll('[data-k]').forEach((el) => {
      const v = d[el.dataset.k];
      el.type === 'checkbox' ? (el.checked = v) : (el.value = v);
      const o = el.parentElement.querySelector('output');
      if (o && el.type === 'range') o.textContent = v;
    });
  }
  if (pic) {
    palette($('pal'));
    $('aK').value = d.k || 0;
    $('aD').value = d.lvl ?? 1;
    drawCrop();
    syncShape();
    $('dlpaint').disabled = false;
  }
  syncTop();
}
function syncShape() {
  if (view !== 'edit' || !D()) return;
  const d = D(),
    p = picked(),
    s = p[0];
  $('shapeUI').hidden = !s;
  $('shapeHelp').hidden = !!s;
  $('shapeTitle').textContent = !s ? 'Shapes' : p.length > 1 ? p.length + ' shapes' : s.name;
  if (!s) return;
  $('sCol').value = colOf(s, d.pal);
  $('sPat').value = s.pat;
  $('sCol2').value = s.c2;
  $('sOp').value = s.op;
  $('sRot').value = s.rot;
  for (const i of ['sOp', 'sRot']) $(i).nextElementSibling.textContent = Math.round($(i).value);
  $('shapePal').textContent = '';
  d.pal.forEach((c, i) => {
    const b = document.createElement('button');
    b.style.cssText = `background:${c};width:34px;min-height:34px;padding:0`;
    b.title = c;
    b.setAttribute('aria-label', 'Use colour ' + c);
    b.onclick = () => {
      picked().forEach((q) => {
        q.c = i;
      });
      syncShape();
      refresh();
      commit();
    };
    $('shapePal').append(b);
  });
}
function drawCrop() {
  const d = D(),
    c = $('crop'),
    k = Math.min(1, 600 / d.img.width, 400 / d.img.height);
  c.width = d.img.width * k;
  c.height = d.img.height * k;
  const x = ctxOf(c),
    q = d.crop;
  x.drawImage(d.img, 0, 0, c.width, c.height);
  x.fillStyle = '#0009';
  x.beginPath();
  x.rect(0, 0, c.width, c.height);
  x.rect(q.x * k, q.y * k, q.s * k, q.s * k);
  x.fill('evenodd');
  x.strokeStyle = '#ffb400';
  x.lineWidth = 3;
  x.strokeRect(q.x * k, q.y * k, q.s * k, q.s * k);
}
{
  let c0 = null;
  const el = $('crop'),
    at = (e) => {
      const d = D(),
        r = el.getBoundingClientRect(),
        k = Math.min(r.width / el.width, r.height / el.height),
        ox = (r.width - el.width * k) / 2,
        oy = (r.height - el.height * k) / 2;
      return [
        clamp((e.clientX - r.left - ox) / (el.width * k), 0, 1) * d.img.width,
        clamp((e.clientY - r.top - oy) / (el.height * k), 0, 1) * d.img.height,
      ];
    };
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    c0 = { p: at(e), old: { ...D().crop } };
  };
  el.onpointermove = (e) => {
    if (!c0) return;
    const d = D(),
      [x, y] = at(e),
      dx = x - c0.p[0],
      dy = y - c0.p[1],
      s = Math.min(
        Math.max(Math.abs(dx), Math.abs(dy)),
        dx < 0 ? c0.p[0] : d.img.width - c0.p[0],
        dy < 0 ? c0.p[1] : d.img.height - c0.p[1],
      );
    d.crop = { x: c0.p[0] - (dx < 0 ? s : 0), y: c0.p[1] - (dy < 0 ? s : 0), s };
    drawCrop();
  };
  el.onpointerup = () => {
    if (!c0) return;
    const d = D(),
      o = c0.old;
    c0 = null;
    if (d.crop.s < 12) {
      d.crop = o;
      drawCrop();
      return;
    }
    if (d.crop.s !== o.s || d.crop.x !== o.x) redetect(d);
  };
}

function cut(d) {
  d.src = mk(R);
  const x = ctxOf(d.src, 1);
  x.imageSmoothingQuality = 'high';
  x.drawImage(d.img, d.crop.x, d.crop.y, d.crop.s, d.crop.s, 0, 0, R, R);
}
async function redetect(d) {
  $('busy').hidden = false;
  await tick();
  try {
    cut(d);
    detect(d);
    sel.clear();
    report(d);
    syncAll();
    refresh();
    commit();
  } finally {
    $('busy').hidden = true;
  }
}
function report(d) {
  const n = {};
  d.shapes.forEach((s) => {
    if (s.auto) n[s.name] = (n[s.name] || 0) + 1;
  });
  const w = {
      Box: ['box', 'boxes'],
      Circle: ['circle', 'circles'],
      Triangle: ['triangle', 'triangles'],
      Stripe: ['stripe', 'stripes'],
      Shape: ['other shape', 'other shapes'],
    },
    l = Object.keys(w)
      .filter((k) => n[k])
      .map((k) => `${n[k]} ${w[k][+(n[k] > 1)]}`);
  say(`Found ${d.pal.length} colours${l.length ? ', ' + l.join(', ') : ''}. Use “Edit paint” to change them.`);
}
function newDesign(img) {
  const old = D(),
    keep = {};
  if (old) for (const k of ['icons', 'outline', 'frame', 'frameCol', 'relief', 'lid', 'awning', 'mask', 'logo']) keep[k] = old[k];
  return { ...DEF, ...keep, img, crop: autoCrop(img), k: 0, lvl: 1, shapes: [], gen: [], pal: [], pal0: [] };
}
const auto = (d) => {
  const s = d.pal
    .map((h) => {
      const [r, g, b] = rgb(h);
      return [Math.max(r, g, b) - Math.min(r, g, b) + Math.max(r, g, b) * 0.3, h];
    })
    .sort((a, b) => b[0] - a[0]);
  if (d.frame === 'orig' && s.length) d.frameCol = s[0][1];
};
async function useFiles(files) {
  files = [...files].filter((f) => f.type.startsWith('image/'));
  if (!files.length) return say('That is not an image. Use a PNG, JPG or WebP file.', 1);
  $('busy').hidden = false;
  await tick();
  const put = [],
    bad = [];
  let pic = null;
  for (const f of files) {
    const url = URL.createObjectURL(f);
    try {
      const c = toCanvas(await load(url));
      if (isBoxTexture(c)) {
        const n = f.name.toLowerCase(),
          k = [...KEYS].sort((a, b) => b.length - a.length).find((q) => n.includes(q)) ?? (cur === 'all' ? null : cur);
        if (k) {
          designs[k] = { ...DEF, img: c, full: c, shapes: [], gen: [], pal: [], pal0: [] };
          put.push(NAME[k]);
        } else {
          for (const q of KEYS) designs[q] = { ...DEF, img: c, full: c, shapes: [], gen: [], pal: [], pal0: [] };
          put.push('all boxes');
        }
      } else pic = c;
    } catch {
      bad.push(f.name);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  if (pic) {
    const d = newDesign(pic);
    cut(d);
    detect(d);
    auto(d);
    const k = scope();
    if (k === 'all') {
      designs.all = d;
      if (cur !== 'all') cur = 'all';
    } else designs[k] = d;
    report(d);
    if (view === 'paint') view = 'boxes';
  }
  if (put.length) {
    if (put.length > 1 || files.length > 1) cur = 'all';
    else if (put[0] !== 'all boxes') cur = KEYS.find((k) => NAME[k] === put[0]);
    view = 'boxes';
    say(`Ready-made box texture found for ${put.join(', ')}.`);
  }
  if (bad.length) say(`Could not read ${bad.join(', ')}. Try a PNG or JPG.`, 1);
  $('busy').hidden = true;
  sel.clear();
  syncAll();
  refresh();
  if (pic || put.length) commit();
}
$('drop').onclick = () => $('file').click();
$('file').onchange = (e) => {
  useFiles(e.target.files);
  e.target.value = '';
};
addEventListener('dragover', (e) => {
  e.preventDefault();
  document.body.classList.add('over');
});
addEventListener('dragleave', (e) => {
  if (!e.relatedTarget) document.body.classList.remove('over');
});
addEventListener('drop', (e) => {
  e.preventDefault();
  document.body.classList.remove('over');
  if (e.dataTransfer.files.length) useFiles(e.dataTransfer.files);
});
addEventListener('paste', (e) => {
  if (e.clipboardData.files.length) useFiles(e.clipboardData.files);
});
$('views').onclick = (e) => {
  if (e.target.dataset.v) setView(e.target.dataset.v);
};
$('only').onchange = (e) => {
  if (e.target.checked) designs[cur] = designs.all ? clone(designs.all) : null;
  else delete designs[cur];
  if (designs[cur] === null) say(`Now add an image. It goes only on the ${NAME[cur]} box.`);
  syncAll();
  refresh();
  commit();
};
$('reset').onclick = () => {
  if (cur === 'all' || cur === 'gold') studio.clear();
  for (const k of cur === 'all' ? KEYS : [cur]) studio.unlook(STD[k]);
  if (cur === 'all') designs = {};
  else designs[cur] = null;
  say(cur === 'all' ? 'All boxes are the standard game files again.' : `${NAME[cur]} is the standard game file again.`);
  sel.clear();
  syncAll();
  refresh();
  commit();
};
$('asPic').onclick = async () => {
  const k = scope(),
    c = designs[k].full,
    d = newDesign(c);
  d.crop = { x: c.width * (METAL[cur] ? 0.3 : 0.27), y: c.height * (METAL[cur] ? 0.3 : 0.28), s: c.width * 0.2 };
  designs[k] = d;
  await redetect(d);
};
document.querySelectorAll('[data-k]').forEach((el) => {
  if (el.dataset.k === 'pat') for (const k in PATS) el.add(new Option(PATS[k], k));
  const set = (live) => {
    const d = D(),
      k = el.dataset.k;
    if (!d) return;
    d[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
    if (k === 'frameCol' && d.frame === 'orig') {
      d.frame = 'color';
      document.querySelector('[data-k=frame]').value = 'color';
    }
    const o = el.parentElement.querySelector('output');
    if (o && el.type === 'range') o.textContent = el.value;
    refresh(live);
  };
  el.oninput = () => set(true);
  el.onchange = () => {
    set(false);
    commit();
  };
});
for (const k in PATS) $('sPat').add(new Option(PATS[k], k));
const each = (id, fn, ev) => {
  $(id).oninput = () => {
    picked().forEach((s) => fn(s, $(id).value));
    const o = $(id).nextElementSibling;
    if (o?.tagName === 'OUTPUT') o.textContent = $(id).value;
    refresh(true);
  };
  $(id).onchange = () => {
    picked().forEach((s) => fn(s, $(id).value));
    refresh();
    commit();
  };
};
each('sCol', (s, v) => {
  s.c = v;
});
each('sPat', (s, v) => {
  s.pat = v;
});
each('sCol2', (s, v) => {
  s.c2 = v;
});
each('sOp', (s, v) => {
  s.op = +v;
});
each('sRot', (s, v) => {
  if (s.kind !== 'bg') s.rot = +v;
});
const act = (fn) => () => {
  const d = D();
  if (!d || !sel.size) return;
  fn(d);
  syncShape();
  refresh();
  commit();
};
const del = act((d) => {
    d.shapes = d.shapes.filter((s) => s.kind === 'bg' || !sel.has(s.id));
    sel.clear();
  }),
  dup = act((d) => {
    const n = picked()
      .filter((s) => s.kind !== 'bg')
      .map((s) => ({ ...s, id: nextId++, x: s.x + 40, y: s.y + 40 }));
    d.shapes.push(...n);
    sel = new Set(n.map((s) => s.id));
  });
$('sDel').onclick = del;
$('sDup').onclick = dup;
$('sUp').onclick = act((d) => {
  d.shapes = [...d.shapes.filter((s) => s.kind === 'bg' || !sel.has(s.id)), ...d.shapes.filter((s) => s.kind !== 'bg' && sel.has(s.id))];
});
$('sDown').onclick = act((d) => {
  d.shapes = [d.shapes[0], ...d.shapes.slice(1).filter((s) => sel.has(s.id)), ...d.shapes.slice(1).filter((s) => !sel.has(s.id))];
});
$('sSame').onclick = () => {
  const d = D(),
    c = new Set(picked().map((s) => colOf(s, d.pal)));
  sel = new Set(d.shapes.filter((s) => c.has(colOf(s, d.pal))).map((s) => s.id));
  syncShape();
  drawEd();
};
$('add').onchange = (e) => {
  const v = e.target.value,
    d = D();
  e.target.value = '';
  if (!v || !d) return;
  const s = {
    id: nextId++,
    x: R / 2,
    y: R / 2,
    w: 300,
    h: 300,
    rot: 0,
    op: 0,
    pat: '',
    c2: '#ffffff',
    c: '#ffffff',
    kind: 'poly',
    name: 'Shape',
  };
  if (v === 'rect') Object.assign(s, { kind: 'rect', name: 'Box' });
  else if (v === 'stripe') Object.assign(s, { kind: 'rect', name: 'Stripe', w: 900, h: 90 });
  else if (v === 'ellipse') Object.assign(s, { kind: 'ellipse', name: 'Circle' });
  else if (v === 'tri')
    Object.assign(s, {
      name: 'Triangle',
      pts: [
        [
          [0, -0.5],
          [0.5, 0.5],
          [-0.5, 0.5],
        ],
      ],
    });
  else if (v === 'star')
    Object.assign(s, {
      name: 'Star',
      pts: [
        Array.from({ length: 10 }, (_, i) => {
          const a = (i * Math.PI) / 5 - Math.PI / 2,
            r = i % 2 ? 0.21 : 0.5;
          return [r * Math.cos(a), r * Math.sin(a)];
        }),
      ],
    });
  else if (v === 'crystal')
    Object.assign(s, {
      name: 'Crystal icon',
      pts: [
        [
          [-0.5, -0.13],
          [-0.27, -0.4],
          [0.27, -0.4],
          [0.5, -0.13],
          [0, 0.45],
        ],
        [
          [-0.38, -0.15],
          [-0.24, -0.32],
          [-0.13, -0.15],
        ],
        [
          [-0.17, -0.33],
          [0, -0.33],
          [-0.07, -0.18],
        ],
        [
          [0.17, -0.33],
          [0, -0.33],
          [0.07, -0.18],
        ],
        [
          [0.38, -0.15],
          [0.24, -0.32],
          [0.13, -0.15],
        ],
        [
          [-0.38, -0.08],
          [-0.15, -0.08],
          [-0.05, 0.26],
        ],
        [
          [-0.09, -0.08],
          [0.09, -0.08],
          [0, 0.27],
        ],
        [
          [0.38, -0.08],
          [0.15, -0.08],
          [0.05, 0.26],
        ],
      ],
    });
  else
    Object.assign(s, {
      name: NAME[v] + ' icon',
      pts: DATA.IC[v].map((q) => q.reduce((o, n, i) => (i % 2 ? o[o.length - 1].push(n) : o.push([n]), o), [])),
    });
  d.shapes.push(s);
  sel = new Set([s.id]);
  syncShape();
  refresh();
  commit();
};
$('again').onclick = () => {
  const d = D();
  d.k = +$('aK').value;
  d.lvl = +$('aD').value;
  redetect(d);
};
$('undo').onclick = () => travel(undoS, redoS);
$('redo').onclick = () => travel(redoS, undoS);
addEventListener('keydown', (e) => {
  if (e.target.matches('select,input:not([type=range]):not([type=checkbox])')) return;
  const k = e.key.toLowerCase();
  if (e.ctrlKey || e.metaKey) {
    if (k === 'z') {
      e.preventDefault();
      e.shiftKey ? travel(redoS, undoS) : travel(undoS, redoS);
    }
    if (k === 'y') {
      e.preventDefault();
      travel(redoS, undoS);
    }
    if (k === 'd' && sel.size) {
      e.preventDefault();
      dup();
    }
    return;
  }
  if (view !== 'edit' || !sel.size) return;
  if (k === 'delete' || k === 'backspace') {
    e.preventDefault();
    del();
  }
  if (k === 'escape') {
    sel.clear();
    syncShape();
    drawEd();
  }
  const m = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
  if (m && !e.target.matches('input')) {
    e.preventDefault();
    const q = e.shiftKey ? 20 : 4;
    act(() =>
      picked().forEach((s) => {
        if (s.kind !== 'bg') {
          s.x += m[0] * q;
          s.y += m[1] * q;
        }
      }),
    )();
  }
});
addEventListener('resize', () => (view === 'boxes' ? draw3D() : view !== 'gold' && drawEd()));

/* ---------- boxes from the game: every box of the viewers, with its own shape and picture ---------- */
let LOOKS = [],
  LOOK = {};
const STD = {
  gold: '1000kr',
  container: 'container',
  repair: 'rk',
  armor: 'da',
  damage: 'dd',
  nitro: 'sb',
  crystals: 'old-10kr',
  'exotic-container': 'exotic-container',
}; // the standard game files
function setLooks() {
  // called once the game data is there
  GAME.look.push(['exotic-container', 'Exotic Container', 'Gold boxes', '', GAME.mb, 0, 'exotic-container', '', '']);
  for (const [key, id] of Object.entries(STD)) {
    const l = GAME.look.find((q) => q[0] === id);
    GAMEFILES.push(DATA.B[key].o);
    l[5] = GAMEFILES.length - 1;
    l[6] = key;
  }
  LOOKS = GAME.look.map(([id, name, group, note, h, f, key, money, years]) => ({ id, name, group, note, h, f, key, money, years }));
  const order = ['Gold boxes', 'Special shapes', 'Supply boxes', 'Crystal boxes', 'Old gold boxes', 'Old supply boxes'];
  LOOKS.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));
  LOOK = Object.fromEntries(LOOKS.map((l) => [l.id, l]));
  GAME.b = Object.fromEntries(LOOKS.map((l) => [l.id, [['', l.h, l.f, -1]]]));
}
const lookOf = (key) => {
    const d = designOf(key);
    return d ? LOOK[d.skin] : LOOK[STD[key]];
  },
  hashOf = (key) => LOOK[designOf(key)?.skin]?.h ?? (METAL[key] ? GAME.mb : GAME.mc);
const lookNote = (l) =>
  l ? [l.years, !l.name.includes(l.money) && `${l.money} crystals`, l.note].filter(Boolean).join(' · ') || 'Standard box of the game.' : '';
const SHAPES3 = {};
function meshOf(h) {
  // the shape of a box on the graphics card
  if (h === GAME.mb || h === GAME.mc) return MESH[+(h === GAME.mb)];
  return (SHAPES3[h] ??= (() => {
    const o = studio.shape(h),
      buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, o, gl.STATIC_DRAW);
    return { buf, n: o.length / 8 };
  })());
}
async function mkLook(l) {
  const c = toCanvas(await load(GAMEFILES[l.f]));
  return { ...DEF, skin: l.id, full: c, img: c, shapes: [], gen: [], pal: [], pal0: [] };
}
let lookNo = 0;
const setBox = (k, d) => {
  if (k === 'all') designs = { all: d };
  else if (d) designs[k] = d;
  else if (designs.all) designs[k] = null;
  else delete designs[k];
};
async function useLook(id, to = '') {
  // to = a box, 'all', or nothing for the box it belongs to
  const l = LOOK[id],
    k = to || l.key,
    me = ++lookNo;
  let d;
  try {
    d = STD[k] === id ? null : await mkLook(l);
  } catch {
    say('Could not open that item.', 1);
    return false;
  }
  if (me !== lookNo) return false;
  setBox(k, d);
  cur = k;
  if (view !== 'boxes') view = 'boxes';
  sel.clear();
  say(d ? `${l.name} is on ${k === 'all' ? 'all boxes' : `the ${NAME[k]} box`}.` : `${NAME[k]} is the standard game file again.`);
  syncAll();
  refresh();
  commit();
  return true;
}
const fillLooks = (s, now) => {
  let g = null;
  for (const l of LOOKS) {
    if (g?.label !== l.group) {
      g = document.createElement('optgroup');
      g.label = l.group;
      if (![...s.children].some((q) => q.label === l.group)) s.append(g);
      else g = [...s.children].find((q) => q.label === l.group);
    }
    g.append(new Option(l.name, l.id, false, l.id === now));
  }
  return s;
};
const aimKey = () => (cur === 'all' ? 'gold' : cur),
  isMade = (k) => !!studio.look?.(STD[k]) && !designOf(k);
function syncLook() {
  const s = $('skin'),
    l = lookOf(aimKey()),
    d = D();
  if (!s.length) {
    fillLooks(s);
    s.prepend(new Option('My design', ''));
    s.options[0].hidden = true;
  }
  s.value = l?.id ?? '';
  $('skinNote').textContent = l ? lookNote(l) : 'Your own design is on this box.';
  $('skAll').textContent = view === 'gold' ? 'Back to the boxes' : 'See all boxes';
  $('skEdit').hidden = cur === 'all' || !(cur === 'gold' || l) || view !== 'boxes';
  document.querySelectorAll('.cards button').forEach((b) => b.setAttribute('aria-pressed', b.value === l?.id));
  if (d?.skin && LOOK[d.skin]) {
    $('skinTitle').textContent = LOOK[d.skin].name;
    $('skinText').textContent = lookNote(LOOK[d.skin]);
    $('skEvery').hidden = scope() === 'all';
  }
}
$('skin').onchange = (e) => useLook(e.target.value, cur === 'all' ? '' : cur);
const stepLook = (n) => {
  const k = aimKey(),
    now = lookOf(k)?.id,
    l = LOOKS.filter((q) => q.key === (k === 'exotic-container' ? 'container' : k) || q.id === now || q.id === STD[k]),
    i = Math.max(
      0,
      l.findIndex((q) => q.id === now),
    );
  useLook(l[(i + n + l.length) % l.length].id, k);
};
$('skPrev').onclick = () => stepLook(-1);
$('skNext').onclick = () => stepLook(1);
$('skEdit').onclick = () => studio.edit(cur);
$('skEvery').onclick = () => {
  const d = D();
  if (d?.skin) {
    setBox('all', clone(d));
    cur = 'all';
    syncAll();
    refresh();
    commit();
    say(`${LOOK[d.skin].name} is on all boxes.`);
  }
};
let shelfMade = false;
const cards = [];
$('skAll').onclick = async () => {
  if (view === 'gold') {
    view = 'boxes';
    syncAll();
    refresh();
    return;
  }
  view = 'gold';
  $('gTo').value = cur === 'all' ? '' : cur;
  syncAll();
  if (shelfMade) return;
  shelfMade = true;
  const G = $('shelf'),
    heads = {};
  for (const l of LOOKS) {
    if (!heads[l.group]) {
      const h = document.createElement('h3'),
        box = document.createElement('div');
      h.textContent = l.group;
      box.className = 'cards';
      G.append(h, box);
      heads[l.group] = [h, box];
      $('gGroup').add(new Option(l.group, l.group));
    }
    const b = document.createElement('button'),
      c = mk(240),
      n = document.createElement('b'),
      t = document.createElement('small');
    b.value = l.id;
    n.textContent = l.name;
    t.textContent = [l.years, !l.name.includes(l.money) && `${l.money} crystals`].filter(Boolean).join(' · ');
    b.append(c, n, t);
    b.onclick = () => useLook(l.id, $('gTo').value);
    heads[l.group][1].append(b);
    cards.push({ l, b, c, n });
  }
  const none = document.createElement('p');
  none.textContent = 'No box with that name.';
  none.hidden = true;
  G.append(none);
  const sift = () => {
    const q = $('gFind').value.trim().toLowerCase(),
      g = $('gGroup').value;
    let some = false;
    for (const k of cards) {
      k.b.hidden =
        (!!g && k.l.group !== g) ||
        (!!q && ![k.l.name, k.n.textContent, k.b.textContent, k.l.years].some((s) => s.toLowerCase().includes(q)));
      some ||= !k.b.hidden;
    }
    for (const [h, box] of Object.values(heads)) h.hidden = box.hidden = [...box.children].every((b) => b.hidden);
    none.hidden = some;
  };
  $('gFind').oninput = $('gGroup').onchange = sift;
  syncLook();
  for (const k of cards) {
    while (view !== 'gold') await new Promise((q) => setTimeout(q, 200));
    try {
      const t = mk(256),
        x = ctxOf(t);
      x.imageSmoothingQuality = 'high';
      x.drawImage(await load(GAMEFILES[k.l.f]), 0, 0, 256, 256);
      thumb(t, k.c, meshOf(k.l.h));
    } catch (e) {
      console.warn(e);
    }
    await new Promise((r) => setTimeout(r));
  }
  if (view === 'boxes') refresh();
};
for (const [k, n] of BOXES) $('gTo').add(new Option(n + ' box', k));
$('gTo').add(new Option('All 8 boxes', 'all'));
function thumb(tex, c, m) {
  if (!gl) {
    ctxOf(c).drawImage(tex, 0, 0, 240, 240);
    return;
  }
  upload('thumb', tex);
  const [w, h] = [glc.width, glc.height];
  glc.width = glc.height = 240;
  const [cy, sy, cp, sp] = [Math.cos(-0.6), Math.sin(-0.6), Math.cos(0.45), Math.sin(0.45)];
  gl.disable(gl.SCISSOR_TEST);
  gl.viewport(0, 0, 240, 240);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix3fv(gl.getUniformLocation(prog, 'r'), false, [cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy]);
  gl.uniform2f(gl.getUniformLocation(prog, 's'), 3.1, 3.1);
  gl.bindBuffer(gl.ARRAY_BUFFER, m.buf);
  [
    [0, 3, 0],
    [1, 3, 12],
    [2, 2, 24],
  ].forEach(([l, n, o]) => {
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, n, gl.FLOAT, false, 32, o);
  });
  gl.drawArrays(gl.TRIANGLES, 0, m.n);
  ctxOf(c).drawImage(glc, 0, 0);
  glc.width = w;
  glc.height = h;
}

/* ---------- download ---------- */
const save = (blob, name) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
};
const blobOf = (c, type) => new Promise((r) => c.toBlob(r, type, 0.95));
const bytes = async (b) => new Uint8Array(await b.arrayBuffer());
const rawFile = async (u) => (await fetch(assetUrl(u))).blob(),
  untinted = (d) => !d.hue && d.sat === 100 && !d.bri && d.con === 100;
const lookFiles = async (l) => {
  const b = await rawFile(GAMEFILES[l.f]),
    i = await load(GAMEFILES[l.f]),
    c = mk(i.width, i.height);
  ctxOf(c).drawImage(i, 0, 0);
  return {
    png: b.type === 'image/png' ? b : await blobOf(c, 'image/png'),
    jpg: b.type === 'image/jpeg' ? b : await blobOf(c, 'image/jpeg'),
  };
};
async function boxFiles(key) {
  // untouched boxes keep the original game file
  const want = +$('size').value,
    d = designOf(key),
    l = d && LOOK[d.skin],
    n = want || (l ? d.full.width : BASE[key].n);
  let c;
  if (l && !want && untinted(d) && !studio.look(l.id) && !(key === 'gold' && studio.on())) return lookFiles(l);
  if (!d && !want && !isMade(key) && !(key === 'gold' && studio.on())) {
    c = mk(n);
    ctxOf(c).drawImage(BASE[key].o, 0, 0);
    return { png: await (await fetch(assetUrl(DATA.B[key].o))).blob(), jpg: await blobOf(c, 'image/jpeg') };
  }
  if (d && !d.full && (!d.canvas || d.small)) {
    d.canvas = renderPaint(d);
    d.small = false;
  }
  return pack(compose(key, 1024), n);
}
async function pack(big, n) {
  let c = big;
  let q = 1024;
  while (q / 2 >= n) {
    q /= 2;
    const h = mk(q),
      x = ctxOf(h);
    x.imageSmoothingQuality = 'high';
    x.drawImage(c, 0, 0, q, q);
    c = h;
  }
  if (q !== n) {
    const h = mk(n),
      x = ctxOf(h);
    x.imageSmoothingQuality = 'high';
    x.drawImage(c, 0, 0, n, n);
    c = h;
  }
  return { png: await blobOf(c, 'image/png'), jpg: await blobOf(c, 'image/jpeg') };
}
const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
function zip(files) {
  const parts = [],
    dir = [];
  let off = 0,
    dl = 0;
  const e = new TextEncoder(),
    now = new Date(),
    tm = (now.getHours() << 11) | (now.getMinutes() << 5),
    dt = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  for (const [name, data] of files) {
    const n = e.encode(name);
    let c = ~0;
    for (const b of data) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
    c = ~c >>> 0;
    const h = new DataView(new ArrayBuffer(30)),
      q = new DataView(new ArrayBuffer(46));
    h.setUint32(0, 0x04034b50, 1);
    q.setUint32(0, 0x02014b50, 1);
    q.setUint16(4, 20, 1);
    for (const [v, o] of [
      [h, 4],
      [q, 6],
    ]) {
      v.setUint16(o, 20, 1);
      v.setUint16(o + 6, tm, 1);
      v.setUint16(o + 8, dt, 1);
      v.setUint32(o + 10, c, 1);
      v.setUint32(o + 14, data.length, 1);
      v.setUint32(o + 18, data.length, 1);
      v.setUint16(o + 22, n.length, 1);
    }
    q.setUint32(42, off, 1);
    parts.push(h.buffer, n, data);
    dir.push(q.buffer, n);
    off += 30 + n.length + data.length;
    dl += 46 + n.length;
  }
  const t = new DataView(new ArrayBuffer(22));
  t.setUint32(0, 0x06054b50, 1);
  t.setUint16(8, files.length, 1);
  t.setUint16(10, files.length, 1);
  t.setUint32(12, dl, 1);
  t.setUint32(16, off, 1);
  return new Blob([...parts, ...dir, t.buffer], { type: 'application/zip' });
}
$('dl1').onclick = async () => {
  const f = await boxFiles(cur);
  save(
    zip([
      [`${cur}.png`, await bytes(f.png)],
      ['box.jpg', await bytes(f.jpg)],
    ]),
    `${cur}.zip`,
  );
  say(`Saved ${cur}.zip with the PNG and the game file box.jpg.`);
};
$('dlall').onclick = async () => {
  const b = $('dlall');
  b.disabled = true;
  say('Making the files…');
  await tick();
  try {
    const out = [];
    for (const k of KEYS) {
      const f = await boxFiles(k);
      out.push([`boxes/${k}.png`, await bytes(f.png)], [`game/${k}/box.jpg`, await bytes(f.jpg)]);
    }
    save(zip(out), 'event-boxes.zip');
    say('Saved event-boxes.zip: PNGs in “boxes”, game files (box.jpg) in “game”.');
  } finally {
    b.disabled = false;
  }
};
$('skZip').onclick = async () => {
  const b = $('skZip'),
    out = [],
    list = [];
  b.disabled = true;
  const plain = (t) =>
    tr(t)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/·/g, '-')
      .replace(/[^\w .,()-]/g, '');
  try {
    let i = 0;
    for (const l of LOOKS) {
      if (i++ % 10 === 0) {
        say(`Making box ${i} of ${LOOKS.length}…`);
        await tick();
      }
      const f = await rawFile(GAMEFILES[l.f]),
        dir = `${plain(l.group)}/${plain(l.name)}`;
      out.push([`${dir}/box.${f.type === 'image/png' ? 'png' : 'jpg'}`, await bytes(f)]);
      list.push(`${tr(l.group)} | ${tr(l.name)}${lookNote(l) ? ' | ' + tr(lookNote(l)) : ''}`);
    }
    out.push(['boxes.txt', new TextEncoder().encode(list.join('\r\n') + '\r\n')]);
    save(zip(out), 'game-boxes.zip');
    say(`Saved game-boxes.zip with ${LOOKS.length} boxes.`);
  } catch (e) {
    console.error(e);
    say('The download did not work. Try again.', 1);
  } finally {
    b.disabled = false;
  }
};
$('dlpaint').onclick = async () => {
  const d = D();
  save(await blobOf(renderPaint(d), 'image/png'), 'paint.png');
  say('Saved paint.png.');
};

loadBase().then(async () => {
  if (document.readyState === 'loading') await new Promise((ok) => addEventListener('DOMContentLoaded', ok, { once: true }));
  initGL();
  const old = await studio.restore();
  say(old ? 'Welcome back. Your last design is open.' : 'These are the standard game boxes.');
  syncAll();
  refresh();
});

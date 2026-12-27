(() => {
  /* ---------- Gold Box editor: textures (all patterns are drawn in code, on a tile that repeats without seams) ---------- */
  const rngOf = (s) => {
    let a = 2166136261;
    for (const c of String(s)) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  const TT = 512,
    around = (x, f) => {
      for (const a of [-TT, 0, TT])
        for (const b of [-TT, 0, TT]) {
          x.save();
          x.translate(a, b);
          f();
          x.restore();
        }
    };
  const lattice = (p, r) => {
    const g = Float32Array.from({ length: p * p }, r);
    return (u, v) => {
      u *= p;
      v *= p;
      const i = Math.floor(u),
        j = Math.floor(v),
        s = (q) => q * q * (3 - 2 * q),
        a = s(u - i),
        b = s(v - j),
        G = (m, n) => g[(((n % p) + p) % p) * p + (((m % p) + p) % p)];
      return (G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b;
    };
  };
  const cloud = (r, p, n = 4) => {
    const l = Array.from({ length: n }, (_, i) => lattice(p << i, r));
    return (u, v) => {
      let s = 0,
        a = 0.5;
      for (const f of l) {
        s += f(u, v) * a;
        a /= 2;
      }
      return s / (1 - 0.5 ** n);
    };
  };
  const cells = (r, g) => {
    const P = Array.from({ length: g * g }, () => [r() * 0.8 + 0.1, r() * 0.8 + 0.1, r()]);
    return (u, v) => {
      u *= g;
      v *= g;
      const i = Math.floor(u),
        j = Math.floor(v);
      let a = 9,
        b = 9,
        id = 0;
      for (let m = -1; m < 2; m++)
        for (let n = -1; n < 2; n++) {
          const q = P[((((j + n) % g) + g) % g) * g + ((((i + m) % g) + g) % g)],
            d = Math.hypot(i + m + q[0] - u, j + n + q[1] - v);
          if (d < a) {
            b = a;
            a = d;
            id = q[2];
          } else if (d < b) b = d;
        }
      return [a, b, id];
    };
  };
  const blend = (a, b, t) => {
    t = clamp(t, 0, 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  };
  const pixels = (x, S, f) => {
    const c = mk(S),
      y = c.getContext('2d'),
      d = y.createImageData(S, S);
    for (let j = 0, k = 0; j < S; j++)
      for (let i = 0; i < S; i++, k += 4) {
        const q = f(i / S, j / S);
        d.data[k] = q[0];
        d.data[k + 1] = q[1];
        d.data[k + 2] = q[2];
        d.data[k + 3] = 255;
      }
    y.putImageData(d, 0, 0);
    x.drawImage(c, 0, 0, TT, TT);
  };
  const blob = (x, cx, cy, r, R, n = 9) => {
    const p = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * 6.283,
        q = r * (0.55 + R() * 0.8);
      return [cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.75];
    });
    x.beginPath();
    p.forEach((a, i) => {
      const b = p[(i + 1) % n],
        m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      i ? x.quadraticCurveTo(...a, ...m) : x.moveTo(...m);
    });
    x.quadraticCurveTo(...p[0], (p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2);
    x.fill();
  };
  const poly = (x, p) => {
    x.beginPath();
    p.forEach((q) => x.lineTo(...q));
    x.closePath();
  };
  // x = canvas in 512 units, c = 4 colours, R = random, S = real pixel size
  const PATTERN = {
    plain(x, c, R, S) {
      const f = cloud(R, 6),
        a = rgb(c[0]),
        b = rgb(c[1]);
      pixels(x, S, (u, v) => blend(a, b, f(u, v) * 0.5 - 0.12));
    },
    blobs(x, c, R) {
      for (const [k, n, r] of [
        [1, 9, 85],
        [2, 9, 60],
        [3, 7, 38],
      ])
        for (let i = 0; i < n; i++) {
          const X = R() * TT,
            Y = R() * TT,
            s = R() * 1e9;
          x.fillStyle = c[k];
          around(x, () => blob(x, X, Y, r, rngOf(s)));
        }
    },
    pixels(x, c, R) {
      const f = cloud(R, 4, 3),
        g = cloud(R, 6, 2);
      for (let i = 0; i < 32; i++)
        for (let j = 0; j < 32; j++) {
          const a = f(i / 32, j / 32) + (R() - 0.5) * 0.1,
            b = g(i / 32, j / 32) + (R() - 0.5) * 0.1;
          x.fillStyle = c[b > 0.62 ? 3 : a > 0.56 ? 1 : a < 0.42 ? 2 : 0];
          x.fillRect(i * 16, j * 16, 16.5, 16.5);
        }
    },
    splinter(x, c, R) {
      for (let i = 0; i < 26; i++) {
        const X = R() * TT,
          Y = R() * TT,
          a = R() * 6.28,
          l = 60 + R() * 110,
          w = 25 + R() * 45;
        x.fillStyle = c[1 + (i % 3)];
        const p = [
          [-l, 0],
          [l * 0.2, -w],
          [l, w * 0.3],
          [-l * 0.1, w * 0.8],
        ].map(([u, v]) => [X + u * Math.cos(a) - v * Math.sin(a), Y + u * Math.sin(a) + v * Math.cos(a)]);
        around(x, () => {
          poly(x, p);
          x.fill();
        });
      }
    },
    claws(x, c, R) {
      for (let i = 0; i < 15; i++) {
        const X = R() * TT,
          Y = (i / 15) * TT,
          l = 90 + R() * 90,
          w = 9 + R() * 13,
          s = i % 2 ? 1 : -1,
          b = R() * 30 - 15;
        x.fillStyle = c[1 + (i % 4 === 3)];
        around(x, () => {
          x.beginPath();
          x.moveTo(X - l * s, Y - 14);
          x.quadraticCurveTo(X, Y + b - w, X + l * s, Y + 16);
          x.quadraticCurveTo(X, Y + b + w, X - l * s, Y - 14);
          x.fill();
        });
      }
    },
    hazard(x, c) {
      x.fillStyle = c[1];
      for (let i = -4; i < 5; i++) {
        poly(x, [
          [i * 128, 512],
          [i * 128 + 64, 512],
          [i * 128 + 576, 0],
          [i * 128 + 512, 0],
        ]);
        x.fill();
      }
    },
    chevrons(x, c) {
      for (let j = -1; j < 5; j++)
        for (let i = 0; i < 4; i++) {
          x.fillStyle = c[1 + ((j + 4) % 2)];
          const X = i * 128,
            Y = j * 128;
          poly(x, [
            [X, Y + 64],
            [X + 64, Y],
            [X + 128, Y + 64],
            [X + 128, Y + 112],
            [X + 64, Y + 48],
            [X, Y + 112],
          ]);
          x.fill();
        }
    },
    hexes(x, c, R) {
      const w = 64,
        h = TT / 8,
        k = h / 1.5;
      for (let j = 0; j < 8; j++)
        for (let i = 0; i < 8; i++) {
          const q = R(),
            X = i * w + (j % 2 ? w / 2 : 0),
            Y = j * h;
          x.fillStyle = q > 0.88 ? c[3] : q > 0.6 ? c[1] : q > 0.3 ? c[2] : c[0];
          around(x, () => {
            poly(
              x,
              Array.from({ length: 6 }, (_, a) => [X + Math.sin(a * 1.0472) * k * 0.8, Y + Math.cos(a * 1.0472) * k * 0.92]),
            );
            x.fill();
          });
        }
    },
    scales(x, c) {
      for (let j = 16; j >= -2; j--)
        for (let i = -1; i < 9; i++) {
          const X = i * 64 + (j & 1 ? 32 : 0),
            Y = j * 32,
            g = x.createRadialGradient(X, Y, 4, X, Y, 42);
          g.addColorStop(0, c[1]);
          g.addColorStop(0.75, c[0]);
          g.addColorStop(0.86, c[2]);
          g.addColorStop(1, c[2]);
          x.fillStyle = g;
          x.beginPath();
          x.arc(X, Y, 40, 0, 7);
          x.fill();
        }
    },
    circuit(x, c, R) {
      x.lineWidth = 5;
      x.lineJoin = 'round';
      for (let i = 0; i < 26; i++) {
        let X = ((R() * 16) | 0) * 32 + 16,
          Y = ((R() * 16) | 0) * 32 + 16;
        const p = [[X, Y]];
        let d = (R() * 4) | 0;
        for (let k = 0; k < 3; k++) {
          const l = 32 * (1 + ((R() * 3) | 0));
          X += [1, 0, -1, 0][d] * l;
          Y += [0, 1, 0, -1][d] * l;
          p.push([X, Y]);
          d = (d + (R() < 0.5 ? 1 : 3)) % 4;
        }
        const col = c[1 + (i % 3 === 0)];
        around(x, () => {
          x.strokeStyle = x.fillStyle = col;
          x.beginPath();
          p.forEach((q) => x.lineTo(...q));
          x.stroke();
          for (const q of [p[0], p.at(-1)]) {
            x.beginPath();
            x.arc(...q, 9, 0, 7);
            x.fill();
          }
        });
      }
    },
    waves(x, c) {
      x.lineWidth = 17;
      for (let j = -1; j < 10; j++) {
        x.strokeStyle = c[1 + ((j + 3) % 3)];
        x.beginPath();
        for (let i = -10; i <= 522; i += 6) x.lineTo(i, (j * TT) / 9 + Math.sin((i / TT) * 6.2832 * 3) * 17);
        if (j < 9 || 1) x.stroke();
      }
    },
    tartan(x, c) {
      for (const [o, w, k, a] of [
        [0, 70, 1, 0.6],
        [128, 26, 2, 0.65],
        [200, 9, 3, 0.9],
        [256, 70, 1, 0.6],
        [384, 26, 2, 0.65],
        [456, 9, 3, 0.9],
      ]) {
        x.globalAlpha = a;
        x.fillStyle = c[k];
        x.fillRect(o, 0, w, TT);
        x.fillRect(0, o, TT, w);
      }
      x.globalAlpha = 0.1;
      x.strokeStyle = '#000';
      x.lineWidth = 2;
      for (let i = -64; i < 64; i++) {
        x.beginPath();
        x.moveTo(i * 8, TT);
        x.lineTo(i * 8 + TT, 0);
        x.stroke();
      }
      x.globalAlpha = 1;
    },
    contour(x, c, R, S) {
      const f = cloud(R, 3, 3),
        q = c.map(rgb);
      pixels(x, S, (u, v) => {
        const h = f(u, v) * 13,
          k = Math.abs((h % 1) - 0.5);
        return blend(blend(q[0], q[1], (h / 13 - 0.25) * 2), Math.floor(h) % 4 ? q[2] : q[3], (k - 0.4) * 22);
      });
    },
    embers(x, c, R, S) {
      const f = cells(R, 7),
        g = cloud(R, 5),
        q = c.map(rgb);
      pixels(x, S, (u, v) => {
        const w = g(u, v),
          [a, b] = f(u + w * 0.06, v + w * 0.06),
          d = (b - a) * (1.1 - w * 0.4);
        return d < 0.07 ? blend(q[3], q[2], d / 0.07) : d < 0.2 ? blend(q[2], q[0], (d - 0.07) / 0.13) : blend(q[0], q[1], w * 0.9 - 0.2);
      });
    },
    frost(x, c, R, S) {
      const f = cells(R, 6),
        k = cells(R, 13),
        q = c.map(rgb);
      pixels(x, S, (u, v) => {
        const [a, b, i] = f(u, v),
          [m, n] = k(u, v);
        return blend(
          blend(blend(q[0], q[1], i), q[2], Math.max(0, a - 0.1) * 0.7),
          q[3],
          Math.max(1 - (b - a) * 14, (1 - (n - m) * 11) * 0.5),
        );
      });
    },
    facets(x, c, R) {
      const n = 8,
        s = TT / n,
        P = Array.from({ length: n * n }, () => [R() * 0.7 - 0.35, R() * 0.7 - 0.35]),
        at = (i, j) => {
          const p = P[(j % n) * n + (i % n)];
          return [(i + p[0]) * s, (j + p[1]) * s];
        };
      for (let j = 0; j < n; j++)
        for (let i = 0; i < n; i++)
          for (const t of [
            [at(i, j), at(i + 1, j), at(i, j + 1)],
            [at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)],
          ]) {
            const col = hex(blend(rgb(c[(R() * 4) | 0]), rgb(c[0]), R() * 0.7));
            around(x, () => {
              x.fillStyle = x.strokeStyle = col;
              x.lineWidth = 1;
              poly(x, t);
              x.fill();
              x.stroke();
            });
          }
    },
    terrazzo(x, c, R) {
      for (let i = 0; i < 90; i++) {
        const X = R() * TT,
          Y = R() * TT,
          r = 6 + R() * 20,
          a = R() * 6,
          n = 4 + ((R() * 3) | 0),
          p = Array.from({ length: n }, (_, k) => {
            const q = a + (k / n) * 6.283,
              z = r * (0.6 + R() * 0.5);
            return [X + Math.cos(q) * z, Y + Math.sin(q) * z];
          });
        x.fillStyle = c[1 + (i % 3)];
        around(x, () => {
          poly(x, p);
          x.fill();
        });
      }
    },
    starry(x, c, R) {
      for (let i = 0; i < 26; i++) {
        const X = (((i % 5) + 0.5 + R() * 0.5) * TT) / 5,
          Y = ((((i / 5) | 0) + 0.3 + R() * 0.5) * TT) / 5,
          r = 14 + R() * 26,
          a = R() * 6;
        x.fillStyle = c[1 + (i % 3)];
        around(x, () => {
          x.save();
          x.translate(X, Y);
          x.rotate(a);
          starPath(x, 0, 0, r);
          x.fill();
          x.restore();
        });
      }
    },
    carbon(x, c) {
      for (let i = 0; i < 16; i++)
        for (let j = 0; j < 16; j++) {
          const u = (i + j) % 4 < 2,
            g = u ? x.createLinearGradient(i * 32, 0, i * 32 + 32, 0) : x.createLinearGradient(0, j * 32, 0, j * 32 + 32);
          g.addColorStop(0, c[1]);
          g.addColorStop(0.5, c[2]);
          g.addColorStop(1, c[0]);
          x.fillStyle = g;
          x.fillRect(i * 32, j * 32, 32, 32);
        }
    },
    dots(x, c) {
      for (let j = 0; j < 16; j++)
        for (let i = 0; i < 16; i++) {
          const r = 3 + 14 * (0.5 - 0.5 * Math.cos((j / 16) * 6.283));
          x.fillStyle = c[1 + (((i + j) >> 2) % 2)];
          x.beginPath();
          x.arc(i * 32 + 16, j * 32 + 16, r, 0, 7);
          x.fill();
        }
    },
    bricks(x, c, R) {
      for (let j = 0; j < 12; j++)
        for (let i = -1; i < 6; i++) {
          if (i === -1 && !(j % 2)) continue;
          const k = rngOf(j + '-' + ((i + 6) % 6))(),
            h = TT / 12,
            w = TT / 6;
          x.fillStyle = hex(blend(rgb(c[1]), rgb(c[2]), k));
          x.fillRect(i * w + (j % 2 ? w / 2 : 0) + 3, j * h + 3, w - 6, h - 6);
        }
    },
    leaves(x, c, R) {
      for (let i = 0; i < 34; i++) {
        const X = R() * TT,
          Y = R() * TT,
          a = R() * 6.28,
          r = 34 + R() * 34;
        x.fillStyle = c[1 + (i % 3)];
        around(x, () => {
          x.save();
          x.translate(X, Y);
          x.rotate(a);
          x.beginPath();
          x.moveTo(-r, 0);
          x.quadraticCurveTo(0, -r * 0.75, r, 0);
          x.quadraticCurveTo(0, r * 0.75, -r, 0);
          x.fill();
          x.strokeStyle = c[0];
          x.lineWidth = 3;
          x.beginPath();
          x.moveTo(-r, 0);
          x.lineTo(r * 0.7, 0);
          x.stroke();
          x.restore();
        });
      }
    },
    knit(x, c, R) {
      const n = 32,
        s = TT / n;
      for (let j = -1; j <= n; j++)
        for (let i = 0; i < n; i++) {
          const J = (j + n) % n,
            a = J % 16,
            d = Math.abs((i % 16) - 7.5) + Math.abs(a - 7.5);
          x.fillStyle = c[a === 0 || a === 15 ? 3 : d < 3.2 ? 1 : d > 5 && d < 7 ? 2 : 0];
          for (const q of [-1, 1]) {
            x.beginPath();
            x.ellipse((i + 0.5) * s + q * s * 0.22, (j + 0.5) * s, s * 0.24, s * 0.62, q * -0.45, 0, 7);
            x.fill();
          }
        }
    },
    bolts(x, c, R) {
      for (let i = 0; i < 16; i++) {
        const X = ((i % 4) + 0.5 + ((i >> 2) % 2) * 0.5) * 128,
          Y = ((i >> 2) + 0.5) * 128,
          s = 46 + R() * 14;
        x.fillStyle = c[1 + (i % 3)];
        around(x, () => {
          poly(
            x,
            [
              [0.1, -1],
              [-0.55, 0.15],
              [-0.08, 0.15],
              [-0.25, 1],
              [0.55, -0.25],
              [0.08, -0.25],
              [0.4, -1],
            ].map(([u, v]) => [X + u * s, Y + v * s]),
          );
          x.fill();
        });
      }
    },
    splats(x, c, R) {
      for (let i = 0; i < 20; i++) {
        const X = R() * TT,
          Y = R() * TT,
          r = 18 + R() * 34,
          s = R() * 1e9;
        x.fillStyle = c[1 + (i % 3)];
        around(x, () => {
          const q = rngOf(s);
          x.beginPath();
          x.arc(X, Y, r, 0, 7);
          x.fill();
          for (let k = 0; k < 11; k++) {
            const a = q() * 6.28,
              d = r * (0.9 + q() * 0.9),
              z = r * (0.08 + q() * 0.22);
            x.beginPath();
            x.arc(X + Math.cos(a) * d, Y + Math.sin(a) * d, z, 0, 7);
            x.fill();
            x.lineWidth = z;
            x.strokeStyle = x.fillStyle;
            x.beginPath();
            x.moveTo(X, Y);
            x.lineTo(X + Math.cos(a) * d, Y + Math.sin(a) * d);
            x.stroke();
          }
        });
      }
    },
    marble(x, c, R, S) {
      const f = cloud(R, 3, 5),
        g = cloud(R, 4, 4),
        q = c.map(rgb);
      pixels(x, S, (u, v) => {
        const a = Math.abs(f(u, v) - 0.5) * 2,
          b = Math.abs(g(u, v) - 0.5) * 2;
        return blend(blend(blend(q[0], q[1], g(u, v) * 1.4 - 0.4), q[2], 1 - a * 9), q[3], (1 - b * 22) * 0.9);
      });
    },
    rust(x, c, R, S) {
      const f = cloud(R, 4, 6),
        g = cloud(R, 9, 4),
        q = c.map(rgb);
      pixels(x, S, (u, v) => {
        const a = f(u, v),
          b = g(u, v);
        return a > 0.55 ? blend(q[2], q[3], (b - 0.35) * 2.5) : blend(q[a > 0.52 ? 1 : 0], q[1], (b - 0.5) * 1.2);
      });
    },
    neon(x, c, R) {
      for (const [w, a] of [
        [16, 0.18],
        [8, 0.35],
        [3, 1],
      ]) {
        x.globalAlpha = a;
        x.lineWidth = w;
        for (let i = 0; i < 9; i++) {
          x.strokeStyle = c[1 + (i % 4 === 0)];
          x.beginPath();
          x.moveTo(i * 64, 0);
          x.lineTo(i * 64, TT);
          x.moveTo(0, i * 64);
          x.lineTo(TT, i * 64);
          x.stroke();
        }
      }
      x.globalAlpha = 1;
    },
    plates(x, c, R) {
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++) {
          x.fillStyle = hex(blend(rgb(c[0]), rgb(c[1]), R()));
          x.fillRect(i * 128, j * 128, 128, 128);
          x.strokeStyle = c[2];
          x.lineWidth = 5;
          x.strokeRect(i * 128, j * 128, 128, 128);
          x.fillStyle = c[3];
          for (const [a, b] of [
            [16, 16],
            [112, 16],
            [16, 112],
            [112, 112],
          ]) {
            x.beginPath();
            x.arc(i * 128 + a, j * 128 + b, 5, 0, 7);
            x.fill();
          }
        }
    },
    flames(x, c, R) {
      [
        [1, 512, 190],
        [2, 512, 130],
        [3, 512, 72],
      ].forEach(([k, y, h], n) => {
        x.fillStyle = c[k];
        x.beginPath();
        x.moveTo(0, y);
        for (let i = 0; i < 8; i++) {
          const X = i * 64;
          x.lineTo(X, y - h * 0.35);
          x.bezierCurveTo(X + 6, y - h, X + 46, y - h * 0.9, X + 34 + n * 4, y - h * 1.75 - ((i * 37) % 60));
          x.bezierCurveTo(X + 74, y - h, X + 40, y - h * 0.6, X + 64, y - h * 0.35);
        }
        x.lineTo(TT, y);
        x.fill();
      });
    },
  };
  Object.assign(PATTERN, {
    // materials
    polished(x, c, R, S) {
      const f = cloud(R, 2, 2),
        q = c.map(rgb);
      pixels(x, S, (u, v) => {
        const h = Math.sin((v * 2 + f(u, v) * 1.1) * 6.2832) * 0.5 + 0.5;
        return h > 0.8 ? blend(q[1], q[3], (h - 0.8) * 5) : h > 0.4 ? blend(q[0], q[1], (h - 0.4) * 2.5) : blend(q[2], q[0], h * 2.5);
      });
    },
    brushed(x, c, R, S) {
      const l = Float32Array.from({ length: S }, R),
        q = c.map(rgb),
        f = lattice(6, R);
      pixels(x, S, (u, v) => {
        const i = (v * S) | 0;
        return blend(blend(q[0], q[1], (l[i] * 0.6 + l[(i + 1) % S] * 0.4) * 0.75), q[2], Math.max(0, f(u, v) - 0.45) * 0.9);
      });
    },
    hammered(x, c, R, S) {
      const f = cells(R, 9),
        q = c.map(rgb);
      pixels(x, S, (u, v) => {
        const [a, b, i] = f(u, v),
          e = b - a;
        return e < 0.12 ? blend(q[2], q[0], e / 0.12) : blend(blend(q[0], q[1], i * 0.8), q[3], Math.max(0, 0.42 - a) * 1.1);
      });
    },
    planks(x, c, R, S) {
      const g = lattice(8, R),
        l = Array.from({ length: 5 }, R),
        n = cloud(R, 4, 3),
        q = c.map(rgb);
      pixels(x, S, (u, v) => {
        const p = u * 5,
          i = p | 0,
          e = Math.min(p - i, 1 - p + i),
          w = Math.sin((g((u * 3) % 1, v) * 5 + n(u, v) * 9 + p * 5) * 3) * 0.5 + 0.5;
        return e < 0.035 ? q[2] : blend(blend(q[0], q[1], l[i] * 0.7), q[2], w * 0.32);
      });
    },
    leather(x, c, R, S) {
      const f = cells(R, 24),
        n = cloud(R, 3, 3),
        q = c.map(rgb);
      pixels(x, S, (u, v) => {
        const [a, b] = f(u, v);
        return blend(blend(q[0], q[1], n(u, v)), q[2], 1 - (b - a) * 4.5);
      });
    },
    stone(x, c, R, S) {
      const f = cloud(R, 5, 6),
        g = cells(R, 4),
        q = c.map(rgb);
      pixels(x, S, (u, v) => {
        const n = f(u, v),
          [a, b] = g(u + n * 0.05, v + n * 0.05);
        return b - a < 0.035 ? q[2] : blend(blend(q[0], q[1], (n - 0.3) * 2.2), q[3], (n - 0.62) * 3);
      });
    },
    glitter(x, c, R, S) {
      const q = c.map(rgb);
      pixels(x, S, () => {
        const r = R();
        return r > 0.965 ? q[3] : r > 0.8 ? q[1] : r < 0.22 ? q[2] : q[0];
      });
      for (let i = 0; i < 60; i++) {
        const X = R() * TT,
          Y = R() * TT,
          r = 2 + R() * 6;
        x.fillStyle = c[3];
        around(x, () => {
          poly(x, [
            [X, Y - r],
            [X + r * 0.2, Y - r * 0.2],
            [X + r, Y],
            [X + r * 0.2, Y + r * 0.2],
            [X, Y + r],
            [X - r * 0.2, Y + r * 0.2],
            [X - r, Y],
            [X - r * 0.2, Y - r * 0.2],
          ]);
          x.fill();
        });
      }
    },
    tread(x, c) {
      for (let j = 0; j < 8; j++)
        for (let i = 0; i < 8; i++) {
          x.save();
          x.translate(i * 64 + 32, j * 64 + 32);
          x.rotate((i + j) % 2 ? 0.785 : -0.785);
          for (const [o, k] of [
            [3, 2],
            [0, 1],
            [-2, 3],
          ]) {
            x.globalAlpha = k === 3 ? 0.5 : 1;
            x.fillStyle = c[k];
            x.beginPath();
            x.ellipse(o, o, k === 3 ? 20 : 27, k === 3 ? 3 : 8, 0, 0, 7);
            x.fill();
          }
          x.restore();
        }
    },
    quilt(x, c, R, S) {
      const q = c.map(rgb);
      pixels(x, S, (u, v) => {
        const a = ((((u + v) * 5) % 1) + 1) % 1,
          b = ((((u - v) * 5) % 1) + 1) % 1,
          e = Math.min(a, 1 - a, b, 1 - b),
          h = (a - b) * 0.5 + 0.5;
        return e < 0.03 ? q[2] : blend(blend(q[2], q[0], e * 5), q[1], e > 0.1 ? (1 - h) * 0.7 : 0);
      });
    },
    gems(x, c, R) {
      const s = 128;
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++) {
          const X = i * s + 64,
            Y = j * s + 64,
            o = (t, r) => [X + Math.cos(t) * r, Y + Math.sin(t) * r];
          for (let k = 0; k < 8; k++) {
            const a = k * 0.7854 + 0.3927,
              b = a + 0.7854;
            x.fillStyle = c[[1, 0, 2, 2, 0, 1, 3, 1][(k + 5) % 8]];
            poly(x, [o(a, 60), o(b, 60), o(b, 32), o(a, 32)]);
            x.fill();
          }
          x.fillStyle = c[(i + j) % 2];
          poly(
            x,
            Array.from({ length: 8 }, (_, k) => o(k * 0.7854 + 0.3927, 32)),
          );
          x.fill();
        }
    },
    velvet(x, c, R, S) {
      const f = cloud(R, 3, 3),
        g = cloud(R, 40, 2),
        q = c.map(rgb);
      pixels(x, S, (u, v) => blend(blend(q[2], q[0], f(u, v) * 1.5 - 0.1), q[1], (f(v, u) - 0.5) * 2 + (g(u, v) - 0.5) * 0.5));
    },
    holo(x, c, R, S) {
      const f = cloud(R, 2, 3),
        q = c.map(rgb);
      pixels(x, S, (u, v) => {
        const h = ((((f(u, v) * 7) % 1) + 1) % 1) * 4,
          i = h | 0;
        return blend(q[i % 4], q[(i + 1) % 4], h - i);
      });
    },
  });
  /* [name, pattern, colours, group] */
  const TEX2 = [
    ['Polished Gold', 'polished', '#d99a1c #f7cf55 #7a4c06 #fffbe0', 'Metal'],
    ['Rose Gold', 'polished', '#c9806a #efb8a2 #6e3427 #fff3ec', 'Metal'],
    ['Silver', 'polished', '#a3adb5 #d7dee3 #4d565d #ffffff', 'Metal'],
    ['Black Chrome', 'polished', '#2c3036 #5b646e #0b0c0e #dfe8f2', 'Metal'],
    ['Brushed Gold', 'brushed', '#c98d1e #f0c65c #ffe9a8 #ffffff', 'Metal'],
    ['Brushed Steel', 'brushed', '#7f8a92 #bcc5cb #e8edf0 #ffffff', 'Metal'],
    ['Hammered Gold', 'hammered', '#c98a18 #eebd45 #6d4405 #fff0b0', 'Metal'],
    ['Hammered Copper', 'hammered', '#a9552b #d98452 #4d210d #ffd9bd', 'Metal'],
    ['Tread Plate', 'tread', '#7b858c #aab4ba #3c4348 #ffffff', 'Metal'],
    ['Gold Tread', 'tread', '#c98d1e #f2c14e #6b4306 #fff4cf', 'Metal'],
    ['Oak', 'planks', '#b9803f #d6a261 #5e3a17 #ffffff', 'Wood'],
    ['Walnut', 'planks', '#6b4226 #8a5a36 #2e1a0d #ffffff', 'Wood'],
    ['Driftwood', 'planks', '#a8a294 #c9c4b6 #5d584c #ffffff', 'Wood'],
    ['Red Timber', 'planks', '#a33a26 #c65a3c #451109 #ffffff', 'Wood'],
    ['Saddle', 'leather', '#9a5a2b #b97845 #4a260d #ffffff', 'Cloth'],
    ['Black Leather', 'leather', '#2b2927 #45413d #0f0e0d #ffffff', 'Cloth'],
    ['Royal Quilt', 'quilt', '#6b2fb3 #a673ea #32105f #ffffff', 'Cloth'],
    ['Rose Quilt', 'quilt', '#d8547e #f79ab5 #7d1f41 #ffffff', 'Cloth'],
    ['Red Velvet', 'velvet', '#a3142b #df3f55 #4d0412 #ffffff', 'Cloth'],
    ['Blue Velvet', 'velvet', '#1c3c9a #4d78e0 #08143f #ffffff', 'Cloth'],
    ['Granite', 'stone', '#7d7f82 #a4a6a8 #3a3b3d #dedfe0', 'Stone'],
    ['Sandstone', 'stone', '#c9a66b #e2c692 #7d5f31 #fff0cf', 'Stone'],
    ['Gold Glitter', 'glitter', '#d79b22 #f7cd58 #8d5a08 #ffffff', 'Gems'],
    ['Pink Glitter', 'glitter', '#e0589a #ff9ac8 #97265e #ffffff', 'Gems'],
    ['Rubies', 'gems', '#c3122f #f0506a #6e0417 #ffc4cd', 'Gems'],
    ['Sapphires', 'gems', '#1c56c9 #5a93f2 #0a2566 #cfe2ff', 'Gems'],
    ['Emeralds', 'gems', '#10894b #43c783 #054324 #c9f7de', 'Gems'],
    ['Oil Slick', 'holo', '#7a5cff #33d6c6 #ffe27a #ff7ab8', 'Gems'],
    ['Ice Cream', 'holo', '#ffd1e3 #d2f5e8 #fff3c9 #cfdcff', 'Gems'],
    ['Moss Yard', 'plain', '#5d7a3a #48622e #48622e #8aa653', 'Plain'],
    ['Brick Red', 'plain', '#b2352b #8d231e #8d231e #e0665a', 'Plain'],
    ['Harbour', 'plain', '#2f6ea8 #214f80 #214f80 #77aee0', 'Plain'],
    ['Buttercup', 'plain', '#f2b01e #d38c0c #d38c0c #ffe08a', 'Plain'],
    ['Chalk', 'plain', '#e6e4da #c4c2b6 #c4c2b6 #ffffff', 'Plain'],
    ['Soot', 'plain', '#33373a #202325 #202325 #6a7276', 'Plain'],
    ['Orchard', 'blobs', '#7d8f4c #4c6130 #2e3b22 #b7b073', 'Camo'],
    ['Dry Lake', 'blobs', '#d2b27c #a9814e #7a5a36 #ecd9ae', 'Camo'],
    ['Snowmelt', 'blobs', '#e8edf0 #a9b9c4 #6c808e #ffffff', 'Camo'],
    ['Jam Jar', 'blobs', '#d94a6a #8e1f43 #f6a5b4 #54122a', 'Camo'],
    ['Low Signal', 'pixels', '#6f7f5a #4b5a3c #93a27a #2c3626', 'Camo'],
    ['Night Shift', 'pixels', '#2b3550 #1b2236 #455582 #7ea0e0', 'Camo'],
    ['Lava Bits', 'pixels', '#3a1c18 #b3351d #211010 #ffb02e', 'Camo'],
    ['Broken Glass', 'splinter', '#cfd8d4 #6d8f8a #2f5553 #f2b84b', 'Camo'],
    ['Papercut', 'splinter', '#f4efe2 #e4572e #29335c #f3a712', 'Camo'],
    ['Sour Claw', 'claws', '#e9c21c #1f1d16 #7a5d00 #fff3b0', 'Bold'],
    ['Mint Claw', 'claws', '#9fe0c4 #14493c #2f8f74 #ffffff', 'Bold'],
    ['Road Work', 'hazard', '#ffc21a #1d1d1d #1d1d1d #ffffff', 'Bold'],
    ['Peppermint', 'hazard', '#fbf5ef #d3233b #d3233b #ffffff', 'Bold'],
    ['Marching Up', 'chevrons', '#24364b #f08a24 #f6d7a8 #ffffff', 'Bold'],
    ['Lagoon Steps', 'chevrons', '#0f5e68 #20a39e #bfe9dc #ffffff', 'Bold'],
    ['Hive Floor', 'hexes', '#c98612 #f4b92a #8a5506 #fff0a8', 'Bold'],
    ['Blue Cells', 'hexes', '#1d2f4a #2f5d95 #152238 #54d6ff', 'Bold'],
    ['Carp Skin', 'scales', '#e2652a #ffb27a #7c2a0c #ffffff', 'Nature'],
    ['Sea Skin', 'scales', '#168a86 #7fe3cf #0a4146 #ffffff', 'Nature'],
    ['Motherboard', 'circuit', '#0f4a35 #4fd18b #e8c65a #ffffff', 'Tech'],
    ['Copper Trace', 'circuit', '#24211f #d17a3f #f3c08f #ffffff', 'Tech'],
    ['Slow Tide', 'waves', '#0e3f66 #1c78a8 #69bfd8 #e7f7f7', 'Nature'],
    ['Sherbet', 'waves', '#fff1d8 #ff8fa3 #ffc75f #8bd3c7', 'Nature'],
    ['Picnic', 'tartan', '#e9e2d0 #c0392b #2c3e50 #f1c40f', 'Cloth'],
    ['Pine Kilt', 'tartan', '#1f4d3a #0f2a3c #2f7a55 #f2c84b', 'Cloth'],
    ['Hill Map', 'contour', '#e8dcc0 #b9c99a #8d7248 #5d4526', 'Nature'],
    ['Deep Chart', 'contour', '#0b2545 #1b4e7a #5fa8d3 #cae9ff', 'Nature'],
    ['Hot Crust', 'embers', '#221a18 #3a2a25 #ff5a14 #ffe06a', 'Nature'],
    ['Toxic Crust', 'embers', '#16201a #26382c #3fdc3a #eaff8a', 'Nature'],
    ['Cold Snap', 'frost', '#5aa9d6 #a9dcf2 #2f6f9f #ffffff', 'Gems'],
    ['Amethyst', 'frost', '#6a3fa0 #a87be0 #351a5e #f0dcff', 'Gems'],
    ['Folded Sky', 'facets', '#3f7fbf #8fc7ea #26507f #f4fbff', 'Bold'],
    ['Folded Dusk', 'facets', '#b0416a #f28f6b #4a2558 #ffd59a', 'Bold'],
    ['Kitchen Floor', 'terrazzo', '#ece7df #c8553d #588b8b #f2c57c', 'Stone'],
    ['Parade', 'starry', '#24407a #f6c945 #ffffff #e24b4b', 'Bold'],
    ['Woven Black', 'carbon', '#17191b #2a2e31 #4a5055 #ffffff', 'Tech'],
    ['Woven Gold', 'carbon', '#7a5410 #b98322 #f4cf6b #ffffff', 'Tech'],
    ['Comic Dots', 'dots', '#ffe14d #e8372c #1f6fd0 #ffffff', 'Bold'],
    ['Old Wall', 'bricks', '#cbbfae #9c4a35 #c26a4a #ffffff', 'Stone'],
    ['Hedge', 'leaves', '#23412a #3d7a3f #6fae4e #b6d16a', 'Nature'],
    ['Autumn', 'leaves', '#5a2f1a #c8621b #e6a32a #9c2f1f', 'Nature'],
    ['Winter Jumper', 'knit', '#a5282c #f7f1e3 #2d5f4a #e8c15a', 'Cloth'],
    ['Loud Storm', 'bolts', '#3b2a78 #ffd21f #8f6bff #ffffff', 'Bold'],
    ['Art Class', 'splats', '#f5f3ee #ff4f79 #29b6d8 #ffc928', 'Bold'],
    ['White Quarry', 'marble', '#eceae6 #d3cfc8 #8f8a85 #c9a45a', 'Stone'],
    ['Black Quarry', 'marble', '#17171b #2b2b33 #58586a #e0b65a', 'Stone'],
    ['Shipwreck', 'rust', '#4e7f86 #3a6168 #8a4320 #c9793a', 'Metal'],
    ['Arcade', 'neon', '#140f2e #ff3fb4 #29e6ff #ffffff', 'Tech'],
    ['Dockside', 'plates', '#7e8a90 #a3aeb3 #444c50 #e4e9eb', 'Metal'],
    ['Gold Plate', 'plates', '#d79a1c #f6cf5c #7c5207 #fff3c2', 'Metal'],
    ['Campfire', 'flames', '#1d1b26 #d4321c #f58a1f #ffe066', 'Nature'],
  ].map(([name, pat, c, group]) => ({ id: name.toLowerCase().replace(/ /g, '-'), name, pat, c: c.split(' '), group }));
  const TX = Object.fromEntries(TEX2.map((t) => [t.id, t]));
  function drawPattern(pat, col, S, seed) {
    const c = mk(S),
      x = c.getContext('2d');
    x.scale(S / TT, S / TT);
    x.fillStyle = col[0];
    x.fillRect(0, 0, TT, TT);
    PATTERN[pat](x, col, rngOf(seed), Math.min(S, 512));
    return c;
  }
  /* ---------- Gold Box editor: parts of the box ---------- */
  const E = (id) => document.getElementById(id),
    copy = (o) => JSON.parse(JSON.stringify(o));
  const SIDE = ['Front', 'Back', 'Left', 'Right', 'Top', 'Bottom'],
    AXIS = { '1-': 0, '1+': 1, '0-': 2, '0+': 3, '2+': 4, '2-': 5 }; // by game axis and direction
  let SPOT = [FACES[1][2], FACES[1][0], FACES[1][1], FACES[1][3], FACES[1][4], FACES[1][5]],
    LOOKAT = [
      [0, 0.12],
      [Math.PI, 0.12],
      [Math.PI / 2, 0.12],
      [-Math.PI / 2, 0.12],
      [0, 1.45],
      [0, -1.45],
    ];
  const HALF = 26.86,
    PANEL = 25.3,
    KP = 8; // half a side, half a panel, pixels per texture unit
  let PARTS = []; // one per model face: { id, kind, i, name, sides, uv, v }
  MODELS.beveled.forEach((f) => {
    const m = [0, 1, 2].map((k) => f.reduce((a, v) => a + v[k], 0) / f.length),
      big = Math.max(...m.map(Math.abs)),
      s = [0, 1, 2]
        .filter((k) => Math.abs(m[k]) > big * 0.5)
        .map((k) => AXIS[k + (m[k] > 0 ? '+' : '-')])
        .sort((a, b) => (a > 3 ? -1 : a) - (b > 3 ? -1 : b)),
      kind = 'sec'[s.length - 1],
      n = s.map((q, i) => (i ? SIDE[q].toLowerCase() : SIDE[q]));
    PARTS.push({
      kind,
      sides: s,
      i: kind === 's' ? s[0] : PARTS.filter((p) => p.kind === kind).length,
      name: kind === 's' ? n[0] + ' side' : n.join(' ') + (kind === 'e' ? ' edge' : ' corner'),
      uv: f.map((v) => [v[3] * 256, v[4] * 256]),
      v: f.map((v) => [v[0] / 75, v[2] / 75, -v[1] / 75]),
    });
  });
  PARTS.forEach((p) => {
    p.id = p.kind + p.i;
  });
  let PART = Object.fromEntries(PARTS.map((p) => [p.id, p])),
    IDS = (k) =>
      PARTS.filter((p) => p.kind === k)
        .sort((a, b) => a.i - b.i)
        .map((p) => p.id);

  /* ---------- Gold Box editor: the design ---------- */
  const surf = (t = 'keep') => ({
    t,
    c: TX[t] ? [...TX[t].c] : ['#d99a1c', '#7a4c06', '#f7cf55', '#fffbe0'],
    sc: 100,
    rot: 0,
    ox: 0,
    oy: 0,
    img: null,
  });
  const fin = () => ({ adj: { h: 0, s: 100, b: 0, c: 100 }, fx: { wear: 0, dirt: 0, shine: 0, dark: 0, grain: 0 } });
  const mkSide = () => ({ p: surf(), b: surf(), sh: 'soft', sz: 100, bw: 0, bc: '#f7cf55', bs: 'solid', deep: 35, ...fin(), L: [] });
  const mkEdge = () => ({ p: surf(), round: 60, n: 0, nc: '#fff0b0', ns: 100, ln: 0, lc: '#ffffff', ...fin() }),
    mkCorner = () => ({ p: surf(), round: 60, gem: 'none', gc: '#3fb4ff', gs: 100, ...fin() });
  const goldFresh = () => ({
      s: Array.from({ length: 6 }, mkSide),
      e: Array.from({ length: 12 }, mkEdge),
      c: Array.from({ length: 8 }, mkCorner),
    }),
    BLANK = JSON.stringify(goldFresh()),
    BLANK0 = JSON.parse(BLANK),
    freshBox = () => M.fresh();
  let B0 = goldFresh(),
    gOpen = false,
    sel3 = ['s0'],
    gTab = 'surface',
    layer = null,
    tool = 'move',
    live = false,
    target = 'p',
    group = 'Metal',
    lastSide = 's0';
  const PIX = {};
  let gU = [],
    gR = [],
    gWas = BLANK;
  const edited = () => within('gold', () => JSON.stringify(B0) !== BLANK);
  const get = (id) => B0[id[0]][+id.slice(1)],
    one = () => get(sel3[0]),
    kind = () => sel3[0][0];
  /* "Apply to all": while it is on, a change to one edge or corner goes to all 12 edges and all 8 corners */
  let applyAll = false,
    allMark = null;
  const spreading = () => applyAll && (kind() !== 's' || M !== GOLD),
    aims = () =>
      M !== GOLD
        ? spreading()
          ? [...new Set([...sel3, ...IDS('s')])]
          : sel3
        : spreading()
          ? [...new Set([...sel3, ...IDS('e'), ...IDS('c')])]
          : sel3,
    chosen = () => aims().map(get); // the clicked part always comes first
  const level = () => {
    if (spreading()) for (const o of chosen().slice(1)) o.p = copy(one().p);
  }; // same surface everywhere, so a new colour shows on every part
  const matchAll = () => {
    const s = one(),
      k = kind();
    for (const i of aims().slice(1)) {
      const o = get(i);
      for (const q of M !== GOLD ? ['p', 'adj', 'fx'] : i[0] === k ? Object.keys(s) : ['p', 'round', 'adj', 'fx']) o[q] = copy(s[q]);
    }
  }; // studs stay on edges, gems on corners
  const gMsg = (t = '', bad) => {
    E('gMsg').textContent = t;
    E('gMsg').className = bad ? 'bad' : '';
  };
  const step2 = () => {
    const n = JSON.stringify(B0);
    if (n === gWas) return;
    gU.push(gWas);
    if (gU.length > 100) gU.shift();
    gR.length = 0;
    gWas = n;
    if (M.tank) garage.paint = B0.paint;
    bar();
    studio.keep();
  };
  const bar = () => {
    if (draftOn()) return barMine();
    E('gUndo').disabled = !gU.length;
    E('gRedo').disabled = !gR.length;
  };
  const back = (a, b) => {
    if (draftOn()) return a === gU ? backMine(mU, mR) : backMine(mR, mU);
    if (!a.length) return;
    b.push(gWas);
    if (a === gU && gWas === allMark) applyAll = false;
    gWas = a.pop();
    B0 = JSON.parse(gWas);
    if (M.tank) garage.paint = B0.paint;
    if (!pickedLayer()) layer = null;
    gUI();
    paint3();
    studio.keep();
  };
  const lays = () => (M.flat ? B0.s[0] : one()),
    hosts = () => (M.flat ? [B0.s[0]] : chosen()); // a flat picture has one set of layers
  const pickedLayer = () => (kind() === 's' ? lays().L.find((l) => l.id === layer) : null);
  const sameLayers = () => (M === GOLD ? sel3.map(get) : hosts()).map((s) => s.L?.find((l) => l.id === layer)).filter(Boolean); // the same layer on every chosen side
  async function keepPic(src) {
    const i = await load(src),
      k = Math.min(1, 1024 / Math.max(i.width, i.height)),
      c = mk(Math.max(1, (i.width * k) | 0), Math.max(1, (i.height * k) | 0));
    c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
    const id = 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    PIX[id] = c;
    return id;
  }

  /* ---------- Gold Box editor: drawing the parts ---------- */
  const tiles = new Map();
  const tileOf = (t, c) => {
    if (TX[t].img != null) return (TX[t].pic ??= mk(8));
    const k = t + c;
    if (!tiles.has(k)) {
      if (tiles.size > 70) tiles.delete(tiles.keys().next().value);
      tiles.set(k, drawPattern(TX[t].pat, c, live ? 256 : 512, t));
      if (live) {
        const v = tiles.get(k);
        tiles.delete(k);
        return v;
      }
    }
    return tiles.get(k);
  };
  let under = {},
    underKey = null; // what the box looked like before this editor: the game box, a history look or your event paint
  const noPics = (k, v) =>
      (v && typeof v === 'object' && (v instanceof HTMLElement || ArrayBuffer.isView(v))) || k === 'gen' || k === 'dirty' || k === 'small'
        ? undefined
        : v,
    canvasNo = new WeakMap(),
    noOf = (c) => {
      if (!c) return 0;
      if (!canvasNo.has(c)) canvasNo.set(c, ++canvasLast);
      return canvasNo.get(c);
    };
  let canvasLast = 0;
  const stampOf = (d) =>
    (d ? JSON.stringify(d, noPics) + noOf(d.img) : '') +
    (() => {
      const r = 'b/' + (d ? d.skin : STD.gold) + '/0';
      return ROOMS.has(r) && changed(r) ? JSON.stringify(ROOMS.get(r).B0) : '';
    })();
  function under2(clean) {
    if (M.tank || M.whole) return underTank();
    if (M.flat) return M.pic;
    const d = designOf('gold'),
      now = stampOf(d);
    if (underKey !== now || !under.a) {
      underKey = now;
      under = {};
    }
    return (under[clean ? 'b' : 'a'] ??= (() => {
      if (!clean) return composeBase('gold', 2048);
      if (!d) {
        const c = mk(2048),
          x = c.getContext('2d');
        x.imageSmoothingQuality = 'high';
        x.drawImage(BASE.gold.clean, 0, 0, 2048, 2048);
        return c;
      }
      const o = { ...d, icons: false, num: '', mask: false, logo: false };
      const w = designs.gold;
      designs.gold = o;
      const had = w !== undefined;
      try {
        return composeBase('gold', 2048);
      } finally {
        if (had) designs.gold = w;
        else delete designs.gold;
      }
    })());
  }
  // fills w x h units round the middle with a surface. place() moves the texture so that (0,0) is the middle of the part
  function lay(x, s, w, h, place) {
    if (s.t === 'keep' || s.t === 'clean') {
      x.save();
      place(x);
      x.drawImage(under2(s.t === 'clean'), 0, 0, 256, 256);
      x.restore();
      return;
    }
    x.save();
    const R0 = Math.hypot(w, h) / 2;
    if (s.t === 'plain') {
      x.fillStyle = s.c[0];
      x.fillRect(-w, -h, 2 * w, 2 * h);
    } else if (s.t === 'grad') {
      const a = (s.rot * Math.PI) / 180 + Math.PI / 2,
        r = (((Math.abs(Math.cos(a)) * w + Math.abs(Math.sin(a)) * h) / 2) * s.sc) / 100,
        X = (s.ox / 100) * w,
        Y = (s.oy / 100) * h,
        g = x.createLinearGradient(X - Math.cos(a) * r, Y - Math.sin(a) * r, X + Math.cos(a) * r, Y + Math.sin(a) * r);
      g.addColorStop(0, s.c[0]);
      g.addColorStop(1, s.c[1]);
      x.fillStyle = g;
      x.fillRect(-w, -h, 2 * w, 2 * h);
    } else if (s.t === 'round') {
      const g = x.createRadialGradient(
        (s.ox / 100) * w,
        (s.oy / 100) * h,
        0,
        (s.ox / 100) * w,
        (s.oy / 100) * h,
        Math.max(0.1, (R0 * s.sc) / 100),
      );
      g.addColorStop(0, s.c[0]);
      g.addColorStop(1, s.c[1]);
      x.fillStyle = g;
      x.fillRect(-w, -h, 2 * w, 2 * h);
    } else {
      const im = s.t === 'img' ? PIX[s.img] : tileOf(s.t, s.c);
      if (im) {
        const far = M !== GOLD && s.t !== 'img',
          t = TX[s.t];
        if (far) place(x);
        const u = ((!far ? 54 : t.img != null && (M.tank || M.whole) ? (Math.min(t.px, t.py) * 256) / M.px : 110) * s.sc) / 100;
        x.translate((s.ox / 100) * 54, (s.oy / 100) * 54);
        x.rotate((s.rot * Math.PI) / 180);
        const p = x.createPattern(im, 'repeat'),
          q = u / Math.min(im.width, im.height);
        p.setTransform(new DOMMatrix().translate((-im.width * q) / 2, (-im.height * q) / 2).scale(q));
        x.fillStyle = p;
        x.imageSmoothingQuality = 'high';
        x.fillRect(-420, -420, 840, 840);
      }
    }
    x.restore();
  }
  const PSHAPE = {
    soft: 'Soft',
    square: 'Square',
    circle: 'Circle',
    cut: 'Cut corners',
    diamond: 'Diamond',
    hexagon: 'Hexagon',
    shield: 'Badge',
    scoop: 'Ticket',
  };
  function panelPath(s) {
    const r = (PANEL * s.sz) / 100,
      p = new Path2D(),
      P = (a) => {
        a.forEach((q) => p.lineTo(q[0] * r, q[1] * r));
        p.closePath();
      };
    if (s.sh === 'soft') p.roundRect(-r, -r, 2 * r, 2 * r, r * 0.356);
    if (s.sh === 'square') p.rect(-r, -r, 2 * r, 2 * r);
    if (s.sh === 'circle') p.arc(0, 0, r, 0, 7);
    if (s.sh === 'cut')
      P([
        [-0.65, -1],
        [0.65, -1],
        [1, -0.65],
        [1, 0.65],
        [0.65, 1],
        [-0.65, 1],
        [-1, 0.65],
        [-1, -0.65],
      ]);
    if (s.sh === 'diamond')
      P([
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ]);
    if (s.sh === 'hexagon')
      P([
        [-0.5, -0.87],
        [0.5, -0.87],
        [1, 0],
        [0.5, 0.87],
        [-0.5, 0.87],
        [-1, 0],
      ]);
    if (s.sh === 'shield') {
      p.moveTo(-r, -r);
      p.lineTo(r, -r);
      p.lineTo(r, r * 0.2);
      p.quadraticCurveTo(r * 0.85, r * 0.75, 0, r);
      p.quadraticCurveTo(-r * 0.85, r * 0.75, -r, r * 0.2);
      p.closePath();
    }
    if (s.sh === 'scoop') {
      const q = r * 0.32;
      p.moveTo(-r + q, -r);
      p.lineTo(r - q, -r);
      p.arc(r, -r, q, Math.PI, Math.PI / 2, true);
      p.lineTo(r, r - q);
      p.arc(r, r, q, -Math.PI / 2, Math.PI, true);
      p.lineTo(-r + q, r);
      p.arc(-r, r, q, 0, -Math.PI / 2, true);
      p.lineTo(-r, -r + q);
      p.arc(-r, -r, q, Math.PI / 2, 0, true);
      p.closePath();
    }
    return p;
  }
  function border(x, p, w, col, style) {
    if (!w) return;
    x.save();
    x.lineJoin = 'round';
    x.strokeStyle = col;
    const st = (lw, c, dash) => {
      x.lineWidth = lw;
      x.strokeStyle = c;
      x.setLineDash(dash ?? []);
      x.stroke(p);
    };
    if (style === 'solid') st(w, col);
    if (style === 'metal') {
      st(w, dark(col, 0.5));
      st(w * 0.78, col);
      st(w * 0.3, light(col, 0.65));
    }
    if (style === 'double') {
      st(w, col);
      st(w * 0.4, dark(col, 0.7));
    }
    if (style === 'dashed') {
      x.lineCap = 'butt';
      st(w, col, [w * 1.8, w * 1.3]);
    }
    if (style === 'rope') {
      st(w, dark(col, 0.45));
      x.lineCap = 'round';
      st(w * 0.72, col, [w * 0.35, w * 0.95]);
    }
    if (style === 'studs') {
      x.lineCap = 'round';
      st(w * 0.35, dark(col, 0.4));
      st(w, dark(col, 0.5), [0.01, w * 1.7]);
      st(w * 0.7, light(col, 0.35), [0.01, w * 1.7]);
    }
    if (style === 'neon') {
      x.shadowColor = col;
      x.shadowBlur = w * 14;
      st(w * 0.45, col);
      st(w * 0.45, col);
      x.shadowBlur = 0;
      st(w * 0.16, '#ffffff');
    }
    x.restore();
  }
  const BSTYLE = { solid: 'Plain line', metal: 'Metal', double: 'Double', dashed: 'Dashes', rope: 'Rope', studs: 'Studs', neon: 'Neon' };
  const fxPic = {};
  const fxMap = (n) =>
    (fxPic[n] ??= (() => {
      const S = 256,
        R = rngOf(n),
        f = cloud(R, n === 'grain' ? 64 : 4, n === 'grain' ? 2 : 6),
        g = cloud(R, 9, 4),
        c = mk(S),
        x = c.getContext('2d'),
        d = x.createImageData(S, S);
      for (let i = 0; i < S * S; i++) {
        const u = (i % S) / S,
          v = ((i / S) | 0) / S,
          a = f(u, v),
          b = g(u, v),
          q =
            n === 'dirt'
              ? [52, 36, 20, clamp((a - 0.38) * 850, 0, 230)]
              : n === 'grain'
                ? a > 0.5
                  ? [255, 255, 255, (a - 0.5) * 420]
                  : [0, 0, 0, (0.5 - a) * 420]
                : [196, 190, 176, a * 0.6 + b * 0.4 > 0.58 ? 235 : 0];
        d.data.set(q, i * 4);
      }
      x.putImageData(d, 0, 0);
      if (n === 'wear') {
        x.lineCap = 'round';
        for (let i = 0; i < 90; i++) {
          const X = R() * S,
            Y = R() * S,
            l = 6 + R() * 34,
            t = R() * 1.2 - 0.6;
          x.strokeStyle = R() > 0.5 ? '#d9d3c2cc' : '#241a10aa';
          x.lineWidth = 0.4 + R();
          x.beginPath();
          x.moveTo(X, Y);
          x.lineTo(X + Math.cos(t) * l, Y + Math.sin(t) * l);
          x.stroke();
        }
      }
      return c;
    })());
  function finish(c, part) {
    // effects and colour adjustments for one whole part
    const f = part.fx,
      a = part.adj,
      S = c.width,
      H = c.height;
    let x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    const M = Math.max(S, H);
    for (const [n, k] of [
      ['dirt', f.dirt],
      ['wear', f.wear],
      ['grain', f.grain],
    ])
      if (k) {
        x.globalAlpha = k / 100;
        x.globalCompositeOperation = n === 'dirt' ? 'multiply' : 'source-over';
        x.drawImage(fxMap(n), 0, 0, M, M);
      }
    x.globalCompositeOperation = 'source-over';
    x.globalAlpha = 1;
    if (f.shine) {
      const g = x.createLinearGradient(0, 0, S, H);
      [
        [0, 0.75],
        [0.28, 0.2],
        [0.3, 0],
        [0.46, 0],
        [0.48, 0.5],
        [0.56, 0.5],
        [0.58, 0],
        [1, 0],
      ].forEach(([o, v]) => g.addColorStop(o, `rgba(255,255,255,${(v * f.shine) / 100})`));
      x.fillStyle = g;
      x.fillRect(0, 0, S, H);
    }
    if (f.dark) {
      const g = x.createRadialGradient(S / 2, H / 2, M * 0.18, S / 2, H / 2, M * 0.62);
      g.addColorStop(0, '#0000');
      g.addColorStop(1, `rgba(0,0,0,${f.dark / 100})`);
      x.fillStyle = g;
      x.fillRect(0, 0, S, H);
    }
    if (a.h || a.s !== 100 || a.b || a.c !== 100) {
      const o = mk(S, H),
        y = o.getContext('2d');
      y.filter = `hue-rotate(${a.h}deg) saturate(${a.s}%) brightness(${100 + a.b}%) contrast(${a.c}%)`;
      y.drawImage(c, 0, 0);
      return o;
    }
    return c;
  }
  /* shapes in a square from -1 to 1 */
  const ngon = (n, t = 0, q = 1) => {
      const p = new Path2D();
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * Math.PI - Math.PI / 2 + t,
          r = i % 2 ? q : 1;
        p.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      p.closePath();
      return p;
    },
    sq = (d) => new Path2D(d);
  const SHAPES = {
    square: ['Square', () => sq('M-1 -1H1V1H-1Z')],
    rounded: [
      'Rounded',
      () => {
        const p = new Path2D();
        p.roundRect(-1, -1, 2, 2, 0.4);
        return p;
      },
    ],
    circle: [
      'Circle',
      () => {
        const p = new Path2D();
        p.arc(0, 0, 1, 0, 7);
        return p;
      },
    ],
    ring: [
      'Ring',
      () => {
        const p = new Path2D();
        p.arc(0, 0, 1, 0, 7);
        p.closePath();
        p.moveTo(0.68, 0);
        p.arc(0, 0, 0.68, 0, 7);
        return p;
      },
    ],
    half: ['Half circle', () => sq('M-1 .5A1 1 0 0 1 1 .5Z')],
    triangle: ['Triangle', () => sq('M0 -1L1 1H-1Z')],
    corner: ['Corner', () => sq('M-1 -1H1L-1 1Z')],
    diamond: ['Diamond', () => sq('M0 -1L1 0L0 1L-1 0Z')],
    penta: ['Pentagon', () => ngon(5)],
    hexa: ['Hexagon', () => ngon(6)],
    octa: ['Octagon', () => ngon(8, Math.PI / 8)],
    star5: ['Star', () => ngon(10, 0, 0.42)],
    star4: ['Sparkle', () => sq('M0 -1Q.12 -.12 1 0Q.12 .12 0 1Q-.12 .12 -1 0Q-.12 -.12 0 -1Z')],
    burst: ['Burst', () => ngon(32, 0, 0.76)],
    heart: ['Heart', () => sq('M0 .95C-1.35 .05 -1.1 -.9 -.5 -.9C-.2 -.9 0 -.65 0 -.45C0 -.65 .2 -.9 .5 -.9C1.1 -.9 1.35 .05 0 .95Z')],
    bolt: ['Lightning', () => sq('M.2 -1L-.7 .15H-.08L-.3 1L.7 -.25H.08L.5 -1Z')],
    arrow: ['Arrow', () => sq('M0 -1L.95 0H.4V1H-.4V0H-.95Z')],
    chevron: ['Chevron', () => sq('M0 -.75L1 .2V.8L0 -.12L-1 .8V.2Z')],
    plus: ['Plus', () => sq('M-.33 -1H.33V-.33H1V.33H.33V1H-.33V.33H-1V-.33H-.33Z')],
    cross: ['Cross', () => sq('M-1 -.62L-.62 -1L0 -.38L.62 -1L1 -.62L.38 0L1 .62L.62 1L0 .38L-.62 1L-1 .62L-.38 0Z')],
    drop: ['Drop', () => sq('M0 -1C.35 -.45 .75 -.05 .75 .32A.75 .68 0 0 1 -.75 .32C-.75 -.05 -.35 -.45 0 -1Z')],
    leaf: ['Leaf', () => sq('M-.9 .9C-1 -.4 -.2 -1 .95 -.95C1 .3 .3 1 -.9 .9Z')],
    crown: ['Crown', () => sq('M-1 -.6L-.5 -.02L0 -.85L.5 -.02L1 -.6L.8 .8H-.8Z')],
    flag: ['Banner', () => sq('M-1 -.4H1L.72 0L1 .4H-1L-.72 0Z')],
    shieldy: ['Shield', () => sq('M0 -1C.3 -.8 .65 -.72 .9 -.72C.95 .1 .7 .7 0 1C-.7 .7 -.95 .1 -.9 -.72C-.65 -.72 -.3 -.8 0 -1Z')],
    frame: ['Frame', () => sq('M-1 -1H1V1H-1ZM-.8 -.8V.8H.8V-.8Z')],
    gemmy: ['Gem', () => sq('M-.6 -.75H.6L1 -.2L0 .9L-1 -.2Z')],
    cloudy: ['Cloud', () => sq('M-.6 .55A.42 .42 0 0 1 -.62 -.28A.5 .5 0 0 1 .25 -.42A.48 .48 0 0 1 .72 .55Z')],
  };
  let prize = null;
  const prizePic = () =>
    (prize ??= (() => {
      // cut out of the game file, without the loose specks around it
      const W = 208,
        H = 256,
        c = mk(W, H),
        x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(BASE.gold.i, 45, 0, W, H, 0, 0, W, H);
      const im = x.getImageData(0, 0, W, H),
        a = im.data,
        seen = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) {
        if (seen[i] || a[i * 4 + 3] < 12) continue;
        const l = [i];
        seen[i] = 1;
        for (let n = 0; n < l.length; n++) {
          const p = l[n],
            X = p % W;
          for (const q of [X && p - 1, X < W - 1 && p + 1, p - W, p + W])
            if (q > 0 && q < W * H && !seen[q] && a[q * 4 + 3] >= 12) {
              seen[q] = 1;
              l.push(q);
            }
        }
        if (l.length < 250) for (const p of l) a[p * 4 + 3] = 0;
      }
      x.putImageData(im, 0, 0);
      return c;
    })());
  ICON.prize = (x) => {
    if (BASE.gold?.i) {
      x.imageSmoothingQuality = 'high';
      x.drawImage(prizePic(), 0, 0, 208, 256, -26 / 20, -37.5 / 20, 52 / 20, 64 / 20);
    }
  }; // the game's own diamond with 1000
  const PICS = Object.keys(ICON).filter((k) => k !== 'tank'),
    iconName = (k) => (k === 'prize' ? 'Diamond and 1000' : k[0].toUpperCase() + k.slice(1)),
    FNT = [
      ['Rounded', '900 100px ' + FONT],
      ['Bold', '900 100px "Arial Black",Arial,sans-serif'],
      ['Narrow', '700 100px Bahnschrift,"Roboto Condensed","Arial Narrow",sans-serif'],
      ['Serif', '700 100px Georgia,serif'],
      ['Typewriter', '700 100px "Courier New",monospace'],
      ['Hand', '700 100px "Segoe Print","Comic Sans MS",cursive'],
    ];
  const meter = mk(4).getContext('2d');
  const textSize = (l) => {
    meter.font = FNT[l.font][1];
    const w = [...l.text].reduce((a, c) => a + meter.measureText(c).width + l.gap, -l.gap);
    return [Math.max(20, w), 100];
  };
  const fitText = (q) => {
    const [w, H] = textSize(q);
    q.h = Math.max(q.h, q.fh || 0);
    q.w = (q.h * w) / H;
    if (q.w > 46 && q.fh) {
      q.h *= 46 / q.w;
      q.w = 46;
    }
  }; // long words shrink until they fit, unless you set the size yourself
  const newLayer = (k, o = {}) => ({
    id: 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    k,
    name: '',
    x: 0,
    y: 0,
    w: 24,
    h: 24,
    rot: 0,
    fx: false,
    fy: false,
    fill: 'one',
    c: '#e5243b',
    c2: '#ffd045',
    tx: surf('polished-gold'),
    line: 0,
    lc: '#1b2420',
    op: 100,
    sh: 0,
    gl: 0,
    gc: '#ffd045',
    up: 0,
    mode: 'source-over',
    over: false,
    hide: false,
    lock: false,
    ...o,
  });
  function inkOf(x, l) {
    if (l.fill === 'two') {
      const g = x.createLinearGradient(0, -l.h / 2, 0, l.h / 2);
      g.addColorStop(0, l.c);
      g.addColorStop(1, l.c2);
      return g;
    }
    if (l.fill === 'tex' && TX[l.tx.t]) {
      const im = tileOf(l.tx.t, l.tx.c),
        p = x.createPattern(im, 'repeat'),
        q = (54 * l.tx.sc) / 100 / im.width;
      p.setTransform(new DOMMatrix().rotate(l.tx.rot).scale(q));
      return p;
    }
    return l.c;
  }
  function drawLayer(l, S) {
    // one layer on its own see-through canvas
    const c = mk(S),
      x = c.getContext('2d'),
      k = S / 64;
    x.scale(k, k);
    x.translate(32, 32);
    x.imageSmoothingQuality = 'high';
    x.lineJoin = 'round';
    if (l.k === 'draw') {
      x.lineCap = 'round';
      x.translate(l.x, l.y);
      x.rotate((l.rot * Math.PI) / 180);
      x.scale(((l.fx ? -1 : 1) * l.w) / 54, ((l.fy ? -1 : 1) * l.h) / 54);
      for (const s of l.st) {
        x.globalCompositeOperation = s.er ? 'destination-out' : 'source-over';
        x.strokeStyle = s.er ? '#000' : s.t ? inkOf(x, { fill: 'tex', tx: { ...surf(s.t), c: s.tc } }) : s.c;
        x.lineWidth = s.w;
        for (const m of s.m === 4
          ? [
              [1, 1],
              [-1, 1],
              [1, -1],
              [-1, -1],
            ]
          : s.m === 2
            ? [
                [1, 1],
                [-1, 1],
              ]
            : [[1, 1]]) {
          x.beginPath();
          const p = s.p;
          x.moveTo(p[0] * m[0], p[1] * m[1]);
          if (p.length === 2) x.lineTo(p[0] * m[0] + 0.01, p[1] * m[1]);
          for (let i = 2; i < p.length; i += 2) {
            const n = i + 2 < p.length;
            x.quadraticCurveTo(
              p[i] * m[0],
              p[i + 1] * m[1],
              (n ? (p[i] + p[i + 2]) / 2 : p[i]) * m[0],
              (n ? (p[i + 1] + p[i + 3]) / 2 : p[i + 1]) * m[1],
            );
          }
          x.stroke();
        }
      }
      return c;
    }
    x.translate(l.x, l.y);
    x.rotate((l.rot * Math.PI) / 180);
    x.scale(l.fx ? -1 : 1, l.fy ? -1 : 1);
    if (l.k === 'shape') {
      const p = new Path2D();
      p.addPath(SHAPES[l.sh2][1](), new DOMMatrix().scale(l.w / 2, l.h / 2));
      if (l.line) {
        x.lineWidth = l.line * 2;
        x.strokeStyle = l.lc;
        x.stroke(p);
      }
      if (l.fill !== 'none') {
        x.fillStyle = inkOf(x, l);
        x.fill(p, 'evenodd');
      } else if (l.line) {
        x.globalCompositeOperation = 'destination-out';
        x.fill(p, 'evenodd');
      }
    }
    if (l.k === 'icon') {
      x.save();
      x.scale(l.w / 2.1, l.h / 2.1);
      ICON[l.ic](x, l.c);
      x.restore();
    }
    if (l.k === 'pic' && PIX[l.img]) {
      const p = new Path2D();
      if (l.cutout && SHAPES[l.cutout]) {
        p.addPath(SHAPES[l.cutout][1](), new DOMMatrix().scale(l.w / 2, l.h / 2));
        if (l.line) {
          x.lineWidth = l.line * 2;
          x.strokeStyle = l.lc;
          x.stroke(p);
        }
        x.clip(p, 'evenodd');
      }
      x.drawImage(PIX[l.img], -l.w / 2, -l.h / 2, l.w, l.h);
    }
    if (l.k === 'text') {
      const [tw, th] = textSize(l),
        f = FNT[l.font][1];
      x.fillStyle = inkOf(x, l);
      const col = x.fillStyle;
      x.scale(l.w / tw, l.h / th);
      const q = l.h / th;
      x.font = f;
      x.textBaseline = 'middle';
      x.textAlign = 'center';
      x.lineWidth = (l.line * 2) / q;
      x.strokeStyle = l.lc;
      if (l.fill === 'two') {
        const g = x.createLinearGradient(0, -40, 0, 40);
        g.addColorStop(0, l.c);
        g.addColorStop(1, l.c2);
        x.fillStyle = g;
      } else if (l.fill === 'tex') {
        const im = tileOf(l.tx.t, l.tx.c),
          p = x.createPattern(im, 'repeat');
        p.setTransform(new DOMMatrix().scale((54 * l.tx.sc) / 100 / im.width / q));
        x.fillStyle = p;
      } else x.fillStyle = col;
      const b = (l.bend / 100) * Math.PI,
        pass = (fn) => {
          let a = -tw / 2;
          for (const ch of l.text) {
            const w = x.measureText(ch).width,
              m = a + w / 2;
            x.save();
            if (Math.abs(b) > 0.02) {
              const r = tw / b,
                t = m / r;
              x.translate(Math.sin(t) * r, r - Math.cos(t) * r - (r * (1 - Math.cos(b / 2))) / 2);
              x.rotate(t);
            } else x.translate(m, 0);
            fn(ch);
            x.restore();
            a += w + l.gap;
          }
        };
      if (l.line) pass((ch) => x.strokeText(ch, 0, 4));
      pass((ch) => x.fillText(ch, 0, 4));
    }
    return c;
  }
  const flat1 = (src, col, dx, dy) => {
    const c = mk(src.width),
      x = c.getContext('2d');
    x.drawImage(src, 0, 0);
    if (dx || dy) {
      x.globalCompositeOperation = 'destination-out';
      x.drawImage(src, dx, dy);
    }
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = col;
    x.fillRect(0, 0, c.width, c.height);
    return c;
  };
  const layerPics = new Map();
  function putLayer(x, l, S, clip) {
    // x is in units
    if (l.hide) return;
    const key = JSON.stringify(l) + S;
    let c = layerPics.get(key);
    if (!c) {
      c = drawLayer(l, S);
      if (l.up) {
        const o = mk(S),
          y = o.getContext('2d'),
          d = (((l.up / 100) * S) / 64) * 1.6;
        y.drawImage(c, 0, 0);
        y.globalCompositeOperation = 'source-atop';
        y.globalAlpha = 0.6;
        y.drawImage(flat1(c, '#ffffff', d, d), 0, 0);
        y.globalAlpha = 0.55;
        y.drawImage(flat1(c, '#000000', -d, -d), 0, 0);
        c = o;
      }
      if (layerPics.size > 60) layerPics.delete(layerPics.keys().next().value);
      layerPics.set(key, c);
    }
    x.save();
    if (!l.over) x.clip(clip);
    x.globalAlpha = 1 - (100 - l.op) / 100;
    x.globalCompositeOperation = l.mode;
    const k = S / 64;
    if (l.gl) {
      x.shadowColor = l.gc;
      x.shadowBlur = (l.gl / 100) * 9 * k;
      x.drawImage(c, -32, -32, 64, 64);
      x.drawImage(c, -32, -32, 64, 64);
    }
    if (l.sh) {
      x.shadowColor = '#000b';
      x.shadowBlur = (l.sh / 100) * 4 * k;
      x.shadowOffsetX = x.shadowOffsetY = (l.sh / 100) * 1.6 * k;
    }
    x.drawImage(c, -32, -32, 64, 64);
    x.restore();
  }
  function drawSide(i) {
    const s = B0.s[i],
      S = 64 * KP;
    let c = mk(S),
      x = c.getContext('2d');
    x.scale(KP, KP);
    x.translate(32, 32);
    x.imageSmoothingQuality = 'high';
    const [cx, cy, , , , turn] = SPOT[i],
      place = (y) => {
        y.rotate(-turn);
        y.translate(-cx, -cy);
      },
      clip = panelPath(s),
      same = s.p.t === 'keep' || s.p.t === 'clean';
    lay(x, s.b, 64, 64, place);
    x.save();
    x.clip(clip);
    lay(x, s.p, 2 * PANEL, 2 * PANEL, place);
    x.restore();
    for (const l of s.L) if (l.mode !== 'none') putLayer(x, l, S, clip);
    if (!same && s.deep) {
      x.save();
      x.clip(clip);
      x.strokeStyle = '#000';
      for (const [w, a] of [
        [7, 0.14],
        [4, 0.2],
        [1.6, 0.5],
      ]) {
        x.globalAlpha = (a * s.deep) / 60;
        x.lineWidth = w;
        x.stroke(clip);
      }
      x.restore();
    }
    border(x, clip, s.bw, s.bc, s.bs);
    return finish(c, s);
  }
  const boxOf = (p) => {
    const X = p.uv.map((q) => q[0]),
      Y = p.uv.map((q) => q[1]);
    return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)];
  };
  function drawEdge(p, s) {
    // local: long way is x (54 units), across is y (10 units)
    const [x0, y0, x1, y1] = boxOf(p),
      up = y1 - y0 > x1 - x0,
      W = 58,
      H = 14,
      c = mk(W * KP, H * KP),
      x = c.getContext('2d');
    x.scale(KP, KP);
    x.translate(W / 2, H / 2);
    x.imageSmoothingQuality = 'high';
    const place = (y) => {
      if (up) y.rotate(-Math.PI / 2);
      y.translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
    };
    lay(x, s.p, W, H, place);
    if (s.p.t !== 'keep' && s.p.t !== 'clean' && s.round) {
      const g = x.createLinearGradient(0, -5.1, 0, 5.1),
        a = s.round / 100;
      for (const [o, v] of [
        [0, -0.65],
        [0.22, -0.05],
        [0.42, 0.42],
        [0.55, 0.1],
        [0.8, -0.18],
        [1, -0.7],
      ])
        g.addColorStop(o, v < 0 ? `rgba(0,0,0,${-v * a})` : `rgba(255,255,255,${v * a})`);
      x.fillStyle = g;
      x.fillRect(-W / 2, -H / 2, W, H);
    }
    if (s.ln) {
      x.fillStyle = s.lc;
      x.fillRect(-W / 2, -s.ln / 2, W, s.ln);
    }
    for (let i = 0; i < s.n; i++) stud(x, ((i + 0.5) / s.n) * 53.7 - 26.85, 0, (2.6 * s.ns) / 100, s.nc);
    return { c: finish(c, s), up, W, H, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }
  const stud = (x, X, Y, r, col) => {
    x.fillStyle = dark(col, 0.7);
    x.beginPath();
    x.arc(X, Y, r * 1.15, 0, 7);
    x.fill();
    const g = x.createRadialGradient(X - r * 0.35, Y - r * 0.35, r * 0.1, X, Y, r);
    g.addColorStop(0, light(col, 0.8));
    g.addColorStop(0.5, col);
    g.addColorStop(1, dark(col, 0.4));
    x.fillStyle = g;
    x.beginPath();
    x.arc(X, Y, r, 0, 7);
    x.fill();
  };
  const GEMS = { none: 'None', stud: 'Round stud', cut: 'Cut gem', star: 'Star', heart: 'Heart', screw: 'Screw' };
  function drawCorner(p, s) {
    const [cx, cy] = [0, 1].map((k) => p.uv.reduce((a, q) => a + q[k], 0) / 3),
      W = 16,
      c = mk(W * KP),
      x = c.getContext('2d');
    x.scale(KP, KP);
    x.translate(W / 2, W / 2);
    x.imageSmoothingQuality = 'high';
    lay(x, s.p, W, W, (y) => y.translate(-cx, -cy));
    if (s.p.t !== 'keep' && s.p.t !== 'clean' && s.round) {
      const g = x.createRadialGradient(0, 0, 0.5, 0, 0, 7);
      g.addColorStop(0, `rgba(255,255,255,${s.round / 220})`);
      g.addColorStop(0.45, '#0000');
      g.addColorStop(1, `rgba(0,0,0,${s.round / 130})`);
      x.fillStyle = g;
      x.fillRect(-8, -8, 16, 16);
    }
    const r = (2.6 * s.gs) / 100;
    if (s.gem === 'stud') stud(x, 0, 0, r, s.gc);
    if (s.gem === 'cut') {
      x.save();
      x.scale(r / 9.4, r / 9.4);
      gemAt(x, 0, 0, s.gc);
      x.restore();
    }
    if (s.gem === 'star' || s.gem === 'heart') {
      x.save();
      x.scale(r * 1.15, r * 1.15);
      ICON[s.gem](x, s.gc);
      x.restore();
    }
    if (s.gem === 'screw') {
      stud(x, 0, 0, r, s.gc);
      x.strokeStyle = dark(s.gc, 0.75);
      x.lineWidth = r * 0.3;
      x.beginPath();
      x.moveTo(-r * 0.6, -r * 0.5);
      x.lineTo(r * 0.6, r * 0.5);
      x.stroke();
    }
    return { c: finish(c, s), cx, cy, W };
  }
  /* the whole texture, built from the parts */
  let cache = {},
    atlas = null;
  const partPic = (p) => {
    if (B0.z) zoneBase();
    const s = get(p.id),
      k = JSON.stringify(s) + (M !== GOLD && live ? '~' : ''),
      h = cache[p.id];
    if (h && h.k === k && h.u === underKey) return [h.v, false];
    const v = M !== GOLD ? drawPart(p) : p.kind === 's' ? drawSide(p.i) : p.kind === 'e' ? drawEdge(p, s) : drawCorner(p, s);
    cache[p.id] = { k, u: underKey, v };
    return [v, true];
  };
  const untouched = { s: JSON.stringify(mkSide()), e: JSON.stringify(mkEdge()), c: JSON.stringify(mkCorner()) };
  function buildAtlas() {
    if (M !== GOLD) return buildOther();
    under2(false);
    const S = 256 * KP,
      fresh = !atlas || atlas.u !== underKey;
    atlas ??= { c: mk(S) };
    atlas.u = underKey;
    const x = atlas.c.getContext('2d');
    let any = fresh;
    const pics = PARTS.map((p) => {
      const r = partPic(p);
      any ||= r[1];
      return r[0];
    });
    if (!any) return atlas.c;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.drawImage(under2(false), 0, 0, S, S);
    x.scale(KP, KP);
    x.imageSmoothingQuality = 'high';
    for (const grow of [0.7, 0])
      PARTS.forEach((p, j) => {
        if (JSON.stringify(get(p.id)) === untouched[p.kind]) {
          if (grow) return;
        }
        const v = pics[j],
          mx = p.uv.reduce((a, q) => a + q[0], 0) / p.uv.length,
          my = p.uv.reduce((a, q) => a + q[1], 0) / p.uv.length;
        x.save();
        x.beginPath();
        for (const [a, b] of p.uv) x.lineTo(a + Math.sign(a - mx) * grow, b + Math.sign(b - my) * grow);
        x.closePath();
        x.clip();
        if (p.kind === 's') {
          const [cx, cy, , , , t] = SPOT[p.i];
          x.translate(cx, cy);
          x.rotate(t);
          x.drawImage(v, -32, -32, 64, 64);
        } else if (p.kind === 'e') {
          x.translate(v.cx, v.cy);
          if (v.up) x.rotate(Math.PI / 2);
          x.drawImage(v.c, -v.W / 2, -v.H / 2, v.W, v.H);
        } else x.drawImage(v.c, v.cx - v.W / 2, v.cy - v.W / 2, v.W, v.W);
        x.restore();
      });
    return atlas.c;
  }
  setLooks();
  /* ---------- everything else from the game that opens in this same editor: drop zones, parachute, flags, tree, turrets and hulls ---------- */
  const GF = GAMEFILES,
    gPics = {},
    gameImg = (i) => (gPics[i] ??= load(GF[i])),
    raw16 = (s, T) => new T(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer);
  const PAINTS = [
      'My paints',
      'Circuits',
      'Garage paints',
      'Shop',
      'Containers',
      'Rewards',
      'Special',
      'Holidays',
      'Wars and events',
      'Game camo',
      'Energy',
      'Game art',
      'Animals',
      'One colour',
      'Flags',
      'Football countries',
      'Esports teams',
    ],
    DRAWN = ['Metal', 'Wood', 'Stone', 'Gems', 'Cloth', 'Nature', 'Camo', 'Tech', 'Bold', 'Plain'];
  for (const [name, g, f, w, h, own] of GAME.paint) {
    const t = {
      id:
        own ??
        'g-' +
          name
            .toLowerCase()
            .normalize('NFD')
            .replace(/[^a-z0-9 ]/g, '')
            .replace(/ /g, '-'),
      name,
      group: g,
      img: f,
      px: w,
      py: h,
      c: ['#ffffff', '#ffffff', '#ffffff', '#ffffff'],
    };
    TEX2.push(t);
    TX[t.id] = t;
  }
  const canvasOf = (i) => {
    const c = mk(i.width, i.height);
    c.getContext('2d').drawImage(i, 0, 0);
    return c;
  };
  const ready = (ids) =>
      Promise.all(
        [...new Set(ids)].map(async (t) => {
          const x = TX[t];
          if (x?.img != null) x.pic ??= canvasOf(await gameImg(x.img));
        }),
      ),
    usedIn = (json) => [...json.matchAll(/"(g-[a-z0-9-]+)"/g)].map((m) => m[1]);
  const LEVELS = GAME.t,
    HULLS = GAME.h;
  const garage = { paint: 'g-green', t: 'Railgun', tv: 3, h: 'Viking', hv: 3, whole: true, i: 'Mine 1', iv: 0 },
    tankId = (k) => `${k}/${garage[k]}/${garage[k + 'v']}`;
  const FLAT = {
    // name, picture, what it is
    'z/gold': ['Gold', 'gold', 'zone'],
    'z/crystals': ['Crystals', 'crystals', 'zone'],
    'z/repair': ['Repair', 'repair', 'zone'],
    'z/damage': ['Damage', 'damage', 'zone'],
    'z/nitro': ['Nitro', 'nitro', 'zone'],
    'z/armor': ['Armor', 'armor', 'zone'],
    'x/para': ['Parachute outside', 'para9', 'para'],
    'x/para_in': ['Parachute inside', 'para8', 'para'],
    'x/red': ['Red flag', 'red', 'flag'],
    'x/blue': ['Blue flag', 'blue', 'flag'],
    'x/tree': ['Tree', 'tree', 'tree'],
  };
  const ZONES = Object.keys(FLAT).filter((k) => k[0] === 'z'),
    EXTRAS = Object.keys(FLAT).filter((k) => k[0] === 'x');
  const areaOf = (id) => (id === 'gold' ? 'gold' : { z: 'zones', x: 'extras', t: 'turrets', h: 'hulls', b: 'gold', i: 'items' }[id[0]]),
    titleOf = (id) =>
      id === 'gold'
        ? 'Gold Box'
        : FLAT[id]
          ? id[0] === 'z'
            ? FLAT[id][0] + ' drop zone'
            : FLAT[id][0]
          : id[0] === 'b'
            ? LOOK[id.split('/')[1]].name
            : id.split('/')[1];
  const V3 = {
    sub: (a, b) => a.map((v, i) => v - b[i]),
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    unit: (a) => {
      const l = Math.hypot(...a) || 1;
      return a.map((v) => v / l);
    },
  };
  const triOf = (v, uv) => ({ v, uv, n: V3.unit(V3.cross(V3.sub(v[1], v[0]), V3.sub(v[2], v[0]))) });
  const softData = (T) => {
    let R = 0;
    for (const t of T) for (const p of t.v) R = Math.max(R, Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2]));
    const at = new Map(),
      q = 2000 / (R || 1),
      key = (p) => p.map((c) => Math.round(c * q)).join();
    for (const t of T)
      for (const p of t.v) {
        const k = key(p),
          l = at.get(k);
        l ? l.push(t.n) : at.set(k, [t.n]);
      }
    const o = [];
    for (const t of T)
      for (let i = 0; i < 3; i++) {
        const s = [0, 0, 0];
        for (const n of at.get(key(t.v[i])))
          if (n[0] * t.n[0] + n[1] * t.n[1] + n[2] * t.n[2] > 0.74) for (let k = 0; k < 3; k++) s[k] += n[k];
        const u = Math.hypot(...s) ? V3.unit(s) : t.n;
        o.push(...t.v[i], ...u, t.uv[i][0] / 256, t.uv[i][1] / 256);
      }
    return new Float32Array(o);
  };
  const meshData = (T) => {
    const o = [];
    for (const t of T) for (let i = 0; i < 3; i++) o.push(...t.v[i], ...t.n, t.uv[i][0] / 256, t.uv[i][1] / 256);
    return new Float32Array(o);
  };
  const mkPart = (det, solid) => ({
    p: surf(),
    b: surf(),
    sh: 'square',
    sz: 125,
    bw: 0,
    bc: '#f7cf55',
    bs: 'solid',
    deep: 0,
    det,
    ...fin(),
    L: [],
  });
  const geos = {}; // one shape is shared by several versions
  function geoOf(h) {
    return (geos[h] ??= (() => {
      const g = GAME.mod[h],
        v = raw16(g.v, Int16Array),
        t = raw16(g.t, Int16Array),
        f = raw16(g.f, Uint16Array),
        P = (i) => [-v[i * 3] / 10, v[i * 3 + 2] / 10, v[i * 3 + 1] / 10],
        U = (i) => [t[i * 2] / 32, t[i * 2 + 1] / 32];
      let at = 0;
      const all = {};
      g.p.forEach((p) => {
        all[p[0]] = (all[p[0]] || 0) + 1;
      });
      const parts = g.p.map(([side, no, n, box, turn, flip, metal, area], i) => {
        const T = [];
        for (let k = 0; k < n; k++, at += 3) T.push(triOf([f[at], f[at + 1], f[at + 2]].map(P), [f[at], f[at + 1], f[at + 2]].map(U)));
        const N = [0, 0, 0];
        for (const q of T) {
          const a = Math.hypot(...V3.cross(V3.sub(q.v[1], q.v[0]), V3.sub(q.v[2], q.v[0])));
          if (side !== 'Side' || q.n[0] > 0)
            q.n.forEach((w, j) => {
              N[j] += w * a;
            });
        }
        const E2 = new Map();
        for (const q of T)
          for (let j = 0; j < 3; j++) {
            const A = q.v[j],
              B = q.v[(j + 1) % 3],
              k = [A, B]
                .map((z) => z.map((w) => Math.round(w * 2)).join())
                .sort()
                .join('|');
            if (E2.has(k)) E2.set(k, null);
            else E2.set(k, [A, B, q.v[(j + 2) % 3]]);
          }
        return {
          id: 's' + i,
          kind: 's',
          i,
          sides: [],
          name: side + (all[side] > 1 ? ' ' + no : ''),
          tri: T,
          n: V3.unit(N),
          rim: [...E2.values()].filter(Boolean),
          box: box.map((q) => q * 256),
          turn: (turn * Math.PI) / 180,
          flip,
          metal,
          area,
        };
      });
      const m = [0, 1, 2].map((k) => {
        const a = parts.flatMap((p) => p.tri.flatMap((q) => q.v.map((w) => w[k])));
        return [Math.min(...a), Math.max(...a)];
      });
      return {
        h,
        parts,
        pts: Object.fromEntries(Object.entries(g.pts).map(([k, q]) => [k, [-q[0], q[2], q[1]]])),
        low: m.map((q) => q[0]),
        high: m.map((q) => q[1]),
      };
    })());
  }
  /* the pictures of one part never run over the neighbours: a mask per part, cut to the part's own piece of the texture */
  const AT = 4; // drawing pixels per texture unit (256 units), so 1024
  function triMask(p) {
    const [a, b, c, d] = p.box,
      x0 = Math.max(0, Math.floor(a - 1)),
      y0 = Math.max(0, Math.floor(b - 1)),
      w = Math.min(256, Math.ceil(c + 1)) - x0,
      h = Math.min(256, Math.ceil(d + 1)) - y0,
      m = mk(Math.max(1, w * AT), Math.max(1, h * AT)),
      x = m.getContext('2d');
    x.scale(AT, AT);
    x.translate(-x0, -y0);
    x.lineWidth = 0.8;
    x.lineJoin = 'round';
    for (const t of p.tri) {
      poly(x, t.uv);
      x.fill();
      x.stroke();
    }
    return { c: m, x0, y0, w, h };
  }
  const greyOf = (c) => {
    const S = 1024,
      soft = mk(S),
      y = soft.getContext('2d'),
      o = mk(S),
      z = o.getContext('2d', { willReadFrequently: true });
    y.filter = 'blur(26px)';
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (a || b) y.drawImage(c, a * 24, b * 24);
    y.drawImage(c, 0, 0);
    z.drawImage(c, 0, 0);
    const A = z.getImageData(0, 0, S, S),
      B = y.getImageData(0, 0, S, S).data,
      d = A.data;
    for (let i = 0; i < d.length; i += 4) {
      const v = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 + 14) / (B[i] * 0.3 + B[i + 1] * 0.59 + B[i + 2] * 0.11 + 14),
        q = clamp(127 + (v - 1) * 105, 20, 235);
      d[i] = d[i + 1] = d[i + 2] = q;
      d[i + 3] = 255;
    }
    z.putImageData(A, 0, 0);
    return o;
  }; // light and dark of a finished picture, without its colours
  async function tankModel(id) {
    const [k, n, v] = id.split('/'),
      [ver, h, det, lm] = GAME[k][n][v],
      g = geoOf(h),
      [d, l] = await Promise.all([gameImg(det), lm < 0 ? null : gameImg(lm)]),
      big = (i) => {
        const c = mk(1024),
          x = c.getContext('2d');
        x.imageSmoothingQuality = 'high';
        x.drawImage(i, 0, 0, 1024, 1024);
        return c;
      };
    const whole = lm < 0,
      m = {
        id,
        tank: whole ? undefined : k,
        whole: whole ? k : '',
        ver,
        name: n,
        geo: h,
        PARTS: g.parts,
        SPOT: g.parts.map((p) => {
          const [a, b, c, e] = p.box;
          return [(a + c) / 2, (b + e) / 2, 0, 0, 0, p.turn, Math.max(c - a, e - b, 4) / 54, p.flip];
        }),
        det: big(d),
        lm: l ? big(l) : greyOf(big(d)),
        px: d.width,
        file: det,
        g,
      };
    m.fresh = () => ({
      s: g.parts.map((p) => mkPart(whole ? (k === 'b' ? 30 : 70) : p.metal > 0.55 ? 15 : 100)),
      e: [],
      c: [],
      ...(!whole && { paint: garage.paint }),
    });
    const mid = k !== 'h' ? [0, 1, 2].map((q) => (g.low[q] + g.high[q]) / 2) : [0, 90, 0];
    m.scale = k !== 'h' ? (k === 'b' ? 2.1 : 1.9) / Math.max(...[0, 1, 2].map((q) => g.high[q] - g.low[q])) : 1 / 290;
    m.shift = mid.map((q) => -q * m.scale);
    return m;
  }
  const shadeOf = (x, m, a) => {
    x.globalCompositeOperation = 'hard-light';
    x.globalAlpha = a;
    x.drawImage(m, 0, 0, 256, 256);
    x.globalCompositeOperation = 'source-over';
    x.globalAlpha = 1;
  };
  function underTank() {
    if (M.whole) {
      underKey = 'game';
      return M.det;
    }
    const own = mineOf(B0.paint),
      k = B0.paint + (own ? '#' + TX[B0.paint].rev + live + (own.lie === 'wrap' ? garage.h + garage.hv : '') : '');
    if (underKey !== k || !under.a) {
      underKey = k;
      if (own) {
        under = { a: wearMine(own, M) };
        return under.a;
      }
      const c = mk(1024),
        x = c.getContext('2d'),
        t = TX[k] ?? TX['g-green'];
      x.scale(4, 4);
      if (t.pic) {
        const p = x.createPattern(t.pic, 'repeat'),
          q = ((t.px / t.pic.width) * 256) / M.px;
        p.setTransform(new DOMMatrix().scale(q));
        x.fillStyle = p;
      } else x.fillStyle = '#404822';
      x.fillRect(0, 0, 256, 256);
      shadeOf(x, M.lm, 1);
      x.drawImage(M.det, 0, 0, 256, 256);
      under = { a: c };
    }
    return under.a;
  }
  /* flat pictures: the parts are found by colour or place in the picture itself */
  const SPLIT = {
    zone: {
      names: ['Sign', 'Frame'],
      f: (u, v, r, g, b, W, H, id) => {
        const x = u - W / 2,
          y = v - H / 2;
        return +(Math.hypot(x, y) > W * (id === 'z/gold' ? 0.3 : 0.275));
      },
    },
    flag: {
      names: ['Cloth', 'Emblem', 'Frame and pole'],
      f: (u, v, r, g, b, W, H, id) => {
        const x = u / W,
          y = v / H,
          red = id === 'x/red' ? r > 120 && r > g * 1.7 && r > b * 1.7 && r - g > 70 : b > 60 && b > r * 1.35 && b > g * 1.08,
          em = Math.hypot(x - 0.5, (y - 0.29) * 2) < 0.3;
        return y > 0.56 || (!red && !em) ? 2 : em && !red ? 1 : 0;
      },
    },
    tree: { names: ['Tree'], f: () => 0 },
    para: { names: ['Panels 1', 'Panels 2'], f: (u, v) => Math.floor((Math.atan2(v - 256, u - 218) / Math.PI) * 6 + 12.5 - 0.5) % 2 },
  };
  async function flatModel(id) {
    const [, file, sort] = FLAT[id],
      im = await gameImg(GAME.mine[file]),
      W = im.width,
      H = im.height,
      S = SPLIT[sort];
    if (sort === 'zone') await zoneSigns();
    const a = mk(W, H),
      ax = a.getContext('2d', { willReadFrequently: true });
    ax.drawImage(im, 0, 0);
    const D = ax.getImageData(0, 0, W, H),
      d = D.data,
      N = S.names.length,
      lab = new Uint8Array(W * H),
      sum = Array.from({ length: N }, () => [0, 0]);
    for (let i = 0; i < W * H; i++) {
      const j = i * 4,
        q = (lab[i] = S.f(i % W, (i / W) | 0, d[j], d[j + 1], d[j + 2], W, H, id));
      sum[q][0] += (d[j] * 0.3 + d[j + 1] * 0.59 + d[j + 2] * 0.11) * d[j + 3];
      sum[q][1] += d[j + 3];
    }
    const k = 256 / Math.max(W, H),
      rect = [(256 - W * k) / 2, (256 - H * k) / 2, W * k, H * k],
      full = (c) => {
        const o = mk(1024),
          x = o.getContext('2d');
        x.imageSmoothingQuality = 'high';
        x.scale(4, 4);
        x.drawImage(c, ...rect);
        return o;
      };
    const grey = new ImageData(W, H);
    for (let i = 0; i < W * H; i++) {
      const j = i * 4,
        m = sum[lab[i]][0] / Math.max(1, sum[lab[i]][1]),
        v = ((d[j] * 0.3 + d[j + 1] * 0.59 + d[j + 2] * 0.11) / Math.max(8, m)) * 120;
      grey.data.set([v, v, v, d[j + 3]], j);
    }
    const gc = mk(W, H);
    gc.getContext('2d').putImageData(grey, 0, 0);
    const cuts = S.names.map((_, q) => {
      const c = mk(W, H),
        z = new ImageData(W, H);
      for (let i = 0; i < W * H; i++) if (lab[i] === q) z.data[i * 4 + 3] = 255;
      c.getContext('2d').putImageData(z, 0, 0);
      return { c: full(c), x0: 0, y0: 0, w: 256, h: 256 };
    });
    const uv = (x, y) => [rect[0] + x * rect[2], rect[1] + y * rect[3]];
    let T;
    if (sort === 'para') {
      const g = plain(GAME.para[id === 'x/para' ? 0 : 1]);
      T = g;
    } else {
      const w = W / Math.max(W, H),
        h = H / Math.max(W, H),
        q =
          sort === 'zone'
            ? [
                [-w, 0, -h],
                [w, 0, -h],
                [w, 0, h],
                [-w, 0, h],
              ]
            : [
                [-w, 2 * h, 0],
                [w, 2 * h, 0],
                [w, 0, 0],
                [-w, 0, 0],
              ],
        u = [uv(0, 0), uv(1, 0), uv(1, 1), uv(0, 1)];
      T = [triOf([q[0], q[2], q[1]], [u[0], u[2], u[1]]), triOf([q[0], q[3], q[2]], [u[0], u[3], u[2]])];
      if (T[0].n[1] < 0 || T[0].n[2] < 0)
        T.forEach((t) => {
          t.n = t.n.map((z) => -z);
        });
    }
    const parts = S.names.map((name, i) => ({
      id: 's' + i,
      kind: 's',
      i,
      sides: [],
      name,
      tri: i ? [] : T,
      n: sort === 'zone' ? [0, 1, 0] : [0, 0, 1],
      rim: [],
      box: [0, 0, 256, 256],
      metal: 0,
    }));
    const m = {
      id,
      flat: sort,
      name: titleOf(id),
      geo: id,
      W,
      H,
      rect,
      file,
      PARTS: parts,
      SPOT: parts.map(() => [128, 128, 0, 0, 0, 0, 256 / 54, 1]),
      pic: full(a),
      lm: full(gc),
      cuts,
      T,
      clear: sort !== 'para',
    };
    m.partAt = ([u, v]) => {
      const x = clamp(((u - rect[0]) / rect[2]) * W, 0, W - 1) | 0,
        y = clamp(((v - rect[1]) / rect[3]) * H, 0, H - 1) | 0;
      return parts[lab[y * W + x]];
    };
    m.fresh = () => ({ s: parts.map(() => mkPart(100)), e: [], c: [], ...(sort === 'zone' && { z: ZONE0(id) }) });
    if (sort === 'zone') {
      const at = m.partAt;
      m.partAt = (uv) => {
        if (!m.marks) return at(uv);
        const z = (room === id ? B0 : ROOMS.get(id).B0).z;
        return parts[
          z.ring !== 'none' && (z.mid === 'none' || Math.hypot(uv[0] - 128 - z.mx * 1.28, uv[1] - 128 - z.my * 1.28) > (74 * z.ms) / 100)
            ? 1
            : 0
        ];
      };
    }
    m.scale = sort === 'zone' ? 1 : sort === 'para' ? 1.9 / 440 : 0.8;
    m.shift = sort === 'zone' ? [0, -0.45, 0] : sort === 'para' ? [0, -0.1, 0] : [0, -0.8, 0];
    return m;
  }
  const plain = (g) => {
    const v = raw16(g.v, Int16Array),
      t = raw16(g.t, Int16Array),
      f = raw16(g.f, Uint16Array),
      T = [];
    for (let i = 0; i < f.length; i += 3)
      T.push(
        triOf(
          [0, 1, 2].map((k) => {
            const j = f[i + k] * 3;
            return [-v[j] / 10, v[j + 2] / 10, v[j + 1] / 10];
          }),
          [0, 1, 2].map((k) => {
            const j = f[i + k] * 2;
            return [t[j] / 8, t[j + 1] / 8];
          }),
        ),
      );
    return T;
  };
  const markOf = (p) => (M.marks ? { c: M.marks[p.i] } : maskOf(p)),
    maskOf = (p) => (M.cuts ? M.cuts[p.i] : (p.mask ??= triMask(p)));
  const placeOf = (i) => {
      const [cx, cy, , , , t, k, f] = SPOT[i];
      return (y) => {
        y.scale(f / k, 1 / k);
        y.rotate(-t);
        y.translate(-cx, -cy);
      };
    },
    putOf = (x, i) => {
      const [cx, cy, , , , t, k, f] = SPOT[i];
      x.translate(cx, cy);
      x.rotate(t);
      x.scale(f * k, k);
    };
  const sizeOf = (i) => clamp(Math.ceil((64 * SPOT[i][6] * AT) / 16) * 16, 96, 1216);
  function drawPart(p) {
    // one part of a turret, hull or flat picture, in the same 64 x 64 units as a side of the Gold Box
    if (M.pics) {
      M.pic = M.pics[p.i];
      M.lm = M.lms[p.i];
    }
    const s = B0.s[p.i],
      S = live ? Math.max(96, sizeOf(p.i) >> 1) : sizeOf(p.i),
      c = mk(S),
      x = c.getContext('2d'),
      place = placeOf(p.i);
    x.scale(S / 64, S / 64);
    x.translate(32, 32);
    x.imageSmoothingQuality = 'high';
    const from = (f) => {
      x.save();
      place(x);
      f();
      x.restore();
    };
    if (s.p.t === 'clean') return c;
    lay(x, s.p, 64, 64, place);
    if (s.p.t !== 'keep')
      from(() => {
        shadeOf(x, M.lm, M.flat || M.whole ? s.det / 100 : 1);
        if (M.tank && s.det) {
          x.globalAlpha = s.det / 100;
          x.drawImage(M.det, 0, 0, 256, 256);
        }
      });
    if (M.flat) {
      const o = finish(c, s),
        y = o.getContext('2d');
      y.setTransform(S / 64, 0, 0, S / 64, S / 2, S / 2);
      y.globalCompositeOperation = 'destination-in';
      place(y);
      y.drawImage(M.pic, 0, 0, 256, 256);
      return o;
    }
    if (s.L.some((l) => !l.hide)) {
      const clip = panelPath(s),
        m = mk(S),
        y = m.getContext('2d');
      y.scale(S / 64, S / 64);
      y.translate(32, 32);
      for (const l of s.L) {
        putLayer(x, l, S, clip);
        putLayer(y, { ...l, mode: 'source-over', gl: 0, sh: 0 }, S, clip);
      }
      const h = mk(S),
        z = h.getContext('2d');
      z.scale(S / 64, S / 64);
      z.translate(32, 32);
      z.save();
      place(z);
      z.drawImage(M.lm, 0, 0, 256, 256);
      z.restore();
      z.globalCompositeOperation = 'destination-in';
      z.drawImage(m, -32, -32, 64, 64);
      x.globalCompositeOperation = 'hard-light';
      x.globalAlpha = 0.75;
      x.drawImage(h, -32, -32, 64, 64);
      x.globalAlpha = 1;
      x.globalCompositeOperation = 'source-over';
    } // stickers get the same shading as the paint
    return finish(c, s);
  }
  const cleanPart = (p) => JSON.stringify(B0.s[p.i]) === (M.blanks ??= M.fresh().s.map((s) => JSON.stringify(s)))[p.i];
  function buildOther() {
    if (B0.z) zoneBase();
    const z = B0.z,
      sep = z && (M.pics || z.po || z.gl || z.mo + z.ro + z.op !== 300) ? [] : null;
    const flat = M.flat,
      base = flat ? null : underTank(),
      key = JSON.stringify(B0) + live + underKey;
    if (atlas?.k === key) return atlas.c;
    const c = mk(1024),
      x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    if (base) x.drawImage(base, 0, 0);
    x.scale(4, 4);
    for (const p of PARTS) {
      if (!flat && cleanPart(p)) continue;
      const v = partPic(p)[0],
        m = maskOf(p),
        t = mk(m.c.width, m.c.height),
        y = t.getContext('2d');
      y.imageSmoothingQuality = 'high';
      y.scale(4, 4);
      y.translate(-m.x0, -m.y0);
      putOf(y, p.i);
      y.drawImage(v, -32, -32, 64, 64);
      y.setTransform(1, 0, 0, 1, 0, 0);
      y.globalCompositeOperation = 'destination-in';
      y.drawImage(m.c, 0, 0);
      if (sep) {
        sep[p.i] = t;
        continue;
      }
      x.globalCompositeOperation = flat ? 'lighter' : 'source-over';
      x.drawImage(t, m.x0, m.y0, m.w, m.h);
    }
    x.globalCompositeOperation = 'source-over';
    if (sep) x.drawImage(zoneMix(sep), 0, 0, 256, 256);
    if (flat) {
      x.save();
      x.beginPath();
      x.rect(...M.rect);
      x.clip();
      putOf(x, 0);
      for (const l of B0.s[0].L) putLayer(x, { ...l, over: true }, 1216, null);
      x.restore();
    }
    atlas = { c, k: key, n: ++atlasNo };
    return c;
  }
  let atlasNo = 0;
  const viewPic = (p) => {
    if (M === GOLD) return partPic(p)[0];
    const S = sizeOf(p.i),
      c = mk(S),
      x = c.getContext('2d');
    x.scale(S / 64, S / 64);
    x.translate(32, 32);
    x.imageSmoothingQuality = 'high';
    if (M.flat) {
      placeOf(p.i)(x);
      x.drawImage(buildAtlas(), 0, 0, 256, 256);
      return c;
    }
    x.save();
    x.globalAlpha = 0.28;
    x.drawImage(partPic(p)[0], -32, -32, 64, 64);
    x.restore();
    const t = mk(S),
      y = t.getContext('2d');
    y.drawImage(partPic(p)[0], 0, 0, S, S);
    y.globalCompositeOperation = 'destination-in';
    y.scale(S / 64, S / 64);
    y.translate(32, 32);
    placeOf(p.i)(y);
    const m = maskOf(p);
    y.drawImage(m.c, m.x0, m.y0, m.w, m.h);
    x.drawImage(t, -32, -32, 64, 64);
    return c;
  };
  /* one style for everything: taken from the Gold Box and put on the parts of the other things */
  let suit = null;
  const onlyReal = (s, t) => (s.t === 'keep' || s.t === 'clean' ? surf(t) : copy(s));
  const suitOf = (b) => ({
    p: onlyReal(b.s[0].p, 'polished-gold'),
    b: onlyReal(b.s[0].b, 'polished-gold'),
    e: onlyReal(b.e[0].p, 'polished-gold'),
    L: b.s[0].L.filter((l) => !l.hide)
      .slice(-1)
      .map(copy),
  });
  function roomFor(m, p) {
    // the biggest free square on a part, away from metal details
    if (p.free !== undefined) return p.free;
    const N = 128,
      c = mk(N),
      x = c.getContext('2d', { willReadFrequently: true }),
      g = (p.mask ??= triMask(p));
    x.drawImage(g.c, g.x0 / 2, g.y0 / 2, g.w / 2, g.h / 2);
    const A = x.getImageData(0, 0, N, N).data;
    x.clearRect(0, 0, N, N);
    x.drawImage(m.det, 0, 0, N, N);
    const B = x.getImageData(0, 0, N, N).data,
      q = new Uint8Array(N * N);
    let best = null;
    for (let j = 1; j < N; j++)
      for (let i = 1; i < N; i++) {
        const k = j * N + i;
        if (A[k * 4 + 3] < 200 || B[k * 4 + 3] > 215) continue;
        const n = (q[k] = 1 + Math.min(q[k - 1], q[k - N], q[k - N - 1]));
        if (!best || n * 2 > best.n) best = { n: n * 2, x: (i + 1) * 2 - n, y: (j + 1) * 2 - n };
      }
    return (p.free = best);
  }
  function dress(m, st) {
    const o = m.fresh(),
      flatten = (s, k = 1) => ({
        ...copy(s),
        ...(s.t === 'round' && { t: 'grad', c: [s.c[0], s.c[1], ...s.c.slice(2)] }),
        sc: s.t === 'round' || s.t === 'grad' ? 100 : Math.max(15, s.sc * k),
      });
    if (!st) return o;
    if (m.whole)
      o.s.forEach((s, i) => {
        const n = m.PARTS[i].name,
          side = / side$/.test(n);
        s.p = flatten(/ (edge|corner)$/.test(n) ? st.e : st.p);
        if (side && st.L[0] && !/^(Top|Bottom)/.test(n)) s.L.push(copy(st.L[0]));
      });
    else if (m.tank) {
      o.s.forEach((s, i) => {
        const metal = m.PARTS[i].metal > 0.55;
        s.p = flatten(metal ? st.e : st.p);
        s.det = metal ? 25 : 85;
      });
      if (st.L[0])
        for (const side of [/^(Side|Front)/, /^Top/]) {
          let best = null;
          for (const p of m.PARTS)
            if (side.test(p.name)) {
              const q = roomFor(m, p);
              if (q && (!best || q.n > best.n)) best = { ...q, p };
            }
          if (!best || best.n < 14) continue;
          const [cx, cy, , , , t, k, f] = m.SPOT[best.p.i],
            X = best.x - cx,
            Y = best.y - cy,
            l = st.L[0],
            w = (best.n * 1.05) / k / Math.max(l.w, l.h);
          o.s[best.p.i].L.push({
            ...copy(l),
            x: ((X * Math.cos(t) + Y * Math.sin(t)) / k) * f,
            y: (-X * Math.sin(t) + Y * Math.cos(t)) / k,
            w: l.w * w,
            h: l.h * w,
            over: false,
          });
        }
    } else if (m.flat === 'zone') {
      o.s[0].p = flatten(st.p, 0.6);
      o.s[1].p = flatten(st.e, 0.6);
    } else if (m.flat === 'flag') {
      o.s[0].p = flatten(st.p, 0.7);
      o.s[2].p = flatten(st.e, 0.7);
    } else if (m.flat === 'para') {
      o.s[0].p = flatten(st.p, 0.6);
      o.s[1].p = flatten(st.b.t === st.p.t && st.b.c[0] === st.p.c[0] ? st.e : st.b, 0.6);
    }
    return o;
  }
  /* rooms: every item has its own design, its own undo and its own chosen part */
  const GOLD = { id: 'gold', PARTS, SPOT, scale: 1, shift: [0, 0, 0] };
  let M = GOLD,
    room = 'gold';
  const ROOMS = new Map(),
    KEPT = {};
  const grab = () => ({
    M,
    B0,
    gWas,
    gU,
    gR,
    cache,
    atlas,
    under,
    underKey,
    sel3,
    layer,
    gTab,
    target,
    lastSide,
    applyAll,
    allMark,
    tool,
    eye: { ...view3 },
  });
  const enter = (r) => {
    ({ M, B0, gWas, gU, gR, cache, atlas, under, underKey, sel3, layer, gTab, target, lastSide, applyAll, allMark, tool } = r);
    Object.assign(view3, r.eye);
    PARTS = M.PARTS;
    SPOT = M.SPOT;
    PART = Object.fromEntries(PARTS.map((p) => [p.id, p]));
    if (M.tank && B0.paint !== garage.paint) {
      B0.paint = garage.paint;
      gWas = JSON.stringify(B0);
    }
  };
  const within = (id, f) => {
    if (id === room) return f();
    const was = grab(),
      old = room;
    enter(ROOMS.get(id));
    room = id;
    try {
      return f();
    } finally {
      ROOMS.set(id, grab());
      enter(was);
      room = old;
    }
  };
  const same = (a, b) =>
    JSON.stringify(a.s) === JSON.stringify(b.s) &&
    JSON.stringify(a.e) === JSON.stringify(b.e) &&
    JSON.stringify(a.c) === JSON.stringify(b.c) &&
    JSON.stringify(a.z) === JSON.stringify(b.z);
  const auto = (m) => (m.whole ? m.fresh() : dress(m, suit)),
    roomBox = (id) => (id === room ? B0 : ROOMS.get(id)?.B0),
    changed = (id) => {
      const b = roomBox(id);
      return b ? !same(b, id === 'gold' ? BLANK0 : auto((ROOMS.get(id) ?? { M }).M)) : id in KEPT;
    };
  const opening = new Map();
  async function needRoom(id) {
    if (id === room || ROOMS.has(id)) {
      await ready([garage.paint]);
      return;
    }
    if (!opening.has(id))
      opening.set(
        id,
        (async () => {
          await ready([garage.paint, ...(suit ? usedIn(JSON.stringify(suit)) : [])]);
          const m = await (FLAT[id] ? flatModel(id) : tankModel(id));
          let b = auto(m);
          if (KEPT[id]) {
            try {
              const j = JSON.parse(KEPT[id]);
              await ready(usedIn(KEPT[id]));
              b = inModel(m, () => tidy(j));
            } catch (e) {
              console.warn(e);
            }
            delete KEPT[id];
          }
          ROOMS.set(id, {
            M: m,
            B0: b,
            gWas: JSON.stringify(b),
            gU: [],
            gR: [],
            cache: {},
            atlas: null,
            under: {},
            underKey: null,
            sel3: ['s0'],
            layer: null,
            gTab: m.tank ? 'paint' : m.flat === 'zone' ? 'zone' : 'surface',
            target: 'p',
            lastSide: 's0',
            applyAll: false,
            allMark: null,
            tool: 'move',
            eye:
              m.flat === 'zone'
                ? { yaw: -0.35, pitch: 0.75, z: 1.05 }
                : m.flat === 'para'
                  ? { yaw: -0.4, pitch: id === 'x/para' ? 0.55 : -0.6, z: 1 }
                  : m.flat
                    ? { yaw: -0.3, pitch: 0.15, z: 1 }
                    : { yaw: -0.65, pitch: 0.42, z: k3(m) },
          });
        })().finally(() => opening.delete(id)),
      );
    await opening.get(id);
  }
  const k3 = (m) => (m.whole === 'b' ? 1.25 : m.tank === 'h' ? 1.75 : 1.55),
    onTank = (m) => m.tank === 't' || m.tank === 'h';
  const inModel = (m, f) => {
    const o = [M, PARTS];
    M = m;
    PARTS = m.PARTS;
    try {
      return f();
    } finally {
      [M, PARTS] = o;
    }
  };
  const others = () => [...new Set([room, ...ROOMS.keys(), ...Object.keys(KEPT)])].filter((k) => k !== 'gold');
  const everyBox = () => [room, ...ROOMS.keys()].filter((k, i, a) => a.indexOf(k) === i);
  async function dressAll(st) {
    await ready(st ? usedIn(JSON.stringify(st)) : []);
    const left = [];
    const was = suit;
    for (const id of ROOMS.keys())
      if (id !== 'gold' && id !== room) {
        const r = ROOMS.get(id);
        if (r.M.whole) continue;
        if (same(r.B0, dress(r.M, was))) {
          const b = dress(r.M, st);
          if (r.M.tank) b.paint = garage.paint;
          Object.assign(r, { B0: b, gWas: JSON.stringify(b), gU: [], gR: [], cache: {}, atlas: null, layer: null });
        } else left.push(titleOf(id));
      }
    for (const id in KEPT) if (!/^[bi]/.test(id)) left.push(titleOf(id));
    suit = st;
    studio.keep();
    return left;
  }
  const pictureOf = async (id) => {
    await needRoom(id);
    return within(id, buildAtlas);
  }; // the finished texture of any item, for the battle and for downloads
  GOLD.fresh = goldFresh;
  studio.on = () => goldRoom() === 'gold' && edited();
  studio.draw = (size) => {
    const c = mk(size),
      x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(within('gold', buildAtlas), 0, 0, size, size);
    return c;
  };
  studio.clear = () => {
    if (!edited()) return;
    within('gold', () => {
      B0 = goldFresh();
      layer = null;
      step2();
    });
  };

  /* ---------- Gold Box editor: 3D view ---------- */
  const c3 = E('gx3'),
    g3d = c3.getContext('webgl', { antialias: true, alpha: true, preserveDrawingBuffer: true }),
    view3 = { yaw: -0.6, pitch: 0.4, z: 1.3 };
  let P3 = null,
    u3 = {},
    tex3,
    buf3,
    n3,
    lineBuf,
    hover = null,
    ref = null,
    marks = true;
  function init3() {
    if (P3 || !g3d) return;
    const g = g3d,
      sh = (t, s) => {
        const o = g.createShader(t);
        g.shaderSource(o, s);
        g.compileShader(o);
        g.attachShader(P3, o);
      };
    P3 = g.createProgram();
    sh(
      g.VERTEX_SHADER,
      'attribute vec3 p,n;attribute vec2 t;uniform mat3 r;uniform vec2 s;uniform float o;uniform vec4 f;uniform mat3 sr;varying vec2 v;varying vec3 m,z,N0;void main(){vec3 a=p*f.w+f.xyz,q=r*a;v=t;m=r*n;z=sr*(a+n*.012);N0=sr*n;float w=6.-q.z;gl_Position=vec4(q.x*s.x,q.y*s.y,(-q.z*.3-o)*w*.5,w);}',
    );
    sh(
      g.FRAGMENT_SHADER,
      '\n#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\nuniform sampler2D x,y;uniform float sk;uniform vec4 k;varying vec2 v;varying vec3 m,z,N0;float lit(vec2 o){vec4 e=texture2D(y,z.xy*.5+.5+o);return step(z.z*.5+.5+.0016,dot(e.rgb,vec3(1.,1./255.,1./65025.)));}float dark(){if(sk<=0.)return 0.;float q=0.;for(int i=0;i<4;i++)for(int j=0;j<4;j++)q+=lit((vec2(float(i),float(j))-1.5)*.0011);return q/16.*sk*smoothstep(-.02,.09,N0.z);}void main(){if(k.a>0.){gl_FragColor=vec4(k.rgb*k.a,k.a);return;}vec3 N=normalize(m),L=normalize(vec3(-.35,.6,.75));float y=max(dot(N,L),0.),l=.80+.07*N.y+.32*y,h=pow(max(dot(N,normalize(L+vec3(0.,0.,1.))),0.),26.),e=pow(1.-abs(N.z),3.);vec4 c=texture2D(x,v);if(c.a<.02)discard;float d=k.a<-1.5?0.:dark();gl_FragColor=vec4(k.a<-1.5?c.rgb:c.rgb*l*(1.-.5*d)+c.a*(.5*h*(1.-.8*d)+.22*e*(1.-.5*d))*(c.rgb+.16),c.a);}',
    );
    ['p', 'n', 't'].forEach((a, i) => g.bindAttribLocation(P3, i, a));
    g.linkProgram(P3);
    g.useProgram(P3);
    for (const k of ['r', 's', 'o', 'k', 'f', 'sr', 'sk', 'y']) u3[k] = g.getUniformLocation(P3, k);
    g.enable(g.DEPTH_TEST);
    const o = [];
    for (const p of GOLD.PARTS) {
      const e = (a, b) => p.v[a].map((q, i) => q - p.v[b][i]),
        a = e(1, 0),
        b = e(2, 0);
      let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      const l = Math.hypot(...n),
        out = n[0] * p.v[0][0] + n[1] * p.v[0][1] + n[2] * p.v[0][2] > 0;
      p.n = n.map((q) => (q / l) * (out ? 1 : -1));
      for (let i = 1; i < p.v.length - 1; i++)
        for (const j of out ? [0, i, i + 1] : [0, i + 1, i]) o.push(...p.v[j], ...p.n, p.uv[j][0] / 256, p.uv[j][1] / 256);
    }
    buf3 = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, buf3);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array(o), g.STATIC_DRAW);
    n3 = o.length / 8;
    lineBuf = g.createBuffer();
    tex3 = g.createTexture();
    g.enable(g.CULL_FACE);
  }
  function send3() {
    const g = g3d;
    if (!g || !P3) return;
    let c = buildAtlas();
    if (live && M === GOLD) {
      const h = mk(1024),
        x = h.getContext('2d');
      x.drawImage(c, 0, 0, 1024, 1024);
      c = h;
    }
    g.bindTexture(g.TEXTURE_2D, tex3);
    g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!M.clear);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, c);
    g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
    for (const w of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, w, g.CLAMP_TO_EDGE);
    const e = g.getExtension('EXT_texture_filter_anisotropic');
    if (e) g.texParameterf(g.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }
  const rot3 = () => {
    const [cy, sy, cp, sp] = [Math.cos(view3.yaw), Math.sin(view3.yaw), Math.cos(view3.pitch), Math.sin(view3.pitch)];
    return [cy, sp * sy, -cp * sy, 0, cp, sp, sy, -sp * cy, cp * cy];
  };
  const scale3 = () => {
    const r = shotR ?? c3.getBoundingClientRect(),
      z = Math.min(r.width, r.height) * 2.5 * view3.z;
    return [z / r.width, z / r.height];
  };
  function draw3() {
    const g = g3d;
    if (!g || !P3 || !gOpen) return;
    const r = shotR ?? c3.getBoundingClientRect(),
      d = shotR ? 1 : Math.min(2, devicePixelRatio || 1),
      W = Math.max(1, (r.width * d) | 0),
      H = Math.max(1, (r.height * d) | 0);
    if (c3.width !== W || c3.height !== H) {
      c3.width = W;
      c3.height = H;
    }
    g.viewport(0, 0, W, H);
    g.clearColor(0, 0, 0, 0);
    g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    g.uniformMatrix3fv(u3.r, false, rot3());
    g.uniform2f(u3.s, ...scale3());
    const at = (b) => {
        g.bindBuffer(g.ARRAY_BUFFER, b);
        [
          [0, 3, 0],
          [1, 3, 12],
          [2, 2, 24],
        ].forEach(([l, n, o]) => {
          g.enableVertexAttribArray(l);
          g.vertexAttribPointer(l, n, g.FLOAT, false, 32, o);
        });
      },
      spot = (d, w) => g.uniform4f(u3.f, ...d, w);
    g.uniform4f(u3.k, 0, 0, 0, 0);
    g.uniform1f(u3.o, 0);
    if (M !== GOLD) {
      // the item itself, what stands next to it, and the outline of the chosen parts
      const own = glBuf('m' + (M.flat === 'zone' || M.flat === 'flag' || M.flat === 'tree' ? room : M.tank || M.whole ? M.geo : room), () =>
        softData(M.T ?? PARTS.flatMap((p) => p.tri)),
      );
      shadowPass(at, W, H, own);
      g.enable(g.BLEND);
      g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
      for (const [b, t, d, w] of mates()) {
        g.bindTexture(g.TEXTURE_2D, t);
        at(b.b);
        spot(d, w);
        g.drawArrays(g.TRIANGLES, 0, b.n);
      }
      drawDeco(at, spot);
      g.enable(g.CULL_FACE);
      if (M.clear) g.disable(g.CULL_FACE);
      g.uniform4f(u3.k, 0, 0, 0, M.clear ? -2 : 0);
      g.bindTexture(g.TEXTURE_2D, tex3);
      at(own.b);
      spot(M.shift, M.scale);
      g.drawArrays(g.TRIANGLES, 0, own.n);
      if (marks && page !== 'paints') {
        g.uniform1f(u3.o, 0.004);
        if (M.flat) {
          const [c, key] = outline(aims()),
            t = glTex('outline', c, key);
          g.uniform4f(u3.k, 0, 0, 0, -2);
          g.bindTexture(g.TEXTURE_2D, t);
          at(own.b);
          g.drawArrays(g.TRIANGLES, 0, own.n);
        } else {
          const line = (ids, w, col) => {
            const o = [];
            for (const id of ids)
              for (const [A, B, C] of PART[id].rim) {
                const e = V3.sub(B, A),
                  l = Math.hypot(...e) || 1,
                  u = e.map((q) => q / l),
                  v = V3.sub(C, A),
                  h = v[0] * u[0] + v[1] * u[1] + v[2] * u[2],
                  n = V3.unit(v.map((q, i) => q - u[i] * h)),
                  k = Math.min(w / M.scale, 9e9),
                  P = (q) => q.map((z, i) => z + n[i] * k);
                for (const q of [A, B, P(B), A, P(B), P(A)]) o.push(...q, 0, 0, 1, 0, 0);
              }
            if (!o.length) return;
            g.bindBuffer(g.ARRAY_BUFFER, lineBuf);
            g.bufferData(g.ARRAY_BUFFER, new Float32Array(o), g.DYNAMIC_DRAW);
            at(lineBuf);
            g.uniform4f(u3.k, ...col);
            g.drawArrays(g.TRIANGLES, 0, o.length / 8);
          };
          g.disable(g.CULL_FACE);
          if (hover && PART[hover] && !sel3.includes(hover)) line([hover], 0.016, [1, 1, 1, 0.9]);
          if (aims().length > sel3.length) line(aims(), 0.006, [0.15, 0.52, 1, 1]);
          line(sel3, 0.016, [0.15, 0.52, 1, 1]);
        }
        g.uniform1f(u3.o, 0);
      }
      g.enable(g.CULL_FACE);
      g.disable(g.BLEND);
      return;
    }
    spot([0, 0, 0], 1);
    g.bindTexture(g.TEXTURE_2D, tex3);
    at(buf3);
    g.drawArrays(g.TRIANGLES, 0, n3);
    if (!marks) return;
    const ribbon = (p, w, col) => {
      const o = [],
        N = p.v.length,
        m = [0, 1, 2].map((k) => p.v.reduce((a, v) => a + v[k], 0) / N),
        out = p.v.map((v) => {
          const l = Math.hypot(...v.map((q, i) => q - m[i]));
          return v.map((q, i) => q + ((m[i] - q) * w) / l);
        });
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N;
        for (const v of [p.v[i], p.v[j], out[j], p.v[i], out[j], out[i]]) o.push(...v, 0, 0, 1, 0, 0);
      }
      g.bindBuffer(g.ARRAY_BUFFER, lineBuf);
      g.bufferData(g.ARRAY_BUFFER, new Float32Array(o), g.DYNAMIC_DRAW);
      at(lineBuf);
      g.uniform4f(u3.k, ...col);
      g.uniform1f(u3.o, 0.004);
      g.drawArrays(g.TRIANGLES, 0, o.length / 8);
    };
    g.disable(g.CULL_FACE);
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    const facing = (p) => {
      const R = rot3(),
        z = [0, 1, 2].map((k) => R[k] * p.n[0] + R[3 + k] * p.n[1] + R[6 + k] * p.n[2]),
        q = [0, 1, 2].map((k) => R[k] * p.v[0][0] + R[3 + k] * p.v[0][1] + R[6 + k] * p.v[0][2]);
      return -z[0] * q[0] - z[1] * q[1] + z[2] * (6 - q[2]) > 0;
    };
    if (hover && !sel3.includes(hover) && facing(PART[hover])) ribbon(PART[hover], 0.035, [1, 1, 1, 0.85]);
    for (const id of aims()) if (facing(PART[id])) ribbon(PART[id], sel3.includes(id) ? 0.03 : 0.01, [0.15, 0.52, 1, 1]);
    g.disable(g.BLEND);
    g.enable(g.CULL_FACE);
  }
  function ray(px, py) {
    // what is under the mouse, and where on that side
    const r = c3.getBoundingClientRect(),
      [sx, sy] = scale3(),
      a = ((px / r.width) * 2 - 1) / sx,
      b = (1 - (py / r.height) * 2) / sy,
      R = rot3(),
      inv = (v) => [
        R[0] * v[0] + R[1] * v[1] + R[2] * v[2],
        R[3] * v[0] + R[4] * v[1] + R[5] * v[2],
        R[6] * v[0] + R[7] * v[1] + R[8] * v[2],
      ],
      D = inv([a, b, -1]),
      dt = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2],
      X = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]],
      S = (p, q) => p.map((v, i) => v - q[i]);
    let best = null,
      O = inv([0, 0, 6]);
    if (M !== GOLD) {
      O = O.map((q, i) => (q - M.shift[i]) / M.scale);
      for (const p of PARTS)
        for (const T of p.tri) {
          const f = dt(T.n, D);
          if (f >= 0 && !M.clear) continue;
          const A = T.v[0],
            e1 = S(T.v[1], A),
            e2 = S(T.v[2], A),
            h = X(D, e2),
            q = dt(e1, h);
          if (Math.abs(q) < 1e-9) continue;
          const s = S(O, A),
            u = dt(s, h) / q,
            w = X(s, e1),
            v = dt(D, w) / q,
            t = dt(e2, w) / q;
          if (u < 0 || v < 0 || u + v > 1 || t < 0 || (best && best.t < t)) continue;
          best = { t, p, uv: [0, 1].map((k) => T.uv[0][k] * (1 - u - v) + T.uv[1][k] * u + T.uv[2][k] * v) };
        }
      if (best) {
        if (M.flat) best.p = tool === 'move' ? M.partAt(best.uv) : PART[sel3[0]];
        const [cx, cy, , , , t, k, f] = SPOT[best.p.i],
          x = best.uv[0] - cx,
          y = best.uv[1] - cy;
        best.at = [((x * Math.cos(-t) - y * Math.sin(-t)) / k) * f, (x * Math.sin(-t) + y * Math.cos(-t)) / k];
      }
      return best;
    }
    for (const p of PARTS) {
      if (dt(p.n, D) >= 0) continue;
      for (let i = 1; i < p.v.length - 1; i++) {
        const A = p.v[0],
          e1 = S(p.v[i], A),
          e2 = S(p.v[i + 1], A),
          h = X(D, e2),
          q = dt(e1, h);
        if (Math.abs(q) < 1e-9) continue;
        const s = S(O, A),
          u = dt(s, h) / q,
          w = X(s, e1),
          v = dt(D, w) / q,
          t = dt(e2, w) / q;
        if (u < 0 || v < 0 || u + v > 1 || t < 0 || (best && best.t < t)) continue;
        const T = [0, 1].map((k) => p.uv[0][k] * (1 - u - v) + p.uv[i][k] * u + p.uv[i + 1][k] * v);
        best = { t, p, uv: T };
      }
    }
    if (best?.p.kind === 's') {
      const [cx, cy, , , , t] = SPOT[best.p.i],
        x = best.uv[0] - cx,
        y = best.uv[1] - cy;
      best.at = [x * Math.cos(-t) - y * Math.sin(-t), x * Math.sin(-t) + y * Math.cos(-t)];
    }
    return best;
  }
  let spin3 = 0;
  function turnTo(id) {
    if (M.flat) return;
    const s = PART[id].sides,
      n = PART[id].n,
      a =
        M.tank || M.whole
          ? [
              Math.atan2(-n[0], n[2] || 1e-6) + (Math.abs(n[1]) > 0.8 ? -0.6 : 0),
              clamp(Math.atan2(n[1], Math.hypot(n[0], n[2])), -1.2, 1.1) * 0.8 + 0.1,
            ]
          : s.length === 1
            ? LOOKAT[s[0]]
            : (() => {
                const ring = s.filter((q) => q < 4),
                  cap = s.find((q) => q > 3),
                  v = ring.map((q) => LOOKAT[q][0]);
                let y = Math.atan2(
                  v.reduce((m, q) => m + Math.sin(q), 0),
                  v.reduce((m, q) => m + Math.cos(q), 0),
                );
                return [y, cap === 4 ? 0.7 : cap === 5 ? -0.7 : 0.15];
              })();
    const ty = a[0] - (s.length === 1 && s[0] < 4 ? 0.32 : 0),
      y0 = view3.yaw,
      dy = Math.atan2(Math.sin(ty - y0), Math.cos(ty - y0)),
      p0 = view3.pitch,
      dp = (s.length === 1 && s[0] < 4 ? 0.24 : a[1] * (s.length === 1 ? 0.82 : 1)) - p0,
      T = performance.now(),
      me = ++spin3;
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) {
      view3.yaw += dy;
      view3.pitch += dp;
      draw3();
      return;
    }
    const go = (n) => {
      if (me !== spin3) return;
      const t = Math.min(1, (n - T) / 380),
        e = 1 - (1 - t) ** 3;
      view3.yaw = y0 + dy * e;
      view3.pitch = p0 + dp * e;
      draw3();
      if (t < 1) requestAnimationFrame(go);
    };
    requestAnimationFrame(go);
  }
  let q3 = false;
  function paint3() {
    if (q3) return;
    q3 = true;
    requestAnimationFrame(() => {
      q3 = false;
      if (!gOpen) return;
      try {
        send3();
        draw3();
        draw2();
        if (!live) thumbs();
      } catch (e) {
        console.error(e);
        gMsg('Something went wrong while drawing. Press Undo.', 1);
      }
    });
  }

  /* things that stand next to the item in the 3D view: the hull under a turret, the ground and the falling box, a flag stand */
  const texGl = new Map();
  function glTex(key, src, stamp, repeat) {
    const g = g3d;
    let t = texGl.get(key);
    if (!t) texGl.set(key, (t = { t: g.createTexture() }));
    g.bindTexture(g.TEXTURE_2D, t.t);
    if (t.s !== stamp) {
      t.s = stamp;
      g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, src);
      g.generateMipmap(g.TEXTURE_2D);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
      for (const w of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, w, repeat ? g.REPEAT : g.CLAMP_TO_EDGE);
    }
    return t.t;
  }
  const bufs = new Map();
  const glBuf = (key, make) => {
    let b = bufs.get(key);
    if (!b) {
      const g = g3d,
        d = make();
      b = { b: g.createBuffer(), n: d.length / 8 };
      g.bindBuffer(g.ARRAY_BUFFER, b.b);
      g.bufferData(g.ARRAY_BUFFER, d, g.STATIC_DRAW);
      bufs.set(key, b);
    }
    return b;
  };
  const extra = {};
  let extraOn = ''; // pictures that have to be loaded first
  async function needMates() {
    // loads what stands next to the current item, then draws again
    const id = room,
      m = M;
    try {
      if (onTank(m)) {
        const k = m.tank === 't' ? 'h' : 't',
          o = tankId(k);
        if (garage.whole || page === 'paints') await needRoom(o);
      }
      if (m.flat === 'zone' || m.flat === 'flag')
        extra.ground ??= await gameImg(GAME.map.x[GAME.map.i[1]][0]).then(() => gameImg(GAME.grass));
      if (m.flat === 'flag') extra[id] ??= await gameImg(GAME.stand[id === 'x/red' ? 0 : 1].x);
      if (m.flat === 'para') await needRoom(id === 'x/para' ? 'x/para_in' : 'x/para');
    } catch (e) {
      console.warn(e);
    }
    if (room === id) {
      mateStamp = 0;
      paint3();
    }
  }
  let mateStamp = 0;
  const boxMesh = () => {
    const o = [];
    for (const p of GOLD.PARTS)
      for (let i = 1; i < p.v.length - 1; i++) {
        const t = triOf([p.v[0], p.v[i], p.v[i + 1]], [p.uv[0], p.uv[i], p.uv[i + 1]]);
        if (t.n[0] * p.v[0][0] + t.n[1] * p.v[0][1] + t.n[2] * p.v[0][2] < 0) {
          [t.v[1], t.v[2]] = [t.v[2], t.v[1]];
          [t.uv[1], t.uv[2]] = [t.uv[2], t.uv[1]];
          t.n = t.n.map((q) => -q);
        }
        o.push(t);
      }
    return meshData(o);
  };
  const crateMesh = () => {
    const o = [];
    for (const f of MODELS.crate)
      for (let i = 1; i < f.length - 1; i++) {
        const P = [f[0], f[i], f[i + 1]],
          t = triOf(
            P.map((v) => [v[0] / 75, v[2] / 75, -v[1] / 75]),
            P.map((v) => [v[3] * 256, v[4] * 256]),
          );
        if (t.n[0] * t.v[0][0] + t.n[1] * t.v[0][1] + t.n[2] * t.v[0][2] < 0) {
          [t.v[1], t.v[2]] = [t.v[2], t.v[1]];
          [t.uv[1], t.uv[2]] = [t.uv[2], t.uv[1]];
          t.n = t.n.map((q) => -q);
        }
        o.push(t);
      }
    return meshData(o);
  };
  const boxShapes = {},
    shapeOf = (h) =>
      (boxShapes[h] ??=
        h === GAME.mb
          ? boxMesh()
          : h === GAME.mc
            ? crateMesh()
            : (() => {
                const g = geoOf(h),
                  mid = g.low.map((q, i) => (q + g.high[i]) / 2),
                  k = Math.min(1 / 75, 2.3 / Math.max(...g.high.map((q, i) => q - g.low[i])));
                return meshData(g.parts.flatMap((p) => p.tri.map((t) => ({ ...t, v: t.v.map((v) => v.map((q, i) => (q - mid[i]) * k)) }))));
              })()); // the shape of any box, 2 units wide
  const mountOf = (hull, turret) => {
    const p = hull.g.pts,
      k = Object.keys(p).find((q) => /mount/.test(q));
    return p[k] ?? [0, hull.g.high[1], 0];
  };
  const quad = (s, y, n) =>
    meshData([
      triOf(
        [
          [-s, y, -s],
          [-s, y, s],
          [s, y, s],
        ],
        [
          [0, 0],
          [0, 256 * n],
          [256 * n, 256 * n],
        ],
      ),
      triOf(
        [
          [-s, y, -s],
          [s, y, s],
          [s, y, -s],
        ],
        [
          [0, 0],
          [256 * n, 256 * n],
          [256 * n, 0],
        ],
      ),
    ]);
  function mates() {
    // [buffer, texture, move, scale]
    const l = [],
      s = M.scale,
      d = M.shift;
    if (onTank(M) && (garage.whole || page === 'paints')) {
      const k = M.tank === 't' ? 'h' : 't',
        id = tankId(k),
        r = ROOMS.get(id);
      if (r) {
        const c = within(id, buildAtlas),
          n = ROOMS.get(id).atlas.n,
          m = r.M,
          mt = M.tank === 't' ? mountOf(m).map((q) => -q) : mountOf(M);
        l.push([
          glBuf('m' + m.geo, () => meshData(m.g.parts.flatMap((p) => p.tri))),
          glTex('mate', c, id + n),
          d.map((q, i) => q + mt[i] * s),
          s,
        ]);
      }
    }
    if (M.flat === 'zone') {
      if (extra.ground) l.push([glBuf('ground', () => quad(2.4, -0.012, 3)), glTex('ground', extra.ground, 1, true), d, 1]);
      const key = room.slice(2),
        h = hashOf(key);
      mateStamp ||= Date.now();
      l.push([
        glBuf('box' + h, () => shapeOf(h)),
        glTex('box' + key, texGl.get('box' + key)?.s === mateStamp ? null : compose(key, 512), mateStamp),
        [d[0], d[1] + 1.35, d[2]],
        0.5,
      ]);
    }
    if (M.flat === 'flag') {
      if (extra.ground)
        l.push([
          glBuf('ground2', () => quad(1.5, 0, 2)),
          glTex('ground', extra.ground, 1, true),
          d.map((q, i) => (i === 1 ? q - 0.16 : q)),
          1,
        ]);
      if (extra[room])
        l.push([
          glBuf('st' + room, () => meshData(plain(GAME.stand[room === 'x/red' ? 0 : 1]))),
          glTex('st' + room, extra[room], 1),
          d.map((q, i) => (i === 1 ? q - 0.16 : q)),
          0.0035,
        ]);
    }
    if (M.flat === 'para') {
      const id = room === 'x/para' ? 'x/para_in' : 'x/para',
        r = ROOMS.get(id);
      if (r) l.push([glBuf('m' + id, () => meshData(r.M.T)), glTex('mate', within(id, buildAtlas), id + ROOMS.get(id).atlas.n), d, s]);
    }
    return l;
  }
  const outlines = new Map();
  function outline(ids) {
    const key = room + ids + (M.marks ? M.zk : '');
    if (!outlines.has(key)) {
      if (outlines.size > 12) outlines.clear();
      const S = 512,
        m = mk(S),
        x = m.getContext('2d');
      for (const i of ids) x.drawImage(markOf(PART[i]).c, 0, 0, S, S);
      if (M.flat) {
        x.globalCompositeOperation = 'destination-in';
        x.fillRect(M.rect[0] * 2, M.rect[1] * 2, M.rect[2] * 2, M.rect[3] * 2);
      }
      const f = flat1(m, '#2684ff', 0, 0),
        o = mk(S),
        y = o.getContext('2d');
      for (let a = 0; a < 16; a++) y.drawImage(f, Math.cos(a * 0.3927) * 1.5, Math.sin(a * 0.3927) * 1.5);
      y.globalCompositeOperation = 'destination-out';
      for (let a = 0; a < 1; a++) y.drawImage(shrink(m), 0, 0);
      outlines.set(key, o);
    }
    return [outlines.get(key), key];
  }
  const shrink = (m) => {
    const S = m.width,
      o = mk(S),
      y = o.getContext('2d');
    y.drawImage(m, 0, 0);
    y.globalCompositeOperation = 'destination-in';
    for (let a = 0; a < 8; a++) y.drawImage(m, Math.cos(a * 0.785) * 2.5, Math.sin(a * 0.785) * 2.5);
    return o;
  };

  /* ---------- Gold Box editor: flat view ---------- */
  const c2 = E('gx2'),
    v2 = { z: 1, x: 0, y: 0 },
    brush = { w: 2.5, c: '#e5243b', tex: '', m: 1 };
  let d2 = null,
    guide = [],
    grid = false,
    pen = null;
  const fr2 = () => {
    const r = c2.getBoundingClientRect(),
      k = kind(),
      [w, h] = k === 's' ? (M.rect ? [(M.rect[2] * 54) / 256 + 3, (M.rect[3] * 54) / 256 + 3] : [58, 58]) : k === 'e' ? [56, 13] : [13, 13],
      top = Math.max(44, E('gxTools').offsetHeight + 16),
      s = Math.max(1, Math.min((r.width - 32) / w, (r.height - top - 34) / h)) * v2.z;
    return { r, s, x: r.width / 2 + v2.x, y: top + (r.height - top - 30) / 2 + v2.y };
  };
  function draw2() {
    if (!gOpen) return;
    const f = fr2(),
      d = Math.min(2, devicePixelRatio || 1);
    c2.width = f.r.width * d;
    c2.height = f.r.height * d;
    const x = c2.getContext('2d');
    x.scale(d, d);
    x.imageSmoothingQuality = 'high';
    const p = PART[sel3[0]],
      v = viewPic(p);
    x.save();
    x.translate(f.x, f.y);
    x.scale(f.s, f.s);
    if (p.kind === 's') {
      x.save();
      x.beginPath();
      M.rect
        ? x.rect((-27 * M.rect[2]) / 256, (-27 * M.rect[3]) / 256, (54 * M.rect[2]) / 256, (54 * M.rect[3]) / 256)
        : x.rect(-HALF, -HALF, 2 * HALF, 2 * HALF);
      x.shadowColor = '#0006';
      x.shadowBlur = 14 * d;
      if (M !== GOLD) x.fillStyle = '#75806f';
      x.fill();
      x.shadowColor = 'transparent';
      x.clip();
      if (M.flat) {
        x.fillStyle = '#7f8a79';
        for (let i = -14; i < 14; i++) for (let j = -14; j < 14; j++) if ((i + j) & 1) x.fillRect(i * 2, j * 2, 2, 2);
      }
      x.drawImage(v, -32, -32, 64, 64);
      x.restore();
      if (grid) {
        x.strokeStyle = '#2684ff66';
        x.lineWidth = 1 / f.s;
        x.beginPath();
        for (let i = -5; i <= 5; i++) {
          x.moveTo(i * 5, -HALF);
          x.lineTo(i * 5, HALF);
          x.moveTo(-HALF, i * 5);
          x.lineTo(HALF, i * 5);
        }
        x.stroke();
      }
    } else if (p.kind === 'e') {
      x.beginPath();
      x.rect(-26.85, -5.1, 53.7, 10.2);
      x.clip();
      x.drawImage(v.c, -v.W / 2, -v.H / 2, v.W, v.H);
    } else {
      x.beginPath();
      for (const [a, b] of p.uv) x.lineTo(a - v.cx, b - v.cy);
      x.closePath();
      x.clip();
      x.drawImage(v.c, -v.W / 2, -v.W / 2, v.W, v.W);
    }
    x.restore();
    if (p.kind !== 's') return;
    x.strokeStyle = '#ff2f7d';
    x.lineWidth = 1;
    for (const [ax, q] of guide) {
      x.beginPath();
      if (ax) {
        x.moveTo(f.x - HALF * f.s, f.y + q * f.s);
        x.lineTo(f.x + HALF * f.s, f.y + q * f.s);
      } else {
        x.moveTo(f.x + q * f.s, f.y - HALF * f.s);
        x.lineTo(f.x + q * f.s, f.y + HALF * f.s);
      }
      x.stroke();
    }
    const h = grips();
    if (h && tool === 'move') {
      x.strokeStyle = '#2684ff';
      x.lineWidth = 2;
      x.beginPath();
      for (const i of [0, 2, 4, 6]) x.lineTo(h[i].x, h[i].y);
      x.closePath();
      x.stroke();
      if (!pickedLayer().lock)
        for (const q of h) {
          x.beginPath();
          q.n === 'rot' ? x.arc(q.x, q.y, 7, 0, 7) : x.rect(q.x - 5, q.y - 5, 10, 10);
          x.fillStyle = q.n === 'rot' ? '#ffb400' : '#fff';
          x.fill();
          x.stroke();
        }
    }
    if (pen && (tool === 'brush' || tool === 'erase')) {
      x.beginPath();
      x.arc(pen[0], pen[1], Math.max(2, (brush.w / 2) * f.s), 0, 7);
      x.lineWidth = 3;
      x.strokeStyle = '#000a';
      x.stroke();
      x.lineWidth = 1.2;
      x.strokeStyle = '#fff';
      x.stroke();
    }
  }
  function grips() {
    const l = pickedLayer();
    if (!l || l.hide) return null;
    const f = fr2(),
      a = (l.rot * Math.PI) / 180,
      C = Math.cos(a),
      S = Math.sin(a),
      q = (n, u, v, e = 0) => {
        const X = (u * l.w) / 2,
          Y = (v * l.h) / 2 - e / f.s;
        return { n, u, v, x: f.x + (l.x + X * C - Y * S) * f.s, y: f.y + (l.y + X * S + Y * C) * f.s };
      };
    return [
      q('a', -1, -1),
      q('a', 0, -1),
      q('a', 1, -1),
      q('a', 1, 0),
      q('a', 1, 1),
      q('a', 0, 1),
      q('a', -1, 1),
      q('a', -1, 0),
      q('rot', 0, -1, 26),
    ];
  }
  const over2 = (X, Y) =>
    lays()
      .L.filter((l) => !l.hide && !l.lock)
      .reverse()
      .find((l) => {
        const a = (-l.rot * Math.PI) / 180,
          x = X - l.x,
          y = Y - l.y,
          u = x * Math.cos(a) - y * Math.sin(a),
          v = x * Math.sin(a) + y * Math.cos(a),
          m = 1;
        if (Math.abs(u) > l.w / 2 + m || Math.abs(v) > l.h / 2 + m) return false;
        if (l.k !== 'draw') return true;
        const c = drawLayer(l, 128),
          d = c.getContext('2d').getImageData(clamp((X + 32) * 2 - 3, 0, 121) | 0, clamp((Y + 32) * 2 - 3, 0, 121) | 0, 7, 7).data;
        return d.some((q, i) => i % 4 === 3 && q > 20);
      });
  /* brush strokes: from the flat view or straight on the 3D box */
  let stroke = null;
  function penDown(id, X, Y) {
    const er = tool === 'erase';
    if (!sel3.includes(id)) {
      sel3 = [id];
      layer = null;
      gUI();
    }
    let l = pickedLayer();
    if (l?.k !== 'draw' || l.lock) {
      l = er ? [...lays().L].reverse().find((q) => q.k === 'draw' && !q.lock) : null;
      if (l) layer = l.id;
    }
    if (!l) {
      if (er) {
        gMsg('The eraser only rubs out brush drawings. Draw something first.', 1);
        return;
      }
      const n = newLayer('draw', { name: 'Drawing', w: 54, h: 54, st: [] });
      layer = n.id;
      for (const s of hosts()) s.L.push(copy(n));
    }
    stroke = { id, s: { p: [], w: brush.w, c: brush.c, m: brush.m, er, ...(brush.tex && !er && { t: brush.tex, tc: TX[brush.tex].c }) } };
    for (const q of sameLayers()) {
      q.hide = false;
      q.st.push(stroke.s);
    }
    live = true;
    penMove(X, Y);
  }
  function penMove(X, Y) {
    if (!stroke) return;
    const l = pickedLayer();
    if (!l) return;
    const a = (-l.rot * Math.PI) / 180,
      x = X - l.x,
      y = Y - l.y,
      u = ((x * Math.cos(a) - y * Math.sin(a)) / (l.w / 54)) * (l.fx ? -1 : 1),
      v = ((x * Math.sin(a) + y * Math.cos(a)) / (l.h / 54)) * (l.fy ? -1 : 1),
      p = stroke.s.p,
      n = p.length;
    if (n && Math.hypot(p[n - 2] - u, p[n - 1] - v) < 0.25) return;
    p.push(Math.round(u * 100) / 100, Math.round(v * 100) / 100);
    paint3();
  }
  function penUp() {
    if (!stroke) return;
    stroke = null;
    live = false;
    step2();
    gUI();
    paint3();
  }
  function suck(id, X, Y) {
    const v = viewPic(PART[id]),
      d = v
        .getContext('2d')
        .getImageData(
          clamp(((X + 32) * v.width) / 64, 0, v.width - 1) | 0,
          clamp(((Y + 32) * v.width) / 64, 0, v.height - 1) | 0,
          1,
          1,
        ).data,
      c = hex([d[0], d[1], d[2]]);
    brush.c = c;
    brush.tex = '';
    const l = sameLayers();
    if (l.length && l[0].k !== 'draw') {
      l.forEach((q) => {
        q.c = c;
        if (q.fill === 'tex') q.fill = 'one';
      });
      step2();
    }
    tool = 'move';
    gMsg(`Picked ${c}. The brush${l.length && l[0].k !== 'draw' ? ' and the layer' : ''} now use it.`);
    gUI();
    paint3();
  }
  c2.onpointerdown = (e) => {
    if (kind() !== 's') return;
    c2.setPointerCapture(e.pointerId);
    const f = fr2(),
      px = e.offsetX,
      py = e.offsetY,
      X = (px - f.x) / f.s,
      Y = (py - f.y) / f.s;
    if (e.button === 1 || e.altKey) {
      d2 = { t: 'pan', px, py, x: v2.x, y: v2.y };
      return;
    }
    if (tool === 'pick') return suck(sel3[0], X, Y);
    if (tool !== 'move') return penDown(sel3[0], X, Y);
    const g = pickedLayer()?.lock ? null : grips()?.find((q) => Math.hypot(q.x - px, q.y - py) < 13);
    if (g) {
      d2 = { t: g.n, g, px, py, o: copy(pickedLayer()) };
      return;
    }
    const l = over2(X, Y);
    if (!l) {
      if (layer) {
        layer = null;
        gUI();
        draw2();
      }
      d2 = null;
      return;
    }
    if (l.id !== layer) {
      layer = l.id;
      gTab = 'layers';
      gUI();
    }
    if (e.shiftKey) {
      const n = { ...copy(l), id: newLayer('x').id };
      for (const s of hosts()) s.L.push(copy(n));
      layer = n.id;
    }
    d2 = { t: 'move', px, py, o: copy(pickedLayer()) };
    draw2();
  };
  c2.onpointermove = (e) => {
    pen = [e.offsetX, e.offsetY];
    const f = fr2();
    if (stroke) {
      for (const q of e.getCoalescedEvents?.() ?? [e]) penMove((q.offsetX - f.x) / f.s, (q.offsetY - f.y) / f.s);
      return;
    }
    if (!d2) {
      if (tool !== 'move') draw2();
      return;
    }
    const dx = (e.offsetX - d2.px) / f.s,
      dy = (e.offsetY - d2.py) / f.s,
      o = d2.o;
    if (d2.t === 'pan') {
      v2.x = d2.x + e.offsetX - d2.px;
      v2.y = d2.y + e.offsetY - d2.py;
      draw2();
      return;
    }
    if (!d2.on && Math.hypot(dx, dy) * f.s < 3) return;
    d2.on = live = true;
    const n = {};
    guide = [];
    if (d2.t === 'move') {
      n.x = o.x + dx;
      n.y = o.y + dy;
      if (!e.ctrlKey)
        for (const [k, s, ax] of [
          ['x', 'w', 0],
          ['y', 'h', 1],
        ]) {
          const half = o.rot % 180 ? 0 : o[s] / 2;
          for (const [t, q] of [
            [0, 0],
            [-PANEL + half, -PANEL],
            [PANEL - half, PANEL],
          ])
            if (Math.abs(n[k] - t) < 5 / f.s) {
              n[k] = t;
              guide.push([ax, q]);
              break;
            }
        }
    } else if (d2.t === 'rot') {
      let r = (Math.atan2((e.offsetY - f.y) / f.s - o.y, (e.offsetX - f.x) / f.s - o.x) * 180) / Math.PI + 90;
      const s = Math.round(r / 45) * 45;
      r = e.shiftKey ? Math.round(r / 15) * 15 : Math.abs(r - s) < 3 ? s : Math.round(r);
      n.rot = r > 180 ? r - 360 : r;
    } else {
      const { u, v } = d2.g,
        a = (o.rot * Math.PI) / 180,
        C = Math.cos(a),
        S = Math.sin(a),
        lx = dx * C + dy * S,
        ly = dy * C - dx * S;
      n.w = u ? Math.max(1, o.w + lx * u) : o.w;
      n.h = v ? Math.max(1, o.h + ly * v) : o.h;
      if (u && v && (o.k !== 'shape') !== e.shiftKey) {
        const q = Math.max(n.w / o.w, n.h / o.h);
        n.w = o.w * q;
        n.h = o.h * q;
      }
      if (o.k === 'text') n.fh = 0;
      const mx = ((n.w - o.w) / 2) * u,
        my = ((n.h - o.h) / 2) * v;
      n.x = o.x + mx * C - my * S;
      n.y = o.y + mx * S + my * C;
    }
    for (const l of sameLayers()) Object.assign(l, n);
    paint3();
  };
  c2.onpointerup = c2.onpointercancel = () => {
    if (stroke) return penUp();
    if (d2?.on) {
      live = false;
      guide = [];
      step2();
      gUI();
      paint3();
    } else if (d2?.t === 'move') {
      step2();
      gUI();
    }
    d2 = null;
  };
  c2.onpointerleave = () => {
    pen = null;
    if (tool !== 'move') draw2();
  };
  c2.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const f = fr2(),
        z = clamp(v2.z * Math.exp(-e.deltaY * 0.0012), 1, 10),
        q = z / v2.z,
        cx = f.x - v2.x,
        cy = f.y - v2.y;
      v2.x = (e.offsetX - cx) * (1 - q) + v2.x * q;
      v2.y = (e.offsetY - cy) * (1 - q) + v2.y * q;
      v2.z = z;
      if (z === 1) v2.x = v2.y = 0;
      draw2();
    },
    { passive: false },
  );
  c3.onpointerdown = (e) => {
    spin3++;
    c3.setPointerCapture(e.pointerId);
    const h = tool !== 'move' && page !== 'paints' && ray(e.offsetX, e.offsetY);
    if (h?.at) {
      if (tool === 'pick') return suck(h.p.id, ...h.at);
      penDown(h.p.id, ...h.at);
      return;
    }
    ref = { x: e.clientX, y: e.clientY, m: 0 };
  };
  c3.onpointermove = (e) => {
    if (stroke) {
      const h = ray(e.offsetX, e.offsetY);
      if (h?.at && h.p.id === stroke.id) penMove(...h.at);
      return;
    }
    if (!ref) {
      if (page === 'paints') {
        c3.style.cursor = 'grab';
        c3.title = '';
        return;
      }
      const h = ray(e.offsetX, e.offsetY)?.p.id ?? null;
      if (h !== hover) {
        hover = h;
        c3.title = h && !M.flat ? PART[h].name : '';
        c3.style.cursor = h ? (tool === 'move' ? 'pointer' : 'crosshair') : 'grab';
        draw3();
      }
      return;
    }
    const dx = e.clientX - ref.x,
      dy = e.clientY - ref.y;
    if (!ref.m && Math.hypot(dx, dy) < 4) return;
    ref = { x: e.clientX, y: e.clientY, m: 1 };
    view3.yaw += dx * 0.008;
    view3.pitch = clamp(view3.pitch + dy * 0.008, -1.57, 1.57);
    draw3();
  };
  c3.onpointerup = c3.onpointercancel = (e) => {
    if (stroke) return penUp();
    if (ref && !ref.m && e.type === 'pointerup') {
      const h = ray(e.offsetX, e.offsetY);
      if (h && page !== 'paints') choose3(h.p.id, e.shiftKey || e.ctrlKey || e.metaKey);
    }
    ref = null;
  };
  c3.onpointerleave = () => {
    if (hover) {
      hover = null;
      draw3();
    }
  };
  c3.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      view3.z = clamp(view3.z * Math.exp(-e.deltaY * 0.001), 0.5, 4);
      draw3();
    },
    { passive: false },
  );
  function choose3(id, add, turn) {
    const ids = Array.isArray(id) ? id : [id];
    if (add && ids[0][0] === kind()) {
      for (const i of ids) {
        if (!sel3.includes(i)) sel3.push(i);
        else if (sel3.length > 1) sel3 = sel3.filter((q) => q !== i);
      }
    } else sel3 = [...ids];
    if (!pickedLayer()) layer = null;
    if (kind() !== 's') {
      tool = 'move';
      if (gTab === 'panel' || gTab === 'layers') gTab = 'surface';
    } else if (gTab === 'extras') gTab = 'panel';
    if (kind() === 's') lastSide = sel3[0];
    target = 'p';
    v2.z = 1;
    v2.x = v2.y = 0;
    gMsg();
    gUI();
    draw3();
    draw2();
    if (turn) turnTo(sel3[0]);
  }

  /* ---------- Gold Box editor: panel ---------- */
  const el = (t, a = {}, ...k) => {
    const e = document.createElement(t);
    for (const [n, v] of Object.entries(a)) if (v !== undefined) n.startsWith('on') || n in e ? (e[n] = v) : e.setAttribute(n, v);
    e.append(...k.flat(9).filter((q) => q != null && q !== false));
    return e;
  };
  const sec = (t, ...k) => el('section', {}, t && el('h2', { textContent: t }), ...k),
    note = (t) => el('p', { className: 'note', textContent: t }),
    row = (n, ...k) => el('div', { className: 'row' }, el('span', { textContent: n }), ...k),
    btns = (...k) => el('div', { className: 'btns' }, ...k),
    btn = (t, f, o = {}) => el('button', { textContent: t, onclick: f, ...o });
  const doIt = (f, ui = true) => {
    f();
    live = false;
    step2();
    if (ui) gUI();
    paint3();
  };
  const many = (list, path, out = list) => {
    const k = path.split('.'),
      z = k.pop(),
      at = (o) => k.reduce((a, q) => a[q], o);
    return {
      get: () => at(list()[0])[z],
      set: (v) =>
        out().forEach((o) => {
          const q = at(o);
          if (z in q) q[z] = v;
        }),
    };
  };
  const slide = (n, m, a, b, u = '', st = 1) => {
    const o = el('output', { textContent: Math.round(m.get() * 10) / 10 + u }),
      i = el('input', {
        type: 'range',
        min: a,
        max: b,
        step: st,
        value: m.get(),
        ariaLabel: n,
        oninput: () => {
          live = true;
          m.set(+i.value);
          o.textContent = i.value + u;
          paint3();
        },
        onchange: () => {
          live = false;
          paint3();
          step2();
        },
      });
    return row(n, i, o);
  };
  const col = (n, m) => {
    const i = el('input', {
      type: 'color',
      value: m.get(),
      ariaLabel: n,
      title: n,
      oninput: () => {
        live = true;
        m.set(i.value);
        paint3();
      },
      onchange: () => {
        live = false;
        paint3();
        step2();
      },
    });
    return i;
  };
  const drop = (n, m, o, after) =>
    row(
      n,
      el(
        'select',
        {
          ariaLabel: n,
          onchange: (e) =>
            doIt(() => {
              m.set(e.target.value);
              after?.(e.target.value);
            }),
        },
        Object.entries(o).map(([v, t]) => el('option', { value: v, textContent: t, selected: v === String(m.get()) })),
      ),
    );
  const tick2 = (n, m) =>
    el(
      'label',
      { className: 'check' },
      el('input', { type: 'checkbox', checked: m.get(), onchange: (e) => doIt(() => m.set(e.target.checked)) }),
      n,
    );
  const segs = (o, now, f) =>
    el(
      'div',
      { className: 'seg in' },
      Object.entries(o).map(([v, n]) => {
        const b = btn(n, () => f(v));
        b.setAttribute('aria-pressed', v === now);
        return b;
      }),
    );
  const mini = {};
  const swatch = (t) =>
      (mini[t.id] ??= (() => {
        const c = mk(120, 76);
        c.getContext('2d').drawImage(drawPattern(t.pat, t.c, 200, t.id), 0, 0, 120, 76, 0, 0, 120, 76);
        return c;
      })()),
    again = (s) => {
      const c = mk(s.width, s.height);
      c.getContext('2d').drawImage(s, 0, 0);
      return c;
    };
  const tiny = (f) => {
    const c = mk(64),
      x = c.getContext('2d');
    x.translate(32, 32);
    x.scale(25, 25);
    f(x);
    return c;
  };
  let wantPic = null;
  const askPic = (f) => {
    wantPic = f;
    E('gImg').click();
  };
  function surface(list, base, keep, inLayer) {
    // the controls for one surface; list = the chosen objects, base = where the surface sits in them
    const s = many(list, base).get(),
      all = () => list().map((o) => base.split('.').reduce((a, k) => a[k], o)),
      each = () => {
        if (!inLayer) level();
        return all();
      },
      m = (p) => many(all, p, each),
      tx = TX[s.t],
      cols = s.t === 'plain' ? 1 : s.t === 'grad' || s.t === 'round' ? 2 : tx && tx.img == null ? 4 : 0;
    const set = async (t) => {
        await ready([t]);
        doIt(() =>
          each().forEach((q) => {
            q.t = t;
            if (TX[t]) q.c = [...TX[t].c];
          }),
        );
      },
      kinds = {
        ...(keep && {
          keep: keep === 's' ? 'Keep current' : 'Keep',
          ...(((keep === 's' && !designOf('gold')?.full) || M.flat) && { clean: M.flat ? 'Empty' : 'No icon' }),
        }),
        ...(!inLayer && { plain: 'Colour', grad: 'Blend', round: 'Glow' }),
        tex: 'Texture',
        ...(!inLayer && { img: 'Picture' }),
      };
    return [
      !inLayer &&
        el(
          'div',
          { className: 'btns' },
          Object.entries(kinds).map(([k, n]) => {
            const b = btn(
              n,
              () =>
                k === 'img'
                  ? askPic(async (f) => {
                      const id = await keepPic(f);
                      doIt(() =>
                        each().forEach((q) => {
                          q.t = 'img';
                          q.img = id;
                        }),
                      );
                    })
                  : set(k === 'tex' ? 'polished-gold' : k),
              { className: 'tog' },
            );
            b.setAttribute('aria-pressed', k === 'tex' ? !!tx : k === s.t);
            return b;
          }),
        ),
      cols > 0 &&
        el(
          'div',
          { className: 'btns' },
          Array.from({ length: cols }, (_, i) => col('Colour ' + (i + 1), m('c.' + i))),
          cols > 1 &&
            btn(
              'Shuffle',
              () =>
                doIt(() =>
                  each().forEach((q) => {
                    const h = q.c.slice(0, cols);
                    h.push(h.shift());
                    q.c.splice(0, cols, ...h);
                  }),
                ),
              { title: 'Swap the colours around' },
            ),
          tx &&
            tx.img == null &&
            btn('Random colours', () =>
              doIt(() => {
                const h = Math.random() * 360,
                  k = [
                    [h, 65, 48],
                    [h + 20, 72, 64],
                    [h - 15, 60, 22],
                    [h + 45, 80, 88],
                  ].map(hsl2);
                each().forEach((q) => {
                  q.c = [...k];
                });
              }),
            ),
        ),
      s.t !== 'keep' &&
        s.t !== 'clean' &&
        s.t !== 'plain' && [
          slide('Size', m('sc'), 15, 300, '%'),
          s.t !== 'round' && slide('Turn', m('rot'), -180, 180, '°'),
          !inLayer && slide('Left / right', m('ox'), -50, 50),
          !inLayer && slide('Up / down', m('oy'), -50, 50),
        ],
      (tx || inLayer) && shelfOf(s.t, set),
    ].flat(2);
  }
  const shown = (t) => {
    if (t.img == null) return again(swatch(t));
    const c = mk(120, 76);
    gameImg(t.img).then((i) => {
      const k = Math.max(120 / i.width, 76 / i.height);
      c.getContext('2d').drawImage(i, (120 - i.width * k) / 2, (76 - i.height * k) / 2, i.width * k, i.height * k);
    });
    return c;
  };
  let seek = '';
  const shelfOf = (now, set, only) => {
    if (only && !PAINTS.includes(group)) group = PAINTS.includes(TX[now]?.group) ? TX[now].group : 'Circuits';
    if (group === 'My paints' && (!MKS.list.length || MKS.open)) group = 'Circuits';
    const box = el('div', { className: 'pick' }),
      list = () => {
        const q = seek.trim().toLowerCase(),
          l = q
            ? TEX2.filter(
                (t) =>
                  !(MKS.open && isMine(t.id)) &&
                  (!only || t.img != null) &&
                  (t.name.toLowerCase().includes(q) || tr(t.name).toLowerCase().includes(q)),
              ).slice(0, 80)
            : TEX2.filter((t) => t.group === group);
        box.replaceChildren(
          ...l.map((t) => {
            const b = btn(t.name, () => set(t.id));
            b.prepend(shown(t));
            b.setAttribute('aria-pressed', t.id === now);
            return b;
          }),
          ...(l.length ? [] : [note('No paint with that name.')]),
        );
      },
      find = el('input', {
        type: 'text',
        className: 'seek',
        value: seek,
        placeholder: 'Search all paints',
        ariaLabel: 'Search all paints',
        oninput: (e) => {
          seek = e.target.value;
          list();
        },
      });
    list();
    const og = (n, l) =>
      el(
        'optgroup',
        { label: n },
        l.map((g) => el('option', { value: g, textContent: g, selected: g === group })),
      );
    return [
      row(
        'Kind',
        el(
          'select',
          {
            ariaLabel: 'Kind of texture',
            id: 'gKind',
            onchange: (e) => {
              group = e.target.value;
              seek = '';
              draftOn() ? drawMaker() : gUI();
            },
          },
          og(
            'Paints from the game',
            PAINTS.filter((g) => g !== 'My paints' || (MKS.list.length && !MKS.open)),
          ),
          !only && og('More textures', DRAWN),
        ),
      ),
      find,
      box,
    ];
  };
  const hsl2 = ([h, s, l]) => {
    h = ((h % 360) + 360) % 360;
    const a = ((s / 100) * Math.min(l, 100 - l)) / 100,
      f = (n) => {
        const k = (n + h / 30) % 12;
        return 255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
      };
    return hex([f(0), f(8), f(4)]);
  };
  const addL = (l) =>
    doIt(() => {
      if (M.rect) {
        const k = Math.min(M.rect[2], M.rect[3]) / 256;
        l.w *= k;
        l.h *= k;
      }
      for (const s of hosts()) s.L.push(copy(l));
      layer = l.id;
      tool = 'move';
    });
  const TABS = {
    s: { surface: 'Surface', panel: 'Panel', layers: 'Layers', effects: 'Effects', designs: 'Designs' },
    e: { surface: 'Surface', extras: 'Details', effects: 'Effects', designs: 'Designs' },
    c: { surface: 'Surface', extras: 'Gems', effects: 'Effects', designs: 'Designs' },
  };
  const tabs = () =>
    M.tank
      ? { paint: 'Paint', surface: 'Surface', layers: 'Layers', effects: 'Effects', designs: 'Designs' }
      : M.flat === 'zone'
        ? { zone: 'Zone', surface: 'Surface', layers: 'Layers', effects: 'Effects', designs: 'Designs' }
        : M.flat || M.whole
          ? { surface: 'Surface', layers: 'Layers', effects: 'Effects', designs: 'Designs' }
          : TABS[kind()];
  const PG = {
    paint() {
      return [
        sec(
          'Paint for the whole tank',
          note('Goes on the turret and the hull together, like in the garage. Use “Surface” for one part.'),
          ...shelfOf(
            B0.paint,
            async (t) => {
              await ready([t]);
              doIt(() => {
                B0.paint = t;
              });
            },
            true,
          ),
          btns(btn('Open the Paints page', () => go('paints'))),
        ),
        B0.s.some((s) => s.p.t !== 'keep') &&
          sec(
            'Parts with their own surface',
            note('Some parts have their own surface, so the paint does not show there.'),
            btns(
              btn('Show the paint on every part', () =>
                doIt(() =>
                  B0.s.forEach((s) => {
                    s.p = surf();
                  }),
                ),
              ),
            ),
          ),
      ];
    },
    surface() {
      const k = kind();
      return [
        sec(
          null,
          M === GOLD &&
            k === 's' &&
            segs({ p: 'Panel', b: 'Around the panel' }, target, (v) => {
              target = v;
              gUI();
            }),
          ...surface(chosen, M === GOLD && k === 's' ? target : 'p', M === GOLD ? k : 'e'),
          M !== GOLD &&
            one().p.t !== 'keep' &&
            one().p.t !== 'clean' &&
            slide(M.tank ? 'Metal details' : 'Game shading', many(chosen, 'det'), 0, 100),
          k !== 's' && one().p.t !== 'keep' && slide(k === 'e' ? 'Rounded look' : 'Depth', many(chosen, 'round'), 0, 100),
        ),
        copying(),
      ];
    },
    panel() {
      return [
        sec(
          'Panel shape',
          drop('Shape', many(chosen, 'sh'), PSHAPE),
          slide('Size', many(chosen, 'sz'), 20, 106, '%'),
          slide('Sunken look', many(chosen, 'deep'), 0, 100),
        ),
        sec(
          'Border',
          slide('Width', many(chosen, 'bw'), 0, 8, '', 0.5),
          drop('Style', many(chosen, 'bs'), BSTYLE, () =>
            chosen().forEach((s) => {
              s.bw ||= 2;
            }),
          ),
          row('Colour', col('Border colour', many(chosen, 'bc'))),
        ),
        note('A smaller panel shows more of “Around the panel”, which you set under Surface.'),
      ];
    },
    extras() {
      return kind() === 'e'
        ? [
            spreading() && note('Studs and stripes go on all 12 edges, not on the corners.'),
            sec(
              'Studs',
              slide('How many', many(chosen, 'n'), 0, 12),
              slide('Size', many(chosen, 'ns'), 30, 170, '%'),
              row('Colour', col('Stud colour', many(chosen, 'nc'))),
            ),
            sec('Stripe', slide('Width', many(chosen, 'ln'), 0, 9, '', 0.5), row('Colour', col('Stripe colour', many(chosen, 'lc')))),
          ]
        : [
            spreading() && note('Gems go on all 8 corners, not on the edges.'),
            sec(
              'Corner piece',
              drop('Kind', many(chosen, 'gem'), GEMS),
              slide('Size', many(chosen, 'gs'), 40, 190, '%'),
              row('Colour', col('Gem colour', many(chosen, 'gc'))),
            ),
          ];
    },
    effects() {
      const f = (n, k, a, b, u) => slide(n, many(chosen, k), a, b, u);
      return [
        sec(
          'Finish',
          f('Shine', 'fx.shine', 0, 100),
          f('Dark edges', 'fx.dark', 0, 100),
          f('Scratches', 'fx.wear', 0, 100),
          f('Dirt', 'fx.dirt', 0, 100),
          f('Grain', 'fx.grain', 0, 100),
        ),
        sec(
          'Colours of this part',
          f('Tint', 'adj.h', -180, 180, '°'),
          f('Colour power', 'adj.s', 0, 200),
          f('Brightness', 'adj.b', -60, 60),
          f('Contrast', 'adj.c', 50, 180),
        ),
        btns(btn('Clear effects', () => doIt(() => chosen().forEach((s) => Object.assign(s, fin()))))),
      ];
    },
    layers() {
      const l = pickedLayer(),
        L = lays().L,
        m = (p) => many(sameLayers, p),
        out = [];
      out.push(
        sec(
          'Add',
          btns(
            btn('Text', () => {
              const t = newLayer('text', {
                name: 'Text',
                text: 'GOLD',
                font: 0,
                gap: 0,
                bend: 0,
                c: '#ffd045',
                line: 1,
                up: 30,
                h: 15,
                fh: 15,
              });
              fitText(t);
              addL(t);
            }),
            btn('Picture', () =>
              askPic(async (f) => {
                const id = await keepPic(f),
                  i = PIX[id],
                  k = 36 / Math.max(i.width, i.height);
                addL(newLayer('pic', { name: 'Picture', img: id, w: i.width * k, h: i.height * k, cutout: '' }));
              }),
            ),
            btn('Brush', () => {
              tool = 'brush';
              layer = null;
              gUI();
              draw2();
            }),
          ),
          el(
            'details',
            {
              open: openAdd === 'shape',
              ontoggle: (e) => {
                if (e.target.open) openAdd = 'shape';
                else if (openAdd === 'shape') openAdd = '';
              },
            },
            el('summary', { textContent: 'Shapes' }),
            el(
              'div',
              { className: 'pick six' },
              Object.entries(SHAPES).map(([k, [n, p]]) =>
                el(
                  'button',
                  { title: n, ariaLabel: n, onclick: () => addL(newLayer('shape', { name: n, sh2: k })) },
                  tiny((x) => {
                    x.fillStyle = '#23513b';
                    x.fill(p(), 'evenodd');
                  }),
                ),
              ),
            ),
          ),
          el(
            'details',
            {
              open: openAdd === 'icon',
              ontoggle: (e) => {
                if (e.target.open) openAdd = 'icon';
                else if (openAdd === 'icon') openAdd = '';
              },
            },
            el('summary', { textContent: 'Icons' }),
            el(
              'div',
              { className: 'pick six' },
              PICS.map((k) =>
                el(
                  'button',
                  {
                    title: iconName(k),
                    ariaLabel: iconName(k),
                    onclick: () => addL(newLayer('icon', { name: iconName(k), ic: k, c: '#ffb400', w: 30, h: 30 })),
                  },
                  tiny((x) => ICON[k](x, '#ffb400')),
                ),
              ),
            ),
          ),
        ),
      );
      if (tool === 'brush' || tool === 'erase')
        out.push(
          sec(
            tool === 'brush' ? 'Brush' : 'Eraser',
            slide(
              'Width',
              {
                get: () => brush.w,
                set: (v) => {
                  brush.w = v;
                },
              },
              0.5,
              20,
              '',
              0.5,
            ),
            tool === 'brush' &&
              row(
                'Colour',
                el('input', {
                  type: 'color',
                  value: brush.c,
                  ariaLabel: 'Brush colour',
                  oninput: (e) => {
                    brush.c = e.target.value;
                    brush.tex = '';
                  },
                }),
              ),
            tool === 'brush' &&
              drop(
                'Paint with',
                {
                  get: () => brush.tex,
                  set: (v) => {
                    brush.tex = v;
                    ready([v]);
                  },
                },
                { '': 'The colour', ...Object.fromEntries(TEX2.filter((t) => t.group !== 'Plain').map((t) => [t.id, t.name])) },
              ),
            drop(
              'Mirror',
              {
                get: () => brush.m,
                set: (v) => {
                  brush.m = +v;
                },
              },
              { 1: 'Off', 2: 'Left and right', 4: 'All four corners' },
            ),
            note('You can draw here or straight on the 3D model.'),
          ),
        );
      out.push(
        sec(
          M === GOLD ? 'Layers on this side' : M.flat ? 'Layers' : 'Layers on this part',
          !L.length && note('Nothing here yet. Add text, a shape, an icon or a picture.'),
          ...[...L].reverse().map((q) => {
            const i = L.indexOf(q),
              a = btn((q.k === 'text' ? '“' + q.text + '”' : q.name) + (q.lock ? ' (locked)' : ''), () => {
                layer = layer === q.id ? null : q.id;
                gUI();
                draw2();
              });
            a.setAttribute('aria-pressed', q.id === layer);
            const each2 = (f) =>
                doIt(() =>
                  hosts().forEach((s) => {
                    const j = s.L.findIndex((z) => z.id === q.id);
                    if (j >= 0) f(s.L, j);
                  }),
                ),
              swap = (n) =>
                each2((A, j) => {
                  if (A[j + n]) [A[j], A[j + n]] = [A[j + n], A[j]];
                });
            return el(
              'div',
              { className: 'lay' },
              a,
              btn(q.hide ? 'Show' : 'Hide', () =>
                each2((A, j) => {
                  A[j].hide = !q.hide;
                }),
              ),
              btn('↑', () => swap(1), { title: 'Move up', ariaLabel: 'Move up', disabled: i === L.length - 1 }),
              btn('↓', () => swap(-1), { title: 'Move down', ariaLabel: 'Move down', disabled: !i }),
              btn(
                '✕',
                () => {
                  each2((A, j) => A.splice(j, 1));
                  if (layer === q.id) layer = null;
                  gUI();
                },
                { title: 'Delete', ariaLabel: 'Delete ' + q.name },
              ),
            );
          }),
        ),
      );
      if (!l) return out;
      const k = l.k;
      out.splice(
        tool === 'move' ? 0 : 1,
        0,
        sec(
          k === 'text' ? 'Text' : l.name,
          k === 'text' && [
            row(
              'Text',
              el('input', {
                type: 'text',
                maxLength: 24,
                value: l.text,
                ariaLabel: 'Text',
                oninput: (e) => {
                  const v = e.target.value;
                  sameLayers().forEach((q) => {
                    q.text = v;
                    fitText(q);
                  });
                  live = true;
                  paint3();
                },
                onchange: () => {
                  live = false;
                  step2();
                  paint3();
                },
              }),
            ),
            drop('Letters', many(sameLayers, 'font'), Object.fromEntries(FNT.map(([n], i) => [i, n])), (v) =>
              sameLayers().forEach((q) => {
                q.font = +v;
                fitText(q);
              }),
            ),
            slide('Bend', m('bend'), -100, 100),
            slide(
              'Letter gap',
              {
                get: () => l.gap,
                set: (v) =>
                  sameLayers().forEach((q) => {
                    q.gap = v;
                    fitText(q);
                  }),
              },
              -20,
              60,
            ),
          ],
          (k === 'shape' || k === 'text') && [
            segs({ one: 'Colour', two: 'Blend', tex: 'Texture', ...(k === 'shape' && { none: 'Empty' }) }, l.fill, (v) =>
              doIt(() =>
                sameLayers().forEach((q) => {
                  q.fill = v;
                  if (v === 'none' && !q.line) q.line = 2;
                }),
              ),
            ),
            l.fill !== 'tex' &&
              l.fill !== 'none' &&
              row('Colour', col('Colour', m('c')), l.fill === 'two' && col('Second colour', m('c2'))),
          ],
          k === 'icon' && l.ic !== 'prize' && row('Colour', col('Colour', m('c'))),
          k === 'pic' && [
            drop('Cut out as', m('cutout'), {
              '': 'Whole picture',
              ...Object.fromEntries(Object.entries(SHAPES).map(([a, b]) => [a, b[0]])),
            }),
            btns(
              btn('Remove background', () => cutBack(l)),
              btn('Change picture', () =>
                askPic(async (f) => {
                  const id = await keepPic(f);
                  doIt(() =>
                    sameLayers().forEach((q) => {
                      q.img = id;
                      q.h = (q.w * PIX[id].height) / PIX[id].width;
                    }),
                  );
                }),
              ),
            ),
          ],
          k !== 'draw' &&
            k !== 'icon' &&
            (k !== 'pic' || l.cutout) &&
            row(
              'Outline',
              el('input', {
                type: 'range',
                min: 0,
                max: 6,
                step: 0.25,
                value: l.line,
                ariaLabel: 'Outline width',
                oninput: (e) => {
                  live = true;
                  m('line').set(+e.target.value);
                  paint3();
                },
                onchange: () => {
                  live = false;
                  step2();
                  paint3();
                },
              }),
              col('Outline colour', m('lc')),
            ),
          slide('Raised look', m('up'), 0, 100),
          slide('Shadow', m('sh'), 0, 100),
          row(
            'Glow',
            el('input', {
              type: 'range',
              min: 0,
              max: 100,
              value: l.gl,
              ariaLabel: 'Glow',
              oninput: (e) => {
                live = true;
                m('gl').set(+e.target.value);
                paint3();
              },
              onchange: () => {
                live = false;
                step2();
                paint3();
              },
            }),
            col('Glow colour', m('gc')),
          ),
          slide('Strength', m('op'), 5, 100, '%'),
          drop('Mixing', m('mode'), {
            'source-over': 'Normal',
            multiply: 'Darken',
            screen: 'Lighten',
            overlay: 'Overlay',
            color: 'Colour only',
            luminosity: 'Light only',
            difference: 'Invert',
          }),
          M === GOLD && tick2('May cover the area around the panel', m('over')),
          btns(
            btn('Middle', () =>
              doIt(() =>
                sameLayers().forEach((q) => {
                  q.x = q.y = 0;
                }),
              ),
            ),
            btn('Fill panel', () =>
              doIt(() =>
                sameLayers().forEach((q) => {
                  q.x = q.y = q.rot = 0;
                  q.w = q.h = 2 * PANEL;
                }),
              ),
            ),
            btn('Flip ↔', () =>
              doIt(() =>
                sameLayers().forEach((q) => {
                  q.fx = !q.fx;
                }),
              ),
            ),
            btn('Flip ↕', () =>
              doIt(() =>
                sameLayers().forEach((q) => {
                  q.fy = !q.fy;
                }),
              ),
            ),
            btn('Copy', twin),
            btn(l.lock ? 'Unlock' : 'Lock', () =>
              doIt(() =>
                sameLayers().forEach((q) => {
                  q.lock = !l.lock;
                }),
              ),
            ),
            !M.flat &&
              btn(M === GOLD ? 'Put on all sides' : 'Put on all parts', () =>
                doIt(() =>
                  B0.s.forEach((s) => {
                    const i = s.L.findIndex((q) => q.id === l.id);
                    i < 0 ? s.L.push(copy(l)) : (s.L[i] = copy(l));
                  }),
                ),
              ),
          ),
          l.fill === 'tex' && (k === 'shape' || k === 'text') && el('div', {}, ...surface(sameLayers, 'tx', null, true)),
        ),
      );
      return out;
    },
    designs() {
      const gold = M === GOLD,
        l = shelf(),
        fits = (d) => !d.d?.model || d.d.model === M.geo,
        name = el('input', { type: 'text', maxLength: 40, value: '', placeholder: gold ? 'My gold box' : 'My design', ariaLabel: 'Name' }),
        use = (c, w) =>
          gold
            ? dye(c, w)
            : wear(
                within('gold', () => suitOf(hueBox(c, w))),
                c,
              );
      return [
        !gold &&
          sec(
            'Match',
            note('Puts the style of your Gold Box on this item.'),
            btns(btn('Same as my Gold Box', async () => wear(await goldSuit()), { className: 'go' })),
          ),
        sec(
          'Your own colour',
          gold && note('The diamond and the 1000 stay as they are in the game. Pick a colour for the rest.'),
          gold &&
            segs({ all: 'Whole box', middle: 'Only middle', frame: 'Only frame' }, where2, (v) => {
              where2 = v;
              JSON.stringify(B0) === dyed ? dye(hue2, v) : gUI();
            }),
          row(
            'Colour',
            el('input', {
              type: 'color',
              value: hue2,
              ariaLabel: 'Your own colour',
              onchange: (e) => use(e.target.value, gold ? where2 : 'all'),
            }),
            btn('Use this colour', () => use(hue2, gold ? where2 : 'all')),
          ),
        ),
        gold &&
          sec(
            'Use on everything',
            note(
              'Gives the drop zones, parachutes, flags, turrets and hulls the style of this box. Items you changed yourself stay as they are.',
            ),
            btns(
              btn(
                'Match everything to this box',
                async () => {
                  const left = await dressAll(await goldSuit());
                  gUI();
                  gMsg(left.length ? `Done. These keep your own design: ${left.join(', ')}.` : 'Done. Everything now matches this box.');
                },
                { className: 'go' },
              ),
              suit &&
                btn('Everything else back to standard', async () => {
                  await dressAll(null);
                  gUI();
                  gMsg('The other items have their standard look again.');
                }),
            ),
          ),
        sec(
          'Start again',
          btns(
            btn(spreading() && gold ? 'Clear edges and corners' : 'Clear this part', () =>
              doIt(() =>
                aims().forEach((i) => {
                  B0[i[0]][+i.slice(1)] = freshBox()[i[0]][+i.slice(1)];
                }),
              ),
            ),
            btn(gold ? 'Clear whole box' : 'Clear everything', () =>
              doIt(() => {
                B0 = freshBox();
                layer = null;
              }),
            ),
          ),
        ),
        sec(
          'Save',
          row('Name', name),
          btns(
            btn(
              'Save',
              () => {
                l.unshift({ name: name.value.trim() || tr(name.placeholder), d: packUp() });
                if (stow(l)) {
                  gUI();
                  gMsg('Saved in this browser.');
                } else gMsg('This browser has no room left. Use “Save to a file”.', 1);
              },
              { className: 'go' },
            ),
            btn('Save to a file', () =>
              save(new Blob([JSON.stringify(packUp())], { type: 'application/json' }), fileName() + '-design.json'),
            ),
            btn('Open a file', () => E('gJson').click()),
          ),
        ),
        sec(
          'Saved designs',
          !l.some(fits) && note('Nothing saved yet.'),
          ...l.map(
            (d, i) =>
              fits(d) &&
              el(
                'div',
                { className: 'lay' },
                btn(d.name, () => unpack(d.d), { translate: false }),
                btn(
                  'Delete',
                  () => {
                    l.splice(i, 1);
                    stow(l);
                    gUI();
                  },
                  { ariaLabel: 'Delete ' + d.name },
                ),
              ),
          ),
        ),
      ];
    },
  };
  let openAdd = 'shape';
  const wear = async (st, c) => {
    if (c) hue2 = c;
    await ready(usedIn(JSON.stringify(st)));
    const b = dress(M, st);
    if (JSON.stringify(b.s) === JSON.stringify(freshBox().s)) return gMsg('This item has no colours to match.');
    if (M.tank) b.paint = garage.paint;
    if (B0.z) b.z = copy(B0.z);
    doIt(() => {
      B0 = b;
      layer = null;
    });
  };
  const fileName = () =>
    M === GOLD
      ? 'gold-box'
      : M.whole === 'b'
        ? 'box-' + M.name
        : M.tank || M.whole
          ? `${M.name} ${M.ver}`.replace(' Standard', '').replace(/,/g, '').toLowerCase().replace(/ /g, '-')
          : {
              zone: 'drop-zone-' + room.slice(2),
              flag: 'flag-' + room.slice(2),
              para: room === 'x/para' ? 'parachute' : 'parachute-inside',
              tree: 'tree',
            }[M.flat];
  const twin = () => {
    const l = pickedLayer();
    if (!l) return;
    const n = { ...copy(l), id: newLayer('x').id, x: l.x + 3, y: l.y + 3 };
    doIt(() => {
      (M === GOLD ? sel3.map(get) : hosts()).forEach((s) => s.L.push(copy(n)));
      layer = n.id;
    });
  };
  const copying = () => {
    if (spreading() || M.flat) return null;
    if (M.tank || M.whole)
      return sec(
        'Copy this part',
        btns(
          btn('To all parts', () => {
            const s = one();
            doIt(() =>
              B0.s.forEach((q) => {
                q.p = copy(s.p);
                q.adj = copy(s.adj);
                q.fx = copy(s.fx);
              }),
            );
          }),
        ),
      );
    const k = kind(),
      s = one(),
      rest = (f) =>
        doIt(() => {
          B0[k].forEach((_, i) => {
            if (f(i)) B0[k][i] = copy(s);
          });
        }),
      n = k === 's' ? 'sides' : k === 'e' ? 'edges' : 'corners';
    return sec(
      'Copy this ' + (k === 's' ? 'side' : k === 'e' ? 'edge' : 'corner'),
      btns(
        btn('To all ' + n, () => rest(() => true)),
        k === 's' && btn('To the 4 upright sides', () => rest((i) => i < 4)),
        k === 's' && +sel3[0][1] < 6 && btn('To the opposite side', () => rest((i) => i === (+sel3[0][1] ^ 1))),
      ),
    );
  };
  function cutBack(l) {
    const src = PIX[l.img];
    if (!src) return;
    const c = mk(src.width, src.height),
      x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(src, 0, 0);
    const W = c.width,
      H = c.height,
      d = x.getImageData(0, 0, W, H),
      a = d.data,
      seen = new Uint8Array(W * H),
      st = [];
    for (let i = 0; i < W; i++) st.push(i, (H - 1) * W + i);
    for (let j = 0; j < H; j++) st.push(j * W, j * W + W - 1);
    const r = [a[0], a[1], a[2]];
    let n = 0;
    while (st.length) {
      const p = st.pop();
      if (seen[p]) continue;
      seen[p] = 1;
      const q = p * 4,
        e = Math.hypot(a[q] - r[0], a[q + 1] - r[1], a[q + 2] - r[2]);
      if (a[q + 3] > 8 && e > 60) continue;
      a[q + 3] = e > 40 ? (a[q + 3] * (e - 40)) / 20 : 0;
      n++;
      const X = p % W;
      if (X) st.push(p - 1);
      if (X < W - 1) st.push(p + 1);
      if (p >= W) st.push(p - W);
      if (p < W * (H - 1)) st.push(p + W);
    }
    x.putImageData(d, 0, 0);
    if (n < 20) return gMsg('No plain background found in this picture.', 1);
    const id = 'i' + Date.now().toString(36) + 'c';
    PIX[id] = c;
    doIt(() =>
      sameLayers().forEach((q) => {
        q.img = id;
      }),
    );
    gMsg('Background removed.');
  }
  /* one colour on the box, always with the game's own diamond and 1000 */
  let hue2 = '#d3172e',
    where2 = 'all',
    dyed = '';
  const hueBox = (c, w) => {
    const o = goldFresh(),
      metal = () => ({ ...surf('polished-gold'), c: [c, light(c, 0.22), dark(c, 0.5), light(c, 0.4)], sc: 60 });
    if (w !== 'frame')
      o.s.forEach((s, i) => {
        s.p = { ...surf('round'), c: [light(c, 0.1), dark(c, 0.3), '#ffffff', '#ffffff'], sc: 105 };
        s.sz = 97;
        if (i < 4) s.L.push(newLayer('icon', { id: 'prize', name: iconName('prize'), ic: 'prize', w: 42, h: 42, gl: 22, gc: '#1a0f02' }));
      });
    if (w !== 'middle') {
      o.s.forEach((s) => {
        s.b = metal();
        s.sz = 97;
        s.bw = 1.5;
        s.bc = '#f7cf55';
        s.bs = 'metal';
      });
      [...o.e, ...o.c].forEach((q) => {
        q.p = metal();
      });
    }
    return o;
  };
  const dye = (c, w) => {
    hue2 = c;
    where2 = w;
    doIt(() => {
      B0 = hueBox(c, w);
      dyed = JSON.stringify(B0);
      layer = null;
    });
  };
  /* the style of the Gold Box for the other items. A box from the game gives its own colours and the picture of its front */
  async function goldSuit() {
    const st = within('gold', () => suitOf(B0)),
      d = designOf('gold');
    if (!d) return st;
    const c = compose('gold', 512),
      x = c.getContext('2d', { willReadFrequently: true }),
      flat3 = hashOf('gold') === GAME.mb,
      tone = (...q) => {
        const a = x.getImageData(...q.map((v) => v * 2)).data,
          l = [];
        for (let i = 0; i < a.length; i += 16) l.push([a[i], a[i + 1], a[i + 2]]);
        l.sort((p, q) => p[0] + p[1] + p[2] - q[0] - q[1] - q[2]);
        const m = l.slice((l.length * 0.35) | 0, (l.length * 0.75) | 0);
        return hex([0, 1, 2].map((k) => m.reduce((s, q) => s + q[k], 0) / m.length));
      };
    const plain = roomBox('gold'),
      own = (k) => !['keep', 'clean'].includes(plain[k][0].p.t),
      a = flat3 ? tone(16, 80, 43, 43) : tone(20, 20, 216, 216),
      b = flat3 ? tone(16, 67, 43, 5) : dark(a, 0.35),
      metal = (q) => ({ ...surf('polished-gold'), c: [q, light(q, 0.22), dark(q, 0.5), light(q, 0.4)], sc: 60 });
    if (!own('s')) {
      st.p = { ...surf('grad'), c: [light(a, 0.12), dark(a, 0.28), '#ffffff', '#ffffff'] };
      if (flat3 && !st.L.length) {
        const h = mk(256),
          y = h.getContext('2d');
        y.imageSmoothingQuality = 'high';
        y.drawImage(compose('gold', 1024), 14 * 4, 78.5 * 4, 47 * 4, 47 * 4, 0, 0, 256, 256);
        const id = 'look' + Date.now().toString(36);
        PIX[id] = h;
        st.L = [newLayer('pic', { id: 'front', name: 'Picture', img: id, w: 40, h: 40, cutout: 'rounded' })];
      }
    }
    if (!own('e')) st.e = metal(b);
    if (['keep', 'clean'].includes(plain.s[0].b.t)) st.b = metal(b);
    return st;
  }
  const shelf = () => {
      try {
        return JSON.parse(localStorage.getItem('gold-box-designs') || '[]');
      } catch {
        return [];
      }
    },
    stow = (l) => {
      try {
        localStorage.setItem('gold-box-designs', JSON.stringify(l));
        return true;
      } catch {
        return false;
      }
    };
  const packUp = () => {
    const j = JSON.stringify(B0);
    return {
      app: 'gold-box',
      v: 1,
      ...(M !== GOLD && { model: M.geo }),
      box: copy(B0),
      pics: Object.fromEntries(
        Object.entries(PIX)
          .filter(([k]) => j.includes(`"${k}"`))
          .map(([k, c]) => [k, c.toDataURL('image/webp', 0.92)]),
      ),
    };
  };
  const fill2 = (a, b) => {
    const o = Array.isArray(a) ? [...a] : { ...a };
    for (const k in a)
      if (b && k in b)
        o[k] =
          a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])
            ? fill2(a[k], b[k])
            : typeof a[k] === typeof b[k] || a[k] === null
              ? b[k]
              : a[k];
    return o;
  };
  const ZRANGE = {
    ms: [20, 190],
    mt: [-180, 180],
    mx: [-50, 50],
    my: [-50, 50],
    mo: [5, 100],
    rs: [40, 120],
    rt: [-180, 180],
    rw: [3, 36],
    ro: [5, 100],
    po: [0, 100],
    worn: [0, 100],
    gl: [0, 100],
    op: [10, 100],
    size: [60, 180],
    speed: [5, 100],
    wait: [10, 120],
  };
  const tidyZ = (d, b) => {
    const n = fill2(d, b),
      ok = (k, l) => {
        if (!l.includes(n[k])) n[k] = d[k];
      };
    for (const [k, [a, z]] of Object.entries(ZRANGE)) n[k] = Number.isFinite(n[k]) ? clamp(n[k], a, z) : d[k];
    for (const k of ['pc', 'gc', 'bc']) if (!/^#[0-9a-f]{6}$/i.test(n[k])) n[k] = d[k];
    ok('mid', ['keep', 'none', 'other', 'text', 'pic']);
    ok('ring', ['keep', 'none', 'other']);
    ok('shape', Object.keys(RINGS));
    ok('plate', Object.keys(ZPLATE));
    ok('move', ['still', 'turn', 'pulse', 'blink']);
    ok('beam', ['never', 'drop', 'always']);
    ok('sign', [...ZONES, ...Object.keys(SHAPES).map((k) => 'shape:' + k), ...PICS.map((k) => 'icon:' + k)]);
    n.txt = n.txt.slice(0, 12);
    if (n.mid === 'pic' && !PIX[n.img]) n.mid = 'keep';
    return n;
  };
  const tidy = (box) => {
    const n = freshBox();
    for (const k of ['s', 'e', 'c'])
      n[k] = n[k].map((a, i) => {
        const o = fill2(a, box[k]?.[i]);
        for (const q of ['p', 'b'])
          if (o[q] && !['keep', 'clean', 'plain', 'grad', 'round', 'img'].includes(o[q].t) && !TX[o[q].t]) o[q] = surf();
        return o;
      });
    n.s.forEach((s) => {
      s.L = s.L.filter(
        (l) =>
          ['shape', 'icon', 'text', 'pic', 'draw'].includes(l.k) && (l.k !== 'shape' || SHAPES[l.sh2]) && (l.k !== 'icon' || ICON[l.ic]),
      );
    });
    if (n.z) n.z = tidyZ(n.z, box.z);
    if (M.tank) n.paint = TX[box.paint] ? box.paint : garage.paint;
    return n;
  }; // keeps only what this editor knows
  async function unpack(d) {
    try {
      if (d?.app !== 'gold-box') throw 0;
      for (const [k, u] of Object.entries(d.pics ?? {})) {
        if (!/^data:image\//.test(u)) throw 0;
        const i = await load(u),
          c = mk(i.width, i.height);
        c.getContext('2d').drawImage(i, 0, 0);
        PIX[k] = c;
      }
      await ready(usedIn(JSON.stringify(d.box)));
      if (d.model && d.model !== M.geo) return gMsg('That design belongs to another item.', 1);
      if (!d.model && M !== GOLD) return wear(suitOf(within('gold', () => tidy(d.box))));
      const n = tidy(d.box);
      const old = B0;
      B0 = n;
      try {
        buildAtlas();
      } catch (e) {
        B0 = old;
        throw e;
      }
      layer = null;
      step2();
      gUI();
      paint3();
      gMsg('Design opened.');
    } catch {
      gMsg('That file is not a design from this page.', 1);
    }
  }

  /* ---------- drop zones: the sign in the middle, the frame, the ground plate and what the zone does in the battle ---------- */
  const ZONE0 = (id) => ({
    mid: 'keep',
    sign: id === 'z/repair' ? 'z/crystals' : 'z/repair',
    txt: '1000',
    img: '',
    ms: 100,
    mt: 0,
    mx: 0,
    my: 0,
    mo: 100,
    ring: 'keep',
    shape: 'ring',
    rs: 100,
    rt: 0,
    rw: 14,
    ro: 100,
    plate: 'round',
    pc: '#15181b',
    po: 0,
    worn: 45,
    gl: 0,
    gc: '#ffcf3f',
    op: 100,
    size: 100,
    move: 'still',
    speed: 40,
    beam: id === 'z/gold' ? 'drop' : 'never',
    bc: '#ffcf3f',
    wait: id === 'z/gold' ? 45 : 20,
  });
  const RINGS = {
    ring: 'Ring',
    broken: 'Broken ring',
    double: 'Double ring',
    dashes: 'Dashes',
    square: 'Square',
    soft: 'Rounded square',
    corners: 'Corners',
    hexa: 'Hexagon',
    octa: 'Octagon',
    diamond: 'Diamond',
    target: 'Target',
    gear: 'Gear',
    'g/gold': 'Gold Box frame',
    'g/repair': 'Supply frame',
  };
  const ZSIGN = {},
    ZPLATE = { round: 'Round', square: 'Square', soft: 'Rounded', hexa: 'Hexagon' };
  async function zoneSigns() {
    await document.fonts?.load('700 100px "Barlow Condensed"').catch(() => {}); // the signs and frames of all six zones, cut out once
    await Promise.all(
      ZONES.map(async (id) => {
        if (ZSIGN[id]) return;
        const im = await gameImg(GAME.mine[FLAT[id][1]]),
          W = im.width,
          H = im.height,
          c = mk(W, H),
          x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(im, 0, 0);
        const d = x.getImageData(0, 0, W, H),
          out = [0, 1].map(() => new ImageData(W, H)),
          sum = [
            [0, 0, 0, 0],
            [0, 0, 0, 0],
          ];
        for (let i = 0; i < W * H; i++) {
          const j = i * 4,
            q = SPLIT.zone.f(i % W, (i / W) | 0, 0, 0, 0, W, H, id),
            a = d.data[j + 3];
          out[q].data.set(d.data.subarray(j, j + 4), j);
          for (let k = 0; k < 3; k++) sum[q][k] += d.data[j + k] * a;
          sum[q][3] += a;
        }
        ZSIGN[id] = out.map((o, q) => {
          const e = mk(W, H);
          e.getContext('2d').putImageData(o, 0, 0);
          return { c: e, col: hex(sum[q].slice(0, 3).map((v) => v / Math.max(1, sum[q][3]))) };
        });
      }),
    );
  }
  function ringAt(x, k, w, col) {
    // a frame drawn with one brush, about 105 units from the middle
    const R0 = 96,
      arc = (a, b, r = R0) => {
        x.beginPath();
        x.arc(0, 0, r, a, b);
        x.stroke();
      },
      poly = (n, turn = 0) => {
        x.beginPath();
        for (let i = 0; i < n; i++) {
          const a = turn + (i / n) * Math.PI * 2;
          x.lineTo(Math.cos(a) * R0 * 1.06, Math.sin(a) * R0 * 1.06);
        }
        x.closePath();
        x.stroke();
      },
      H = Math.PI / 2;
    x.strokeStyle = x.fillStyle = col;
    x.lineWidth = w;
    x.lineJoin = 'miter';
    x.lineCap = 'butt';
    if (k === 'ring') arc(0, 7);
    else if (k === 'broken') for (let i = 0; i < 4; i++) arc(i * H + 0.16, (i + 1) * H - 0.16);
    else if (k === 'double') {
      arc(0, 7);
      x.lineWidth = w * 0.45;
      arc(0, 7, R0 - w * 1.25);
    } else if (k === 'dashes') for (let i = 0; i < 16; i++) arc((i * H) / 4 + 0.07, ((i + 1) * H) / 4 - 0.07);
    else if (k === 'square') x.strokeRect(-92, -92, 184, 184);
    else if (k === 'soft') {
      x.beginPath();
      x.roundRect(-94, -94, 188, 188, 40);
      x.stroke();
    } else if (k === 'corners')
      for (let i = 0; i < 4; i++) {
        x.save();
        x.rotate(i * H);
        x.beginPath();
        x.moveTo(-94, -42);
        x.lineTo(-94, -94);
        x.lineTo(-42, -94);
        x.stroke();
        x.restore();
      }
    else if (k === 'hexa') poly(6);
    else if (k === 'octa') poly(8, Math.PI / 8);
    else if (k === 'diamond') {
      x.beginPath();
      x.moveTo(0, -112);
      x.lineTo(112, 0);
      x.lineTo(0, 112);
      x.lineTo(-112, 0);
      x.closePath();
      x.stroke();
    } else if (k === 'target') {
      arc(0, 7, R0 - 6);
      for (let i = 0; i < 4; i++) {
        x.save();
        x.rotate(i * H);
        x.fillRect(-w / 2, -116, w, 46);
        x.restore();
      }
    } else if (k === 'gear') {
      arc(0, 7, R0 - 8);
      for (let i = 0; i < 12; i++) {
        x.save();
        x.rotate((i * H) / 3);
        x.fillRect(-10, -R0 - 12, 20, 18);
        x.restore();
      }
    }
  }
  let wornPic = null;
  const wornOf = () =>
    (wornPic ??= (() => {
      const c = mk(512),
        x = c.getContext('2d');
      let s = 7;
      const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      x.lineCap = 'round';
      for (let i = 0; i < 420; i++) {
        const a = r() < 0.5 ? 0.5 : 2.2,
          X = r() * 512,
          Y = r() * 512,
          l = 4 + r() * 46;
        x.strokeStyle = `rgba(0,0,0,${0.12 + r() * 0.55})`;
        x.lineWidth = 0.6 + r() * 2.6;
        x.beginPath();
        x.moveTo(X, Y);
        x.lineTo(X + Math.cos(a + r() * 0.4) * l, Y + Math.sin(a + r() * 0.4) * l);
        x.stroke();
      }
      for (let i = 0; i < 900; i++) {
        x.fillStyle = `rgba(0,0,0,${0.3 + r() * 0.7})`;
        x.beginPath();
        x.arc(r() * 512, r() * 512, 0.5 + r() ** 3 * 6, 0, 7);
        x.fill();
      }
      return c;
    })()); // scratches and chips that eat into fresh paint
  function agePaint(c, k) {
    const x = c.getContext('2d');
    x.setTransform(1, 0, 0, 1, 0, 0);
    if (!k) return c;
    x.globalCompositeOperation = 'source-atop';
    let s = 11;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) {
      x.fillStyle = r() < 0.5 ? `rgba(255,255,255,${(0.09 * k) / 60})` : `rgba(0,0,0,${(0.1 * k) / 60})`;
      x.save();
      x.translate(r() * 1024, r() * 1024);
      x.rotate(r() * 3);
      x.fillRect(-90 - r() * 90, -16, 180 + r() * 180, 14 + r() * 40);
      x.restore();
    }
    x.globalCompositeOperation = 'destination-out';
    x.globalAlpha = Math.min(1, k / 70);
    x.drawImage(wornOf(), 0, 0, 1024, 1024);
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'source-over';
    return c;
  }
  const greyPic = (c) => {
    const o = mk(c.width),
      x = o.getContext('2d');
    x.drawImage(c, 0, 0);
    x.globalCompositeOperation = 'saturation';
    x.fillStyle = '#808080';
    x.fillRect(0, 0, o.width, o.width);
    x.globalCompositeOperation = 'destination-in';
    x.drawImage(c, 0, 0);
    return o;
  };
  function zoneBase() {
    // the picture under your colours: the game's own one, or your sign and frame
    const z = B0.z,
      o = (M.orig ??= { pic: M.pic, lm: M.lm, cuts: M.cuts }),
      id = M.id,
      k = JSON.stringify([
        z.mid,
        z.mid === 'other' && z.sign,
        z.mid === 'text' && z.txt,
        z.mid === 'pic' && z.img,
        z.ms,
        z.mt,
        z.mx,
        z.my,
        z.ring,
        z.ring === 'other' && [z.shape, z.rw],
        z.rs,
        z.rt,
        (z.mid === 'other' || z.mid === 'text' || z.ring === 'other') && z.worn,
      ]);
    if (M.zk === k) return;
    M.zk = k;
    cache = {};
    if (z.mid === 'keep' && z.ring === 'keep' && z.ms === 100 && z.rs === 100 && !z.mt && !z.mx && !z.my && !z.rt) {
      M.pics = M.marks = null;
      M.pic = o.pic;
      M.lm = o.lm;
      M.cuts = o.cuts;
      return;
    }
    const own = ZSIGN[id],
      make = (f) => {
        const c = mk(1024),
          x = c.getContext('2d');
        x.imageSmoothingQuality = 'high';
        x.scale(4, 4);
        x.translate(128, 128);
        return f(x, c) ?? c;
      },
      split = (q, src) => {
        const c = mk(1024),
          x = c.getContext('2d');
        x.drawImage(src, 0, 0);
        x.globalCompositeOperation = 'destination-in';
        x.drawImage(o.cuts[q].c, 0, 0);
        return c;
      };
    const mid = (grey) =>
      make((x, c) => {
        if (z.mid === 'none') return;
        x.translate(z.mx * 1.28, z.my * 1.28);
        x.rotate((z.mt * Math.PI) / 180);
        x.scale(z.ms / 100, z.ms / 100);
        const col = grey ? '#7c7c7c' : own[0].col;
        if (z.mid === 'keep') {
          x.drawImage(split(0, grey ? o.lm : o.pic), -128, -128, 256, 256);
          return;
        }
        if (z.mid === 'pic') {
          const p = PIX[z.img];
          if (p) {
            const s = 124 / Math.max(p.width, p.height);
            x.drawImage(p, (-p.width * s) / 2, (-p.height * s) / 2, p.width * s, p.height * s);
          }
          return grey ? greyPic(c) : c;
        }
        if (z.mid === 'text') {
          x.font = '700 100px Barlow Condensed,Bahnschrift,"Arial Narrow",sans-serif';
          const w = x.measureText(z.txt || ' ').width,
            s = Math.min(1.25, 142 / w);
          x.scale(s, s);
          x.fillStyle = col;
          x.textAlign = 'center';
          x.textBaseline = 'middle';
          x.fillText(z.txt, 0, 6);
          return agePaint(c, z.worn);
        }
        if (ZSIGN[z.sign]) {
          x.drawImage(ZSIGN[z.sign][0].c, -128, -128, 256, 256);
          return grey ? greyPic(c) : c;
        }
        const [a, n] = z.sign.split(':');
        x.scale(62, 62);
        if (a === 'icon' && ICON[n]) {
          ICON[n](x, own[0].col);
          agePaint(c, z.worn);
          return grey ? greyPic(c) : c;
        }
        x.fillStyle = col;
        x.fill((SHAPES[n] ?? SHAPES.star5)[1](), 'evenodd');
        return agePaint(c, z.worn);
      });
    const ring = (grey) =>
      make((x, c) => {
        if (z.ring === 'none') return;
        x.rotate((z.rt * Math.PI) / 180);
        x.scale(z.rs / 100, z.rs / 100);
        if (z.ring === 'keep') {
          x.drawImage(split(1, grey ? o.lm : o.pic), -128, -128, 256, 256);
          return;
        }
        const g = z.shape.startsWith('g/') && ZSIGN['z/' + z.shape.slice(2)];
        if (g) {
          x.drawImage(g[1].c, -128, -128, 256, 256);
          return grey ? greyPic(c) : c;
        }
        ringAt(x, z.shape, z.rw, grey ? '#7c7c7c' : own[1].col);
        return agePaint(c, z.worn);
      });
    M.pics = [mid(), ring()];
    M.lms = [mid(true), ring(true)];
    const all = mk(1024);
    all.getContext('2d').fillRect(0, 0, 1024, 1024);
    M.cuts = [0, 1].map(() => ({ c: all, x0: 0, y0: 0, w: 256, h: 256 }));
    M.pic = M.pics[0];
    M.lm = M.lms[0];
    const reach = (74 * z.ms) / 100;
    M.marks = [0, 1].map((q) => {
      const c = mk(1024),
        x = c.getContext('2d');
      if (q) {
        x.fillRect(0, 0, 1024, 1024);
        x.globalCompositeOperation = 'destination-out';
      }
      if (z.mid !== 'none') {
        x.beginPath();
        x.arc(512 + z.mx * 5.12, 512 + z.my * 5.12, reach * 4, 0, 7);
        x.fill();
      }
      return c;
    });
  }
  const plateAt = (x, k) => {
    x.beginPath();
    if (k === 'square') x.rect(-122, -122, 244, 244);
    else if (k === 'soft') x.roundRect(-120, -120, 240, 240, 44);
    else if (k === 'hexa') for (let i = 0; i < 6; i++) x.lineTo(Math.cos((i * Math.PI) / 3) * 122, Math.sin((i * Math.PI) / 3) * 122);
    else x.arc(0, 0, 120, 0, 7);
    x.fill();
  };
  function zoneMix(parts) {
    // plate, frame and sign on top of each other; parts = the finished sign and frame
    const z = B0.z,
      c = mk(1024),
      x = c.getContext('2d');
    if (z.po) {
      x.save();
      x.scale(4, 4);
      x.translate(128, 128);
      x.fillStyle = z.pc;
      x.globalAlpha = z.po / 100;
      plateAt(x, z.plate);
      x.restore();
    }
    for (const q of [1, 0]) {
      if (q ? z.ring === 'none' : z.mid === 'none') continue;
      const put = () => {
        x.globalAlpha = (q ? z.ro : z.mo) / 100;
        x.drawImage(parts[q], 0, 0);
      };
      if (z.gl) {
        x.shadowColor = z.gc;
        x.shadowBlur = z.gl * 0.9;
        put();
        if (z.gl > 50) put();
        x.shadowColor = 'transparent';
        x.shadowBlur = 0;
      }
      put();
    }
    x.globalAlpha = 1;
    if (z.op === 100) return c;
    const o = mk(1024),
      y = o.getContext('2d');
    y.globalAlpha = z.op / 100;
    y.drawImage(c, 0, 0);
    return o;
  }
  const zoneTiles = (list, now, set) =>
    el(
      'div',
      { className: 'pick six tiles' },
      list.map(([k, n, f]) => {
        const c = mk(96),
          x = c.getContext('2d');
        x.translate(48, 48);
        f(x);
        const b = el('button', { title: n, ariaLabel: n, onclick: () => set(k) }, c);
        b.setAttribute('aria-pressed', k === now);
        return b;
      }),
    );
  const zoneSet = (o) => doIt(() => Object.assign(B0.z, o)),
    signName = () => (room === 'z/gold' || room === 'z/crystals' ? 'diamond' : 'sign'),
    zoneCol = (q) => ({
      get: () => (B0.s[q].p.t === 'plain' ? B0.s[q].p.c[0] : ZSIGN[room][q].col),
      set: (v) => {
        const p = B0.s[q].p;
        p.t = 'plain';
        p.c = [v, ...p.c.slice(1)];
      },
    });
  const ZSTYLE = {
    'No sign': { mid: 'none' },
    'Only the sign': { ring: 'none', ms: 130 },
    'Clean ring': { mid: 'none', ring: 'other', shape: 'ring', rw: 10, worn: 0 },
    Target: { mid: 'other', sign: 'shape:circle', ms: 34, ring: 'other', shape: 'target', rw: 12, move: 'turn' },
    'Dark plate': { po: 72, pc: '#15181b' },
    Neon: { gl: 80, worn: 0, ring: 'other', shape: 'soft', rw: 8, move: 'pulse' },
    'Gear plate': { ring: 'other', shape: 'gear', rw: 16, po: 45, pc: '#23282d', move: 'turn' },
  };
  PG.zone = () => {
    const z = B0.z,
      m = (k) => ({
        get: () => z[k],
        set: (v) => {
          B0.z[k] = v;
        },
      }),
      num = (n, k, a, b, u, s) => slide(n, m(k), a, b, u, s),
      sign = signName(),
      painted = (q) => B0.s[q].p.t !== 'keep',
      colours = (q, t) =>
        row(
          t,
          col(t, zoneCol(q)),
          painted(q) &&
            btn('Original colour', () =>
              doIt(() => {
                B0.s[q].p = surf();
              }),
            ),
        );
    const gameSigns = ZONES.filter((id) => id !== room).map((id) => [
        id,
        FLAT[id][0],
        (x) => x.drawImage(ZSIGN[id][0].c, -78, -78, 156, 156),
      ]),
      shapes = Object.entries(SHAPES).map(([k, [n, p]]) => [
        'shape:' + k,
        n,
        (x) => {
          x.scale(32, 32);
          x.fillStyle = '#e8a90f';
          x.fill(p(), 'evenodd');
        },
      ]),
      icons = PICS.filter((k) => k !== 'prize').map((k) => [
        'icon:' + k,
        iconName(k),
        (x) => {
          x.scale(34, 34);
          ICON[k](x, '#ffb400');
        },
      ]);
    return [
      sec(
        'Sign in the middle',
        el(
          'div',
          { className: 'btns' },
          btn(
            z.mid === 'none' ? `Bring the ${sign} back` : `Remove the ${sign}`,
            () => zoneSet({ mid: z.mid === 'none' ? 'keep' : 'none' }),
            { id: 'zNone', className: z.mid === 'none' ? '' : 'go' },
          ),
        ),
        segs({ keep: 'Original', none: 'None', other: 'Sign', text: 'Text', pic: 'Picture' }, z.mid, (v) => {
          if (v === 'pic')
            return askPic(async (f) => {
              const id = await keepPic(f);
              zoneSet({ mid: 'pic', img: id });
            });
          zoneSet({ mid: v });
        }),
        z.mid === 'other' && zoneTiles([...gameSigns, ...shapes, ...icons], z.sign, (k) => zoneSet({ sign: k })),
        z.mid === 'text' &&
          row(
            'Text',
            el('input', {
              type: 'text',
              maxLength: 12,
              value: z.txt,
              ariaLabel: 'Text in the middle',
              oninput: (e) => {
                live = true;
                B0.z.txt = e.target.value;
                paint3();
              },
              onchange: () => {
                live = false;
                step2();
                paint3();
              },
            }),
          ),
        z.mid !== 'none' && [
          z.mid !== 'pic' && colours(0, 'Colour'),
          num('Size', 'ms', 20, 190, '%'),
          num('Turn', 'mt', -180, 180, '°'),
          num('Left / right', 'mx', -50, 50),
          num('Up / down', 'my', -50, 50),
          num('Strength', 'mo', 5, 100, '%'),
        ],
      ),
      sec(
        'Frame',
        segs({ keep: 'Original', none: 'None', other: 'Other frame' }, z.ring, (v) => zoneSet({ ring: v })),
        z.ring === 'other' &&
          zoneTiles(
            Object.entries(RINGS).map(([k, n]) => [
              k,
              n,
              (x) => {
                const g = k.startsWith('g/') && ZSIGN['z/' + k.slice(2)];
                x.scale(0.38, 0.38);
                g ? x.drawImage(g[1].c, -120, -120, 240, 240) : ringAt(x, k, 16, '#e8a90f');
              },
            ]),
            z.shape,
            (k) => zoneSet({ shape: k }),
          ),
        z.ring !== 'none' && [
          colours(1, 'Colour'),
          z.ring === 'other' && !z.shape.startsWith('g/') && num('Thickness', 'rw', 3, 36),
          num('Size', 'rs', 40, 120, '%'),
          num('Turn', 'rt', -180, 180, '°'),
          num('Strength', 'ro', 5, 100, '%'),
        ],
      ),
      sec(
        'Look',
        drop('Plate below', m('plate'), ZPLATE),
        row(
          'Plate',
          el('input', {
            type: 'range',
            min: 0,
            max: 100,
            value: z.po,
            ariaLabel: 'Plate strength',
            oninput: (e) => {
              live = true;
              B0.z.po = +e.target.value;
              paint3();
            },
            onchange: () => {
              live = false;
              step2();
              paint3();
            },
          }),
          col('Plate colour', m('pc')),
        ),
        row(
          'Glow',
          el('input', {
            type: 'range',
            min: 0,
            max: 100,
            value: z.gl,
            ariaLabel: 'Glow',
            oninput: (e) => {
              live = true;
              B0.z.gl = +e.target.value;
              paint3();
            },
            onchange: () => {
              live = false;
              step2();
              paint3();
            },
          }),
          col('Glow colour', m('gc')),
        ),
        (z.mid === 'other' || z.mid === 'text' || z.ring === 'other') && num('Worn paint', 'worn', 0, 100),
        num('Whole zone', 'op', 10, 100, '%'),
      ),
      sec(
        'Quick styles',
        el(
          'div',
          { className: 'btns' },
          Object.entries(ZSTYLE).map(([n, o]) =>
            btn(n, () =>
              doIt(() => {
                const f = ZONE0(room);
                B0.z = { ...f, size: z.size, wait: z.wait, ...o };
              }),
            ),
          ),
        ),
      ),
      sec(
        'In the battle',
        note('These change how the zone behaves on the Battle page. The picture file you download does not contain them.'),
        num('Zone size', 'size', 60, 180, '%'),
        drop('Movement', m('move'), { still: 'Stays still', turn: 'Turns', pulse: 'Pulses', blink: 'Blinks before a drop' }),
        z.move !== 'still' && num('Speed', 'speed', 5, 100),
        drop('Light beam', m('beam'), { never: 'Never', drop: 'When a box is coming', always: 'Always' }),
        z.beam !== 'never' && row('Beam colour', col('Beam colour', m('bc'))),
        num(room === 'z/gold' ? 'Next Gold Box' : 'Next box', 'wait', 10, 120, ' s'),
        btns(btn('Try it in the battle', () => go('battle'))),
      ),
      sec(
        'All drop zones',
        note('Puts this sign, frame and look on the other five zones. Their own colours stay.'),
        btns(
          btn(
            'Use on all 6 drop zones',
            async () => {
              const from = copy(B0.z);
              for (const id of ZONES)
                if (id !== room) {
                  await needRoom(id);
                  within(id, () => {
                    B0.z = { ...copy(from), wait: B0.z.wait, beam: B0.z.beam, bc: B0.z.bc };
                    step2();
                  });
                }
              E('gxParts').of = '';
              gUI();
              paint3();
              gMsg('All 6 drop zones have this look now.');
            },
            { id: 'zAll' },
          ),
          btn('Back to standard', () =>
            doIt(() => {
              B0 = freshBox();
              layer = null;
            }),
          ),
        ),
      ),
    ];
  };

  const TOOLS = { move: 'Select', brush: 'Brush', erase: 'Eraser', pick: 'Pick colour' };
  function gUI() {
    wearNow();
    const k = kind(),
      all = IDS(k),
      many2 = sel3.length > 1;
    let title =
      M !== GOLD
        ? many2
          ? sel3.length === all.length
            ? 'All parts'
            : sel3.length + ' parts'
          : PART[sel3[0]].name
        : many2
          ? sel3.length === all.length
            ? { s: 'All 6 sides', e: 'All 12 edges', c: 'All 8 corners' }[k]
            : sel3.length + { s: ' sides', e: ' edges', c: ' corners' }[k]
          : PART[sel3[0]].name;
    if (!tabs()[gTab]) gTab = 'surface';
    const sc = E('gxScope'),
      item = M !== GOLD,
      only = item
        ? many2
          ? 'Only these parts'
          : 'Only this part'
        : k === 's'
          ? ''
          : many2
            ? 'Only these ' + (k === 'e' ? 'edges' : 'corners')
            : 'Only this ' + (k === 'e' ? 'edge' : 'corner');
    if (gTab === 'zone') title = titleOf(room);
    sc.hidden = (k === 's' && !item) || PARTS.length < 2 || gTab === 'zone';
    if (!sc.hidden)
      sc.replaceChildren(
        ...[
          [only, false, 'Changes stay on what you picked'],
          ['Apply to all', true, item ? 'All parts of this item' : 'All 12 edges and all 8 corners'],
        ].map(([n, v, t]) => {
          const b = btn(
            n,
            () => {
              applyAll = v;
              if (v && (item ? !cleanPart(PART[sel3[0]]) : JSON.stringify(one()) !== untouched[k])) {
                const w = gWas;
                doIt(matchAll);
                if (gWas !== w) allMark = gWas;
                gUI();
              } else {
                gUI();
                draw3();
              }
              gMsg(
                v
                  ? item
                    ? 'Changes go to every part.'
                    : 'Changes go to all 12 edges and 8 corners.'
                  : item
                    ? 'Changes stay on what you picked.'
                    : 'Changes stay on ' + PART[sel3[0]].name.toLowerCase() + (many2 ? ' and the others you picked.' : '.'),
              );
              [...sc.children][+v].focus();
            },
            { title: t },
          );
          b.setAttribute('aria-pressed', v === applyAll);
          return b;
        }),
      );
    E('gTitle').textContent = spreading() ? (item ? 'All parts' : 'All edges and corners') : title;
    E('gHint3').textContent = item
      ? 'Click a part. Drag to turn, scroll to zoom.'
      : 'Click any side, edge or corner. Drag to turn, scroll to zoom.';
    E('gx').classList.toggle('item', item);
    E('gCap').textContent = many2 || spreading() ? `Showing: ${PART[sel3[0]].name}` : '';
    E('gHint').textContent =
      k !== 's'
        ? 'Change this part with the tools on the left.'
        : tool === 'move'
          ? 'Click a layer to move it. Scroll to zoom, Alt+drag to move around.'
          : tool === 'pick'
            ? 'Click a colour here or on the 3D model.'
            : 'Draw here or straight on the 3D model.';
    E('gxTabs').replaceChildren(
      ...Object.entries(tabs()).map(([v, n]) => {
        const b = btn(n, () => {
          gTab = v;
          gMsg();
          gUI();
          E('gBody').parentElement.scrollTop = 0;
        });
        b.setAttribute('aria-pressed', v === gTab);
        return b;
      }),
    );
    const side = E('gBody').parentElement,
      y = side.scrollTop;
    const pre =
      k === 's'
        ? null
        : drop(
            k === 'e' ? 'Which edge' : 'Which corner',
            { get: () => (many2 ? (sel3.length === all.length ? 'all' : 'some') : sel3[0]), set: () => {} },
            {
              all: 'All of them',
              ...(many2 && sel3.length < all.length && { some: 'The chosen ones' }),
              ...Object.fromEntries(all.map((i) => [i, PART[i].name])),
            },
          );
    if (pre)
      pre.querySelector('select').onchange = (e) => {
        const v = e.target.value;
        if (v !== 'some') choose3(v === 'all' ? all : v, false, v !== 'all');
      };
    E('gBody').replaceChildren(...[pre, ...PG[gTab]()].filter(Boolean));
    side.scrollTop = y;
    E('gxTools').replaceChildren(
      ...(k === 's'
        ? [
            ...Object.entries(TOOLS).map(([v, n]) => {
              const b = btn(n, () => {
                tool = v;
                if (v === 'brush' || v === 'erase') gTab = 'layers';
                gUI();
                draw2();
              });
              b.setAttribute('aria-pressed', v === tool);
              return b;
            }),
            (() => {
              const b = btn('Grid', () => {
                grid = !grid;
                gUI();
                draw2();
              });
              b.setAttribute('aria-pressed', grid);
              return b;
            })(),
          ]
        : []),
      (() => {
        const b = btn(
          'Outline',
          () => {
            marks = !marks;
            gUI();
            draw3();
          },
          { title: 'Show which part is chosen on the 3D box' },
        );
        b.setAttribute('aria-pressed', marks);
        return b;
      })(),
    );
    c2.style.cursor = k !== 's' ? 'default' : tool === 'move' ? 'move' : tool === 'pick' ? 'crosshair' : 'none';
    parts2();
    bar();
  }
  function parts2() {
    const nav = E('gxParts'),
      s = IDS('s');
    if (nav.of !== room) {
      nav.replaceChildren();
      nav.of = room;
      if (M !== GOLD) {
        strip(nav);
        if (PARTS.length > 1) nav.append(btn('All parts', () => choose3(s)));
        s.forEach((i) => {
          const b = btn('', (e) => choose3(i, e.shiftKey || e.ctrlKey || e.metaKey, true), { title: 'Shift+click picks more than one' });
          b.dataset.p = i;
          b.append(mk(108), PART[i].name);
          nav.append(b);
        });
      }
    }
    if (M !== GOLD) {
      nav.querySelectorAll('[data-p]').forEach((b) => b.setAttribute('aria-pressed', sel3.includes(b.dataset.p)));
      return;
    }
    if (!nav.children.length) {
      nav.append(btn('All 6 sides', () => choose3(s)));
      s.forEach((i) => {
        const b = btn('', (e) => choose3(i, e.shiftKey || e.ctrlKey || e.metaKey, true), { title: 'Shift+click picks more than one' });
        b.dataset.p = i;
        b.append(mk(108), SIDE[+i[1]]);
        nav.append(b);
      });
      nav.append(
        btn('Edges of this side', () => choose3(IDS('e').filter((i) => PART[i].sides.includes(+lastSide[1])))),
        btn('All edges', () => choose3(IDS('e'))),
        btn('All corners', () => choose3(IDS('c'))),
      );
    }
    const c = nav.children,
      n = sel3.length,
      k = kind();
    c[0].setAttribute('aria-pressed', k === 's' && n === 6);
    s.forEach((i, j) => c[j + 1].setAttribute('aria-pressed', sel3.includes(i)));
    const around1 = k === 'e' && n === 4 && sel3.every((i) => PART[i].sides.includes(+lastSide[1]));
    c[7].setAttribute('aria-pressed', around1);
    c[7].textContent = `Edges of ${SIDE[+lastSide[1]].toLowerCase()}`;
    c[8].setAttribute('aria-pressed', k === 'e' && n === 12);
    c[9].setAttribute('aria-pressed', k === 'c' && n === 8);
  }
  function thumbs() {
    if (M !== GOLD) {
      for (const b of E('gxParts').querySelectorAll('[data-p]')) {
        const p = PART[b.dataset.p],
          h = p && cache[b.dataset.p],
          c = b.firstChild,
          key = room + (M.flat ? JSON.stringify(B0) : h?.k + h?.u);
        if (!p || c.k === key) continue;
        c.k = key;
        const v = viewPic(p),
          x = c.getContext('2d');
        x.imageSmoothingQuality = 'high';
        x.clearRect(0, 0, 108, 108);
        x.fillStyle = '#8b9584';
        x.fillRect(0, 0, 108, 108);
        const t = M.flat
          ? (() => {
              const q = mk(v.width),
                y = q.getContext('2d');
              y.drawImage(v, 0, 0);
              y.globalCompositeOperation = 'destination-in';
              y.scale(q.width / 64, q.width / 64);
              y.translate(32, 32);
              placeOf(p.i)(y);
              y.drawImage(maskOf(p).c, 0, 0, 256, 256);
              return q;
            })()
          : v;
        x.drawImage(t, (v.width * 5) / 64, (v.width * 5) / 64, (v.width * 54) / 64, (v.width * 54) / 64, 0, 0, 108, 108);
      }
      return;
    }
    for (const b of E('gxParts').querySelectorAll('[data-p]')) {
      const h = cache[b.dataset.p],
        c = b.firstChild;
      if (!h || (c.k === h.k && c.u === h.u)) continue;
      c.k = h.k;
      c.u = h.u;
      const x = c.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.clearRect(0, 0, 108, 108);
      x.drawImage(h.v, (32 - HALF) * KP, (32 - HALF) * KP, 2 * HALF * KP, 2 * HALF * KP, 0, 0, 108, 108);
    }
  }

  /* ---------- Gold Box editor: buttons, keys, files ---------- */
  E('gUndo').onclick = () => back(gU, gR);
  E('gRedo').onclick = () => back(gR, gU);
  E('gSize').onchange = (e) => {
    $('size').value = e.target.value;
  };
  E('gSave').onclick = async () => {
    const b = E('gSave');
    b.disabled = true;
    try {
      gMsg('Making the files…');
      await tick();
      if (M !== GOLD) {
        const n = fileName();
        save(zip(await itemFiles(room, '')), n + '.zip');
        gMsg(`Saved ${n}.zip with the picture and the game files.`);
        return;
      }
      const f = await boxFiles('gold');
      save(
        zip([
          ['gold.png', await bytes(f.png)],
          ['box.jpg', await bytes(f.jpg)],
        ]),
        'gold.zip',
      );
      gMsg('Saved gold.zip with the PNG and the game file box.jpg.');
    } catch (e) {
      console.error(e);
      gMsg('The download did not work. Try again.', 1);
    } finally {
      b.disabled = false;
    }
  };
  E('gPng').onclick = () => {
    const m = marks;
    marks = false;
    draw3();
    c3.toBlob((b) => {
      save(b, fileName() + '-picture.png');
      gMsg('Saved a picture of what you see now.');
    });
    marks = m;
    draw3();
  };
  const picFile = async (f, fn) => {
    if (!f?.type.startsWith('image/')) return gMsg('Use a PNG, JPG or WebP picture.', 1);
    const u = URL.createObjectURL(f);
    try {
      await fn(u);
    } catch {
      gMsg('Could not read that picture.', 1);
    }
    URL.revokeObjectURL(u);
  };
  E('gImg').onchange = (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f && wantPic) picFile(f, wantPic);
  };
  const openJson = async (f) => {
    try {
      await unpack(JSON.parse(await f.text()));
    } catch {
      gMsg('That file is not a design from this page.', 1);
    }
  };
  E('gJson').onchange = (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) openJson(f);
  };
  const dropIn = (f) =>
    /\.json$/i.test(f.name)
      ? openJson(f)
      : picFile(f, async (u) => {
          const id = await keepPic(u);
          if (kind() === 's') {
            const i = PIX[id],
              k = 36 / Math.max(i.width, i.height);
            gTab = 'layers';
            addL(newLayer('pic', { name: 'Picture', img: id, w: i.width * k, h: i.height * k, cutout: '' }));
          } else
            doIt(() => {
              level();
              chosen().forEach((s) => {
                s.p.t = 'img';
                s.p.img = id;
              });
            });
        });
  addEventListener(
    'keydown',
    (e) => {
      if (!gOpen) return;
      e.stopImmediatePropagation();
      const k = e.key.toLowerCase(),
        typing = e.target.matches('input[type=text]');
      if ((e.ctrlKey || e.metaKey) && !typing) {
        if (k === 'z') {
          e.preventDefault();
          e.shiftKey ? back(gR, gU) : back(gU, gR);
        }
        if (k === 'y') {
          e.preventDefault();
          back(gR, gU);
        }
        if (k === 'd') {
          e.preventDefault();
          draftOn() ? MKS.tab === 'obj' && twinObj() : twin();
        }
        return;
      }
      if (typing || e.target.matches('select,input')) return;
      if (page === 'paints') return draftOn() ? objKey(e, k) : undefined;
      const a = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
      if (e.target === c3 && a) {
        e.preventDefault();
        view3.yaw += a[0] * 0.12;
        view3.pitch = clamp(view3.pitch + a[1] * 0.1, -1.57, 1.57);
        return draw3();
      }
      if (e.target === c3 && (k === '+' || k === '=' || k === '-')) {
        view3.z = clamp(view3.z * (k === '-' ? 0.9 : 1.1), 0.5, 4);
        return draw3();
      }
      if (page === 'paints') return;
      const l = pickedLayer();
      if (l && a && !l.lock) {
        e.preventDefault();
        const s = e.shiftKey ? 5 : 0.5;
        doIt(
          () =>
            sameLayers().forEach((q) => {
              q.x += a[0] * s;
              q.y += a[1] * s;
            }),
          false,
        );
      }
      if (l && (k === 'delete' || k === 'backspace')) {
        e.preventDefault();
        doIt(() => {
          hosts().forEach((s) => {
            s.L = s.L.filter((q) => q.id !== l.id);
          });
          layer = null;
        });
      }
      if (k === 'escape') {
        layer = null;
        tool = 'move';
        gUI();
        draw2();
      }
      if (kind() === 's' && { v: 1, b: 1, e: 1, i: 1 }[k]) {
        tool = { v: 'move', b: 'brush', e: 'erase', i: 'pick' }[k];
        if (k === 'b' || k === 'e') gTab = 'layers';
        gUI();
        draw2();
      }
    },
    true,
  );
  addEventListener(
    'paste',
    (e) => {
      if (!gOpen) return;
      e.stopImmediatePropagation();
      if (page === 'paints') {
        const f = e.clipboardData.files[0];
        if (f) {
          e.preventDefault();
          mineFile(f);
        }
        return;
      }
      if (e.clipboardData.files[0]) dropIn(e.clipboardData.files[0]);
    },
    true,
  );
  addEventListener(
    'drop',
    (e) => {
      if (!gOpen) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      document.body.classList.remove('over');
      if (e.dataTransfer.files[0]) (page === 'paints' ? mineFile : dropIn)(e.dataTransfer.files[0]);
    },
    true,
  );
  addEventListener('resize', () => {
    draw3();
    draw2();
  });
  /* ---------- pages: the same row of buttons on top everywhere ---------- */
  const PAGES = {
      boxes: 'Boxes',
      gold: 'Gold Box',
      zones: 'Drop zones',
      extras: 'Parachute and flags',
      turrets: 'Turrets',
      hulls: 'Hulls',
      paints: 'Paints',
      items: 'More items',
      battle: 'Battle',
    },
    lastIn = { gold: 'gold', zones: 'z/gold', extras: 'x/para' };
  let page = 'boxes',
    goNo = 0;
  const PICTO = {
    boxes: '<path d="M3 8l9-5 9 5v8.500l-9 5-9-5zM3 8l9 5 9-5M12 13v8.500"/>',
    gold: '<rect x="4" y="4" width="16" height="16" rx="3.500"/><path d="M8.500 9.500h7l1.800 2.300L12 17l-5.300-5.200z"/>',
    zones:
      '<path d="M4 9V6.500A2.500 2.500 0 0 1 6.500 4H9M15 4h2.500A2.500 2.500 0 0 1 20 6.500V9M20 15v2.500a2.500 2.500 0 0 1-2.500 2.500H15M9 20H6.500A2.500 2.500 0 0 1 4 17.500V15"/><circle cx="12" cy="12" r="2.500"/>',
    extras:
      '<path d="M3 11a9 8 0 0 1 18 0c-2-1.500-4-1.500-6 0-2-1.500-4-1.500-6 0-2-1.500-4-1.500-6 0zM3 11l7.500 7M21 11l-7.500 7M9 11l2 7M15 11l-2 7"/><rect x="10" y="18" width="4" height="3.500"/>',
    turrets: '<path d="M4 10.500h8.500l2 2.500v4H3v-4zM13 12h8.500"/>',
    hulls: '<path d="M3 9h15l3 4H3zM5 13h14a3 3 0 0 1 0 6H5a3 3 0 0 1 0-6zM6 16h.1M12 16h.1M18 16h.1"/>',
    paints: '<path d="M4 4h13v6H4zM17 6h3v6h-8v3"/><rect x="10" y="15" width="4" height="6" rx="1"/>',
    items:
      '<circle cx="12" cy="13" r="6"/><path d="M12 7V3.500M12 22.500V19M6 13H2.500M21.500 13H18M7.800 8.800L5.500 6.500M18.500 19.500l-2.300-2.300M16.200 8.800l2.300-2.300M5.500 19.500l2.300-2.300"/>',
    battle: '<circle cx="12" cy="12" r="7.500"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>',
  };
  document.querySelectorAll('.nav').forEach((n) => {
    for (const [k, t] of Object.entries(PAGES)) {
      const b = el('button', { onclick: () => go(k) });
      b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${PICTO[k]}</svg>`;
      b.append(el('span', { textContent: t }));
      b.dataset.page = k;
      if (k === 'gold') b.id = 'openGx';
      if (k === 'boxes') b.id = 'gBack';
      n.append(b);
    }
  });
  const markPage = () => {
    document.querySelectorAll('.where').forEach((h) => {
      h.textContent = PAGES[page];
    });
    document.querySelectorAll('.nav button').forEach((b) => {
      b.setAttribute('aria-pressed', b.dataset.page === page);
      if (b.dataset.page === page && innerWidth < 900) b.parentElement.scrollLeft = b.offsetLeft - 60;
    });
  };
  function show3(v) {
    gOpen = v;
    E('gx').hidden = !v;
    if (v) {
      E('gSize').value = $('size').value;
      init3();
      gUI();
      pick3();
      if (!g3d) gMsg('This browser cannot show 3D, but the flat view works.', 1);
      paint3();
      needMates();
    }
  }
  function toRoom(id) {
    if (id === room) return;
    const r = ROOMS.get(id);
    if (stroke) penUp();
    live = false;
    hover = null;
    d2 = null;
    ROOMS.set(room, grab());
    enter(r);
    room = id;
    v2.z = 1;
    v2.x = v2.y = 0;
    bar();
  }
  async function openRoom(id, as) {
    const me = ++goNo;
    if (id !== room && !ROOMS.has(id)) {
      if (gOpen) gMsg('Loading…');
      try {
        await needRoom(id);
      } catch (e) {
        console.error(e);
        gMsg('Could not open that item.', 1);
        return;
      }
      if (me !== goNo) return;
    } else if (id !== 'gold' && !TX[garage.paint].pic) await ready([garage.paint]);
    if (me !== goNo) return;
    toRoom(id);
    lastIn[areaOf(id)] = id;
    page = as ?? areaOf(id);
    hover = null;
    E('gx').classList.toggle('wear', page === 'paints');
    E('pn').hidden = page !== 'paints';
    gMsg();
    show3(true);
    markPage();
  }
  function go(p) {
    const was = page;
    if (p !== 'battle' && was === 'battle') studio.battle.close();
    if (p === 'boxes') {
      goNo++;
      page = p;
      show3(false);
      markPage();
      syncAll();
      refresh();
      E('openGx').focus();
      if (was !== 'boxes' && was !== 'battle' && studio.on()) say('Your Gold Box from the editor is on the Gold box.');
      return;
    }
    if (p === 'battle') {
      goNo++;
      page = p;
      show3(false);
      markPage();
      return studio.battle.open();
    }
    if (p === 'paints')
      return openRoom(tankId('t'), p).then(() => {
        if (MKS.open && page === 'paints') {
          wearQuiet(DRAFT);
          drawMaker();
        } else wearNow();
      });
    return openRoom(
      p === 'gold' ? goldRoom() : p === 'items' ? tankId('i') : p === 'turrets' ? tankId('t') : p === 'hulls' ? tankId('h') : lastIn[p],
    );
  }
  const goldRoom = () => {
    const l = lookOf('gold');
    return l && l.h !== GAME.mb ? `b/${l.id}/0` : 'gold';
  }; // a pumpkin or an old crate has other parts than the Gold Box
  async function openBox(id) {
    const l = LOOK[id];
    if (l.h === GAME.mb && l.key === 'gold') {
      if (lookOf('gold')?.id !== id && !(await useLook(id, 'gold'))) return;
      await openRoom('gold');
      gMsg('Your own changes stay on top of this box.');
    } else await openRoom(`b/${id}/0`);
  }
  function boxPick(box) {
    const id = M === GOLD ? lookOf('gold')?.id : M.name,
      l = LOOK[id],
      s = fillLooks(el('select', { ariaLabel: 'Box', onchange: (e) => openBox(e.target.value) }), id);
    if (!l) {
      s.prepend(new Option('My design', ''));
      s.value = '';
    }
    if (M === GOLD) return box.replaceChildren(s);
    box.replaceChildren(
      s,
      ...(lookOf(l.key)?.id === id
        ? []
        : [
            btn(`Use on the ${NAME[l.key]} box`, async () => {
              if (await useLook(id, l.key)) {
                gMsg(`${l.name} is on the ${NAME[l.key]} box.`);
                pick3();
              }
            }),
          ]),
    );
  }
  function pick3() {
    if (page === 'paints') return pickTank();
    const box = E('gxPick'),
      k = M === GOLD || M.whole === 'b' ? 'b' : M.flat ? '' : room[0];
    if (!k) return box.replaceChildren();
    if (k === 'b') return boxPick(box);
    const all = GAME[k],
      sel = (n, l, now, f) =>
        el(
          'select',
          {
            ariaLabel: n,
            onchange: (e) => {
              f(e.target.value);
              studio.keep();
              openRoom(tankId(k));
            },
          },
          l.map(([v, t]) => el('option', { value: v, textContent: t, selected: String(v) === String(now) })),
        );
    const names = sel(
      k === 't' ? 'Turret' : k === 'h' ? 'Hull' : 'Item',
      Object.keys(all).map((n) => [n, n]),
      garage[k],
      (v) => {
        const ver = all[garage[k]][garage[k + 'v']][0],
          i = all[v].findIndex((q) => q[0] === ver);
        garage[k] = v;
        garage[k + 'v'] = i < 0 ? (k === 'i' ? 0 : Math.min(3, all[v].length - 1)) : i;
      },
    );
    if (k === 'i') {
      const now = names.value;
      names.replaceChildren(
        ...GAME.ic.map(([g, l]) =>
          el(
            'optgroup',
            { label: g },
            l.map((n) => new Option(n, n)),
          ),
        ),
      );
      names.value = now;
    }
    box.replaceChildren(
      ...[
        names,
        all[garage[k]].length > 1 &&
          sel(
            'Version',
            all[garage[k]].map((q, i) => [i, q[0]]),
            garage[k + 'v'],
            (v) => {
              garage[k + 'v'] = +v;
            },
          ),
        k !== 'i' &&
          el(
            'label',
            { className: 'check' },
            el('input', {
              type: 'checkbox',
              checked: garage.whole,
              onchange: (e) => {
                garage.whole = e.target.checked;
                studio.keep();
                needMates();
                paint3();
              },
            }),
            'Show the whole tank',
          ),
      ].filter(Boolean),
    );
  }
  /* ---------- the Paints page: every paint of the game, shown on your tank ---------- */
  function pickTank() {
    // turret and hull next to each other
    const one = (k) => {
      const all = GAME[k],
        pick = (n, l, now, f) =>
          el(
            'select',
            {
              ariaLabel: n,
              onchange: (e) => {
                f(e.target.value);
                studio.keep();
                openRoom(tankId('t'), 'paints').then(() => {
                  mateStamp = 0;
                  needMates();
                  wearNow();
                });
              },
            },
            l.map(([v, t]) => el('option', { value: v, textContent: t, selected: String(v) === String(now) })),
          );
      return [
        pick(
          k === 't' ? 'Turret' : 'Hull',
          Object.keys(all).map((n) => [n, n]),
          garage[k],
          (v) => {
            const ver = all[garage[k]][garage[k + 'v']][0],
              i = all[v].findIndex((q) => q[0] === ver);
            garage[k] = v;
            garage[k + 'v'] = i < 0 ? Math.min(3, all[v].length - 1) : i;
          },
        ),
        all[garage[k]].length > 1 &&
          pick(
            'Version',
            all[garage[k]].map((q, i) => [i, q[0]]),
            garage[k + 'v'],
            (v) => {
              garage[k + 'v'] = +v;
            },
          ),
      ];
    };
    E('gxPick').replaceChildren(...one('t').concat(one('h')).filter(Boolean));
  }
  const wearPaint = async (t) => {
    await ready([t]);
    if (M.tank)
      doIt(() => {
        B0.paint = t;
      });
    else {
      garage.paint = t;
      studio.keep();
    }
  }; // your tank wears it everywhere, also in the battle
  const covered = () => ['t', 'h'].map(tankId).filter((id) => roomBox(id)?.s.some((q) => q.p.t !== 'keep')),
    noPaint = (l) => l.replaceChildren(note('No paint with that name.'));
  const allPaints = () => PAINTS.map((g) => [g, TEX2.filter((t) => t.img != null && t.group === g)]).filter((q) => q[1].length);
  function paintList() {
    const q = E('pnFind').value.trim().toLowerCase(),
      kind = E('pnKind').value,
      l = allPaints()
        .map(([g, t]) => [
          g,
          t.filter((p) => (!kind || g === kind) && (!q || p.name.toLowerCase().includes(q) || tr(p.name).toLowerCase().includes(q))),
        ])
        .filter((p) => p[1].length);
    E('pnList').replaceChildren(
      ...l.map(([g, t]) =>
        el(
          'section',
          {},
          el('h3', {}, el('span', { textContent: g }), ' ', el('small', { textContent: t.length })),
          el(
            'div',
            { className: 'swatches' },
            t.map((p) => {
              const b = btn('', async () => {
                  try {
                    await wearPaint(p.id);
                  } catch (e) {
                    console.error(e);
                    E('pnMsg').textContent = 'Could not open that paint.';
                  }
                }),
                i = el('img', { alt: '', loading: 'lazy', decoding: 'async' });
              i.src = assetUrl(GF[p.img]);
              b.value = p.id;
              b.setAttribute('aria-pressed', p.id === garage.paint);
              b.append(i, el('span', { textContent: p.name }));
              return b;
            }),
          ),
        ),
      ),
    );
    if (!l.length) noPaint(E('pnList'));
  }
  function wearNow() {
    const t = TX[garage.paint];
    if (page !== 'paints' || !t) return;
    if (!E('pnList').childElementCount) {
      E('pnKind').append(...allPaints().map(([g]) => new Option(g, g)));
      paintList();
      E('pnList').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'center' });
    }
    const [b, s] = E('pnNow').children;
    b.textContent = t.name;
    s.textContent = t.group;
    E('pnClear').hidden = !covered().length;
    E('pnList')
      .querySelectorAll('button')
      .forEach((q) => {
        const on = q.value === t.id;
        if (on !== (q.getAttribute('aria-pressed') === 'true')) q.setAttribute('aria-pressed', on);
      });
    b.translate = !isMine(t.id) || t.name === 'My new paint';
    mineBar();
  }
  E('pnFind').oninput = paintList;
  E('pnKind').onchange = () => {
    paintList();
    E('pn').scrollTop = 0;
  };
  E('pnGo').onclick = () => go('battle');
  E('pnClear').onclick = () => {
    for (const id of covered())
      within(id, () => {
        B0.s.forEach((q) => {
          q.p = surf();
        });
        step2();
      });
    gUI();
    mateStamp = 0;
    paint3();
  };
  const paintFile = async (p) => {
    const b = p.my ? await blobOf(p.pic, 'image/png') : await rawFile(GF[p.img]);
    return [
      tr(p.name)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^\w ().,'&-]+/g, ' ')
        .trim() + ({ 'image/png': '.png', 'image/webp': '.webp' }[b.type] ?? '.jpg'),
      b,
    ];
  };
  E('pnSave').onclick = async () => {
    try {
      if (mineOf(garage.paint)) {
        if (MKS.open) mSnap();
        live = false;
        await zipMine(garage.paint);
        (MKS.open
          ? mkSay
          : (t) => {
              E('pnMsg').textContent = t;
            })('Saved a zip with the final picture, the garage card and the game files.');
        return;
      }
      const [n, b] = await paintFile(TX[garage.paint]);
      save(b, n);
      E('pnMsg').textContent = 'Saved the original picture of this paint.';
    } catch (e) {
      console.error(e);
      E('pnMsg').textContent = 'The download did not work. Try again.';
    }
  };
  E('pnAll').onclick = async () => {
    const b = E('pnAll');
    b.disabled = true;
    try {
      E('pnMsg').textContent = 'Making the files…';
      const out = [],
        had = new Set();
      for (const [g, l] of allPaints())
        for (const p of l) {
          const [n, f] = await paintFile(p);
          let k = `${tr(g)}/${n}`,
            i = 2;
          while (had.has(k.toLowerCase())) k = `${tr(g)}/${n.replace(/(\.\w+)$/, ` ${i++}$1`)}`;
          had.add(k.toLowerCase());
          out.push([k, await bytes(f)]);
        }
      save(zip(out), 'game-paints.zip');
      E('pnMsg').textContent = `Saved game-paints.zip with ${out.length} paints.`;
    } catch (e) {
      console.error(e);
      E('pnMsg').textContent = 'The download did not work. Try again.';
    } finally {
      b.disabled = false;
    }
  };
  function strip(nav) {
    if (M.tank || M.whole) return;
    for (const id of room[0] === 'z' ? ZONES : EXTRAS) {
      const c = mk(108),
        b = btn('', () => openRoom(id));
      b.dataset.item = id;
      b.setAttribute('aria-pressed', id === room);
      b.append(c, FLAT[id][0]);
      nav.append(b);
      const x = c.getContext('2d'),
        put = (i) => {
          x.fillStyle = '#8b9584';
          x.fillRect(0, 0, 108, 108);
          const k = 104 / Math.max(i.width, i.height);
          x.drawImage(i, 54 - (i.width * k) / 2, 54 - (i.height * k) / 2, i.width * k, i.height * k);
        };
      if (ROOMS.has(id) || id === room) put(within(id, buildAtlas));
      else gameImg(GAME.mine[FLAT[id][1]]).then(put);
    }
    if (PARTS.length > 1) nav.append(el('hr'));
  }
  /* ---------- 3D objects on the tank: shapes made here, the game's own things, and models from Blender ---------- */
  const MESH = {},
    D2 = Math.PI / 180,
    tri = (a, b, c, A = [0, 0], B = [256, 0], C = [256, 256]) => ({ v: [a, b, c], uv: [A, B, C] }),
    flip = (t) => ({ v: [t.v[0], t.v[2], t.v[1]], uv: [t.uv[0], t.uv[2], t.uv[1]] });
  const mesh2 = (nu, nv, f) => {
    const o = [],
      real = (t) => Math.hypot(...V3.cross(V3.sub(t.v[1], t.v[0]), V3.sub(t.v[2], t.v[0]))) > 1e-5;
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) {
        const P = (a, b) => f(a / nu, b / nv),
          Q = (a, b) => [(a / nu) * 256, 256 - (b / nv) * 256],
          a = tri(P(i, j), P(i + 1, j), P(i + 1, j + 1), Q(i, j), Q(i + 1, j), Q(i + 1, j + 1)),
          b = tri(P(i, j), P(i + 1, j + 1), P(i, j + 1), Q(i, j), Q(i + 1, j + 1), Q(i, j + 1));
        if (real(a)) o.push(a);
        if (real(b)) o.push(b);
      }
    return o;
  };
  const rotM = (rx = 0, ry = 0, rz = 0) => {
      const [a, b, c] = [ry * D2, rx * D2, rz * D2],
        [sa, ca, sb, cb, sc, cc] = [Math.sin(a), Math.cos(a), Math.sin(b), Math.cos(b), Math.sin(c), Math.cos(c)];
      return [
        ca * cc + sa * sb * sc,
        -ca * sc + sa * sb * cc,
        sa * cb,
        cb * sc,
        cb * cc,
        -sb,
        -sa * cc + ca * sb * sc,
        sa * sc + ca * sb * cc,
        ca * cb,
      ];
    },
    by3 = (m, v) => [
      m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
      m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
      m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
    ];
  const put3 = (T, [x, y, z] = [0, 0, 0], r = [0, 0, 0], s = 1) => {
    const S = Array.isArray(s) ? s : [s, s, s],
      R = rotM(...r),
      neg = S[0] * S[1] * S[2] < 0;
    return T.map((t) => {
      const n = {
        v: t.v.map((p) =>
          by3(
            R,
            p.map((q, i) => q * S[i]),
          ).map((q, i) => q + [x, y, z][i]),
        ),
        uv: t.uv,
      };
      return neg ? flip(n) : n;
    });
  };
  const lathe = (P, seg = 24, wave) =>
      mesh2(seg, P.length - 1, (u, v) => {
        const [r, y] = P[Math.round(v * (P.length - 1))],
          a = u * 2 * Math.PI,
          k = r * (wave ? wave(a) : 1);
        return [Math.sin(a) * k, y, Math.cos(a) * k];
      }),
    ball = (r, seg = 20, n = 12, wave) =>
      lathe(
        Array.from({ length: n + 1 }, (_, i) => {
          const a = (i / n) * Math.PI;
          return [Math.sin(a) * r, -Math.cos(a) * r];
        }),
        seg,
        wave,
      );
  const cyl = (r, R2, h, seg = 22) =>
      lathe(
        [
          [0, 0],
          [r, 0],
          [R2, h],
          [0, h],
        ],
        seg,
      ),
    cone = (r, h, seg = 22) =>
      lathe(
        [
          [0, 0],
          [r, 0],
          [0, h],
        ],
        seg,
      ),
    slab = (w, h, d) =>
      [
        [0, 0],
        [0, 90],
        [0, 180],
        [0, 270],
        [90, 0],
        [-90, 0],
      ].flatMap(([rx, ry], i) => {
        const a = i < 4 ? (i % 2 ? d : w) : w,
          b = i < 4 ? h : d,
          c = i < 4 ? (i % 2 ? w : d) : h;
        return put3(
          mesh2(1, 1, (u, v) => [(u - 0.5) * a, (v - 0.5) * b, c / 2]),
          [0, h / 2, 0],
          [rx, ry, 0],
        );
      });
  const hoop = (R, r, arc = 1, seg = 36) =>
    mesh2(seg, 12, (u, v) => {
      const a = u * arc * 2 * Math.PI,
        b = v * 2 * Math.PI,
        k = R + r * Math.cos(b);
      return [Math.cos(a) * k, Math.sin(a) * k, r * Math.sin(b)];
    });
  const tube = (P, r, n = 10, ends = 3) => {
    const L = P.length - 1,
      at = (i) => P[clamp(i, 0, L)],
      R = [],
      rad = (i) => (typeof r === 'function' ? r(i / L) : r);
    for (let i = 0, a = null; i <= L; i++) {
      const t = V3.unit(V3.sub(at(i + 1), at(i - 1)));
      a ??= Math.abs(t[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0];
      const k = a[0] * t[0] + a[1] * t[1] + a[2] * t[2];
      a = V3.unit(a.map((q, j) => q - t[j] * k));
      R.push([t, a, V3.cross(t, a)]);
    }
    const T = mesh2(n, L, (u, v) => {
      const i = Math.round(v * L),
        a = u * 2 * Math.PI,
        [, A, B] = R[i],
        k = rad(i);
      return P[i].map((q, j) => q + (A[j] * Math.cos(a) + B[j] * Math.sin(a)) * k);
    });
    const c = P[0],
      q = T[0],
      m = V3.cross(V3.sub(q.v[1], q.v[0]), V3.sub(q.v[2], q.v[0])),
      d = V3.sub(q.v[0], c),
      ok = m[0] * d[0] + m[1] * d[1] + m[2] * d[2] > 0;
    return [
      ...(ok ? T : T.map(flip)),
      ...(ends & 1 ? put3(ball(rad(0), n, 6), P[0]) : []),
      ...(ends & 2 ? put3(ball(rad(L), n, 6), P[L]) : []),
    ];
  };
  const arcOf = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)),
    spread3 = (n, f) => Array.from({ length: n }, (_, i) => f(i, (i / n) * 360)).flat();
  /* any flat picture becomes a solid thing: its outline is followed and gets real sides */
  function thick(c, w, h, d, N = 90) {
    const k = N / Math.max(c.width, c.height),
      n = Math.max(4, Math.round(c.width * k)),
      m = Math.max(4, Math.round(c.height * k)),
      o = mk(n, m),
      x = o.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high';
    x.drawImage(c, 0, 0, n, m);
    const a = x.getImageData(0, 0, n, m).data,
      A = (i, j) => (i < 0 || j < 0 || i >= n || j >= m ? 0 : a[(j * n + i) * 4 + 3] / 255),
      T = [],
      P = (i, j, z) => [((i + 0.5) / n - 0.5) * w, (0.5 - (j + 0.5) / m) * h + h / 2, z],
      U = (i, j) => [clamp((i + 0.5) / n, 0, 1) * 256, clamp((j + 0.5) / m, 0, 1) * 256];
    const face = (q) => {
      for (let i = 1; i < q.length - 1; i++) {
        const t = [q[0], q[i], q[i + 1]];
        T.push(
          { v: t.map((p) => P(...p, -d / 2)), uv: t.map((p) => U(...p)) },
          { v: [t[0], t[2], t[1]].map((p) => P(...p, d / 2)), uv: [t[0], t[2], t[1]].map((p) => U(...p)) },
        );
      }
    };
    for (let j = -1; j < m; j++) {
      let run = null;
      const end = (i) => {
        if (run !== null) {
          face([
            [run, j],
            [i, j],
            [i, j + 1],
            [run, j + 1],
          ]);
          run = null;
        }
      };
      for (let i = -1; i < n; i++) {
        const q = [
            [i, j],
            [i + 1, j],
            [i + 1, j + 1],
            [i, j + 1],
          ],
          v = q.map((p) => A(...p)),
          on = v.map((z) => z >= 0.5),
          s = on.filter(Boolean).length;
        if (s === 4) {
          run ??= i;
          continue;
        }
        end(i);
        if (!s) continue;
        const poly2 = [],
          cut = [];
        for (let e = 0; e < 4; e++) {
          const f = (e + 1) % 4;
          if (on[e]) poly2.push(q[e]);
          if (on[e] !== on[f]) {
            const t = (v[e] - 0.5) / (v[e] - v[f]),
              p = q[e].map((z, r) => z + (q[f][r] - z) * t);
            poly2.push(p);
            cut.push([p, on[e]]);
          }
        }
        if (poly2.length > 2) face(poly2);
        for (let e = 0; e < cut.length; e += 2) {
          let [p, out] = cut[e],
            [r] = cut[(e + 1) % cut.length];
          if (!out) [p, r] = [r, p];
          const mid = q.reduce((z, y, g) => (on[g] ? [z[0] + y[0] / s, z[1] + y[1] / s] : z), [0, 0]),
            up = U(...p.map((z, g) => z + clamp(mid[g] - z, -1, 1))),
            ur = U(...r.map((z, g) => z + clamp(mid[g] - z, -1, 1))),
            z0 = -d / 2,
            z1 = d / 2;
          T.push(
            { v: [P(...p, z0), P(...p, z1), P(...r, z1)], uv: [up, up, ur] },
            { v: [P(...p, z0), P(...r, z1), P(...r, z0)], uv: [up, ur, ur] },
          );
        }
      }
      end(n);
    }
    return T;
  }
  const solidPic = (c) => {
    const o = mk(c.width, c.height),
      x = o.getContext('2d');
    for (const r of [5, 3, 1.5]) for (let i = 0; i < 8; i++) x.drawImage(c, Math.cos(i * 0.785) * r, Math.sin(i * 0.785) * r);
    for (let i = 0; i < 3; i++) x.drawImage(c, 0, 0);
    return o;
  };
  const inkPic = (f, S = 200) => {
      const c = mk(S),
        x = c.getContext('2d');
      x.translate(S / 2, S / 2);
      x.scale(S * 0.47, S * 0.47);
      f(x);
      return c;
    },
    cutOut = (path, w, h, d, N) =>
      thick(
        inkPic((x) => x.fill(typeof path === 'string' ? sq(path) : path, 'evenodd')),
        w / 0.94,
        h / 0.94,
        d,
        N,
      ).map((t) => ({ ...t, v: t.v.map((p) => [p[0], p[1] - h * 0.032, p[2]]) }));
  const BAT =
      'M0 -.1C.08 -.3 .1 -.42 .16 -.42L.2 -.25H.24L.3 -.42C.38 -.2 .5 -.3 .62 -.45C.8 -.4 .95 -.15 1 .2C.85 .08 .7 .1 .62 .3C.5 .12 .36 .14 .28 .36C.2 .3 .1 .36 0 .55C-.1 .36 -.2 .3 -.28 .36C-.36 .14 -.5 .12 -.62 .3C-.7 .1 -.85 .08 -1 .2C-.95 -.15 -.8 -.4 -.62 -.45C-.5 -.3 -.38 -.2 -.3 -.42L-.24 -.25H-.2L-.16 -.42C-.1 -.42 -.08 -.3 0 -.1Z',
    MASK =
      'M-1 -.45C-.8 -.62 -.35 -.5 0 -.3C.35 -.5 .8 -.62 1 -.45C1.02 .1 .8 .52 .45 .5C.22 .48 .12 .2 0 .2C-.12 .2 -.22 .48 -.45 .5C-.8 .52 -1.02 .1 -1 -.45ZM-.72 -.12C-.6 -.3 -.36 -.26 -.22 -.02C-.36 .16 -.62 .14 -.72 -.12ZM.72 -.12C.6 -.3 .36 -.26 .22 -.02C.36 .16 .62 .14 .72 -.12Z',
    FEATHER = 'M0 1C-.12 .7 -.3 .4 -.32 -.1C-.34 -.6 -.15 -.95 0 -1C.15 -.95 .34 -.6 .32 -.1C.3 .4 .12 .7 0 1Z',
    LEAF = 'M0 1C-.5 .6 -.62 .1 -.4 -.3C-.25 -.6 -.1 -.8 0 -1C.1 -.8 .25 -.6 .4 -.3C.62 .1 .5 .6 0 1Z';
  const gr = (n, c, T, more) => ({ n, c, T, ...more }),
    bulbs = ['#ff3b30', '#ffd60a', '#34c759', '#2f8cff', '#ff5fd2'],
    bow = (y, k = 1) => [
      ...put3(hoop(6 * k, 2 * k), [-7 * k, y + 3 * k, 0], [0, 0, 20], [1.2, 0.8, 1]),
      ...put3(hoop(6 * k, 2 * k), [7 * k, y + 3 * k, 0], [0, 0, -20], [1.2, 0.8, 1]),
      ...put3(ball(3 * k), [0, y + 2 * k, 0]),
    ],
    balloon = (x, y, z, r) => [
      ...put3(
        lathe([
          [0, -r * 1.25],
          [r * 0.16, -r * 1.2],
          [r * 0.1, -r * 1.08],
          [r * 0.5, -r * 0.8],
          [r * 0.86, -r * 0.35],
          [r, 0.1 * r],
          [r * 0.9, r * 0.55],
          [r * 0.55, r * 0.9],
          [0, r * 1.03],
        ]),
        [x, y, z],
      ),
    ];
  const five = (R, r, d) => cutOut(ngon(10, 0, r), R * 2, R * 2, d, 60);
  const PROPS = {
    // every group has its own colour that can be changed
    'santa-hat': [
      'Santa hat',
      'Christmas',
      () => [
        gr('Hat', '#d0121f', [
          ...tube(
            arcOf(18, (t) => [36 * t ** 2.3, 5 + 62 * t - 30 * t ** 3, 0]),
            (t) => 24.5 * (1 - t) ** 0.8 + 3,
            20,
            2,
          ),
        ]),
        gr('Fur', '#f7f7f4', [...put3(hoop(25, 7), [0, 7, 0], [90, 0, 0]), ...put3(ball(7.5, 14, 9), [38, 35, 0])]),
      ],
    ],
    'xmas-tree': [
      'Christmas tree',
      'Christmas',
      () => [
        gr(
          'Tree',
          '#1f7a3a',
          [0, 1, 2, 3].flatMap((i) =>
            put3(
              lathe(
                [
                  [0, 2],
                  [34 - i * 7, 0],
                  [30 - i * 7, 5],
                  [7 - i, 27],
                  [0, 28],
                ],
                22,
                (a) => 1 + 0.08 * Math.sin(a * 9),
              ),
              [0, 14 + i * 18, 0],
            ),
          ),
        ),
        gr('Trunk', '#6b4423', cyl(6, 6, 16)),
        gr('Star', '#ffd23c', put3(five(10, 0.45, 4), [0, 88, 0]), { e: 1 }),
        ...bulbs.slice(0, 4).map((c, q) =>
          gr(
            'Balls ' + (q + 1),
            c,
            [0, 1, 2, 3].flatMap((i) =>
              [0, 1].flatMap((j) => {
                const a = (j * 180 + q * 45 + i * 33) * D2,
                  r = 31 - i * 7;
                return put3(ball(3.4, 10, 7), [Math.sin(a) * r, 15 + i * 18, Math.cos(a) * r]);
              }),
            ),
          ),
        ),
      ],
    ],
    present: [
      'Present',
      'Christmas',
      () => [
        gr('Paper', '#c8102e', slab(40, 32, 40)),
        gr('Ribbon', '#ffd23c', [...put3(slab(41.2, 32.8, 7), [0, -0.2, 0]), ...put3(slab(7, 32.8, 41.2), [0, -0.2, 0]), ...bow(33, 1.15)]),
      ],
    ],
    'candy-cane': [
      'Candy cane',
      'Christmas',
      () => {
        const P = arcOf(48, (t) =>
            t < 0.62 ? [0, 4 + (t / 0.62) * 52, 0] : ((a) => [12 - Math.cos(a) * 12, 56 + Math.sin(a) * 12, 0])(((t - 0.62) / 0.38) * 3.1),
          ),
          G = [[], []];
        for (let i = 0; i < 16; i++) G[i % 2].push(...tube(P.slice(i * 3, i * 3 + 4), 5));
        return [gr('Stripes', '#d8121f', G[0]), gr('Candy', '#fbfbf8', G[1])];
      },
    ],
    snowman: [
      'Snowman',
      'Christmas',
      () => [
        gr('Snow', '#f4f8fb', [...put3(ball(22), [0, 19, 0]), ...put3(ball(15.5), [0, 47, 0]), ...put3(ball(11), [0, 68, 0])]),
        gr('Hat and buttons', '#1b1d22', [
          ...put3(cyl(13, 13, 2), [0, 76, 0]),
          ...put3(cyl(8.5, 9, 14), [0, 77, 0]),
          ...[42, 50].flatMap((y) => put3(ball(1.9, 8, 6), [0, y, 15])),
          ...[-4, 4].flatMap((x) => put3(ball(1.7, 8, 6), [x, 71, 9.8])),
        ]),
        gr('Nose', '#ff7a1a', put3(cone(2.4, 13, 10), [0, 67, 10], [90, 0, 0])),
        gr('Scarf', '#c8102e', [...put3(hoop(10, 3), [0, 59, 0], [90, 0, 0]), ...put3(slab(6, 18, 3), [6, 42, 14], [-8, 0, 8])]),
      ],
    ],
    wreath: [
      'Wreath',
      'Christmas',
      () => [
        gr(
          'Leaves',
          '#1f7a3a',
          put3(
            spread3(30, (i, a) => put3(ball(7.2, 9, 6), [Math.cos(a * D2) * 24, Math.sin(a * D2) * 24, (i % 3) * 2 - 2])),
            [0, 31, 0],
          ),
        ),
        gr(
          'Berries',
          '#e01b24',
          put3(
            spread3(10, (i, a) => put3(ball(2.7, 9, 6), [Math.cos((a + 12) * D2) * 24, Math.sin((a + 12) * D2) * 24, 7.5])),
            [0, 31, 0],
          ),
        ),
        gr('Bow', '#ffd23c', put3(bow(0, 1.1), [0, 5, 8])),
      ],
    ],
    bell: [
      'Bell',
      'Christmas',
      () => [
        gr('Bell', '#f0b323', [
          ...lathe([
            [0, 6],
            [20, 5],
            [23, 4],
            [21, 9],
            [16, 16],
            [13, 30],
            [9, 38],
            [0, 40],
          ]),
          ...put3(hoop(4, 1.6), [0, 43, 0]),
        ]),
        gr('Clapper', '#8a5a12', put3(ball(5), [0, 4, 0])),
        gr('Bow', '#c8102e', put3(bow(0, 1), [0, 36, 9])),
      ],
    ],
    lights: [
      'String of lights',
      'Christmas',
      () => {
        const P = arcOf(40, (t) => [(t - 0.5) * 150, 22 - Math.sin(t * Math.PI * 3) ** 2 * 12, 0]);
        return [
          gr('Cable', '#1d3b2a', tube(P, 1.1, 6)),
          ...bulbs.map((c, q) =>
            gr(
              'Light ' + (q + 1),
              c,
              P.filter((_, i) => i % 3 === 0 && (i / 3) % 5 === q).flatMap((p) =>
                put3(ball(3.4, 10, 7), [p[0], p[1] - 4, 0], [0, 0, 0], [1, 1.4, 1]),
              ),
              { e: 1 },
            ),
          ),
        ];
      },
    ],
    snow: [
      'Pile of snow',
      'Christmas',
      () => [
        gr(
          'Snow',
          '#f6fafd',
          [
            [0, 0, 26],
            [22, 4, 17],
            [-21, -5, 19],
            [6, 13, 16],
            [-8, -14, 15],
          ].flatMap(([x, z, r]) => put3(ball(r, 16, 9), [x, 0, z], [0, 0, 0], [1.1, 0.48, 1])),
        ),
      ],
    ],
    pumpkin: [
      'Pumpkin',
      'Halloween',
      () => {
        const w = (a) => 1 - 0.09 * Math.abs(Math.sin(a * 5)),
          eye = (x, y) => put3(cutOut(ngon(3 * 2, 0, 0.5), 13, 12, 3, 30), [x, y, 25.5], [-6, x * 1.7, 0]);
        return [
          gr('Pumpkin', '#f07a13', put3(ball(28, 50, 14, w), [0, 24, 0], [0, 0, 0], [1.1, 0.86, 1.1])),
          gr(
            'Stem',
            '#4d6b2a',
            tube(
              arcOf(6, (t) => [t * t * 7, 45 + t * 14, 0]),
              (t) => 4.5 - t * 1.5,
              8,
            ),
          ),
          gr(
            'Face',
            '#ffe14a',
            [
              ...eye(-10, 25),
              ...eye(10, 25),
              ...[-2, -1, 0, 1, 2].flatMap((i) =>
                put3(slab(6.2, i % 2 ? 3 : 7, 3), [i * 6, i % 2 ? 16 : 12 + Math.abs(i), 28.5 - Math.abs(i) * 1.7], [0, i * 13, 0]),
              ),
            ],
            { e: 1 },
          ),
        ];
      },
    ],
    'witch-hat': [
      'Witch hat',
      'Halloween',
      () => [
        gr('Hat', '#2a1a3d', [
          ...lathe(
            [
              [0, 0],
              [38, 0],
              [39, 1.5],
              [36, 3],
              [20, 4],
              [0, 5],
            ],
            30,
          ),
          ...tube(
            arcOf(12, (t) => [t * t * 14, 3 + t * 58 - t * t * 6, -t * t * 5]),
            (t) => 20 * (1 - t) ** 0.9 + 1,
            20,
            2,
          ),
        ]),
        gr('Band', '#8f35d6', put3(hoop(18.5, 3.2), [0, 9, 0], [90, 0, 0], [1, 1, 1.3])),
        gr('Buckle', '#ffd23c', put3(hoop(5, 1.5, 1, 4), [0, 9, 21.5], [0, 0, 45])),
      ],
    ],
    ghost: [
      'Ghost',
      'Halloween',
      () => [
        gr(
          'Ghost',
          '#f2f4fa',
          lathe(
            [
              [0, 6],
              [18, 4],
              [23, 0],
              [20, 14],
              [18, 34],
              [16, 48],
              [11, 58],
              [5, 62.5],
              [0, 64],
            ],
            36,
            (a) => 1 + 0.07 * Math.sin(a * 6),
          ),
        ),
        gr('Face', '#15131c', [
          ...[-6, 6].flatMap((x) => put3(ball(3.4, 10, 8), [x, 46, 14.5], [0, 0, 0], [1, 1.5, 0.5])),
          ...put3(ball(3.6, 10, 8), [0, 35, 17], [0, 0, 0], [1, 1.5, 0.5]),
        ]),
      ],
    ],
    bat: [
      'Bat',
      'Halloween',
      () => [
        gr('Bat', '#241a33', put3(cutOut(BAT, 74, 74, 4), [0, -16, 0])),
        gr(
          'Eyes',
          '#ff3b30',
          [-3, 3].flatMap((x) => put3(ball(1.5, 8, 6), [x, 25, 2.4])),
          { e: 1 },
        ),
      ],
    ],
    grave: [
      'Gravestone',
      'Halloween',
      () => [
        gr('Stone', '#8b9096', [...cutOut('M-.62 1V-.3C-.62 -1.2 .62 -1.2 .62 -.3V1Z', 60, 60, 10), ...slab(48, 5, 18)]),
        gr('Letters', '#3a3e44', put3(textMesh('RIP', 1, 13, 3), [0, 27, 5])),
      ],
    ],
    skull: [
      'Skull',
      'Halloween',
      () => [
        gr('Bone', '#e9e3d0', [...put3(ball(19), [0, 28, 0], [0, 0, 0], [1, 0.95, 1.08]), ...put3(slab(19, 13, 15), [0, 5, 8])]),
        gr('Holes', '#17140f', [
          ...[-7, 7].flatMap((x) => put3(ball(5.2, 12, 8), [x, 27, 17], [0, 0, 0], [1, 1.05, 0.6])),
          ...put3(cone(2.6, 6, 4), [0, 17, 19.5]),
          ...[-6, -2, 2, 6].flatMap((x) => put3(slab(0.9, 7, 1), [x, 5, 15.5])),
        ]),
      ],
    ],
    candle: [
      'Candle',
      'Halloween',
      () => [
        gr(
          'Wax',
          '#efe6cd',
          lathe(
            [
              [0, 0],
              [9, 0],
              [8, 3],
              [6.5, 5],
              [6.5, 34],
              [5, 36],
              [0, 34],
            ],
            18,
            (a) => 1 + 0.05 * Math.sin(a * 5),
          ),
        ),
        gr(
          'Flame',
          '#ffb01f',
          put3(
            lathe(
              [
                [0, 0],
                [3.4, 4],
                [2.4, 9],
                [0, 16],
              ],
              12,
            ),
            [0, 37, 0],
          ),
          { e: 1 },
        ),
      ],
    ],
    mask: [
      'Carnival mask',
      'Carnival',
      () => {
        const bend = (T) => T.map((t) => ({ ...t, v: t.v.map((p) => [p[0], p[1], p[2] - (p[0] * p[0]) / 75]) }));
        return [
          gr('Mask', '#7a1fa8', bend(put3(cutOut(MASK, 70, 70, 4), [0, -14, 0]))),
          gr('Gold edge', '#ffc726', bend(put3(cutOut(MASK, 76, 76, 2.5), [0, -17.5, -1.5]))),
          ...['#ff2f7e', '#19c37d', '#ffb400'].map((c, q) =>
            gr(
              'Feathers ' + (q + 1),
              c,
              [-4, -3, -2, -1, 0, 1, 2, 3, 4]
                .filter((i) => (i + 6) % 3 === q)
                .flatMap((i) => put3(put3(cutOut(FEATHER, 42, 42, 1.5, 46), [0, 0, 0]), [i * 4, 24, -4], [-10, 0, -i * 13])),
            ),
          ),
          gr('Stones', '#2fe0ff', [...put3(ball(4), [0, 24, 3]), ...[-26, 26].flatMap((x) => put3(ball(2.6), [x, 27, -6]))], { e: 1 }),
        ];
      },
    ],
    feathers: [
      'Feather fan',
      'Carnival',
      () => [
        ...['#ff2f7e', '#ffb400', '#12b886', '#2f7bff'].map((c, q) =>
          gr(
            'Feathers ' + (q + 1),
            c,
            Array.from({ length: 11 }, (_, i) => i - 5)
              .filter((i) => (i + 8) % 4 === q)
              .flatMap((i) => put3(cutOut(FEATHER, 78, 78, 2, 50), [0, 4, (i % 2) * 1.5], [-6, 0, -i * 15])),
          ),
        ),
        gr('Holder', '#ffc726', [...put3(ball(9), [0, 8, 1]), ...put3(ball(3.5), [0, 9, 9])]),
      ],
    ],
    maraca: [
      'Maraca',
      'Carnival',
      () => [
        gr('Shaker', '#ff8a1a', put3(ball(14, 22, 14), [0, 50, 0], [0, 0, 0], [1, 1.25, 1])),
        gr(
          'Stripes',
          '#12a150',
          [44, 56].flatMap((y) => put3(hoop(13, 1.9), [0, y, 0], [90, 0, 0])),
        ),
        gr(
          'Handle',
          '#7a4520',
          tube(
            [
              [0, 3, 0],
              [0, 20, 0],
              [0, 36, 0],
            ],
            3.3,
          ),
        ),
      ],
    ],
    drum: [
      'Drum',
      'Carnival',
      () => [
        gr('Drum', '#1466d8', cyl(25, 25, 34, 30)),
        gr('Skin', '#f7f2e2', [...put3(cyl(23.5, 23.5, 1.5, 30), [0, 33.5, 0])]),
        gr('Rings', '#ffc726', [
          ...[2, 33].flatMap((y) => put3(hoop(25, 2), [0, y, 0], [90, 0, 0])),
          ...spread3(12, (i, a) =>
            tube(
              [
                [Math.sin(a * D2) * 26, 3, Math.cos(a * D2) * 26],
                [Math.sin((a + 15) * D2) * 26, 32, Math.cos((a + 15) * D2) * 26],
              ],
              0.8,
              6,
            ),
          ),
        ]),
      ],
    ],
    crown: [
      'Crown',
      'Carnival',
      () => [
        gr('Crown', '#f5b921', [
          ...mesh2(40, 1, (u, v) => {
            const a = u * 2 * Math.PI,
              y = v ? 24 + 12 * Math.abs(((u * 8) % 1) * 2 - 1) : 0,
              r = 22 + v * 4;
            return [Math.sin(a) * r, y, Math.cos(a) * r];
          }),
          ...mesh2(40, 1, (u, v) => {
            const a = -u * 2 * Math.PI,
              y = v ? 24 + 12 * Math.abs(((u * 8) % 1) * 2 - 1) : 0,
              r = 20.5 + v * 4;
            return [Math.sin(a) * r, y, Math.cos(a) * r];
          }),
          ...put3(hoop(22, 2.5), [0, 3, 0], [90, 0, 0]),
        ]),
        gr('Velvet', '#a5122c', put3(ball(20, 20, 10), [0, 15, 0], [0, 0, 0], [1, 0.7, 1])),
        gr(
          'Stones',
          '#e8143c',
          spread3(8, (i, a) => put3(ball(2.7, 9, 6), [Math.sin(a * D2) * 26.5, 37, Math.cos(a * D2) * 26.5])),
          { e: 1 },
        ),
      ],
    ],
    confetti: [
      'Confetti',
      'Carnival',
      () => {
        const R = rngOf('confetti');
        return bulbs.map((c, q) =>
          gr(
            'Colour ' + (q + 1),
            c,
            Array.from({ length: 13 }, () => {
              const r = Math.sqrt(R()) * 55,
                a = R() * 6.3;
              return put3(slab(5, 0.8, 3), [Math.cos(a) * r, 1 + R() * 5, Math.sin(a) * r], [R() * 60 - 30, R() * 360, R() * 60 - 30]);
            }).flat(),
          ),
        );
      },
    ],
    'disco-ball': [
      'Disco ball',
      'New Year',
      () => {
        const A = [],
          B = [],
          C = [];
        for (let j = 1; j < 12; j++) {
          const t = (j / 12) * Math.PI,
            n = Math.max(6, Math.round(Math.sin(t) * 26));
          for (let i = 0; i < n; i++) {
            const a = (i / n) * 360,
              q = put3(put3(slab(5, 5, 1.5), [0, -2.5, 23]), [0, 0, 0], [t / D2 - 90, a, 0]);
            [A, B, C][(i * 7 + j * 5) % 3].push(...q);
          }
        }
        const up = (T) => put3(T, [0, 25, 0]);
        return [
          gr('Mirrors 1', '#dfe8f2', up(A)),
          gr('Mirrors 2', '#9fb4c8', up(B)),
          gr('Mirrors 3', '#ffffff', up(C), { e: 1 }),
          gr('Core', '#3b4652', up(ball(22.5))),
        ];
      },
    ],
    champagne: [
      'Champagne',
      'New Year',
      () => [
        gr(
          'Bottle',
          '#12442a',
          lathe(
            [
              [0, 0],
              [13, 0],
              [14, 2],
              [14, 34],
              [12, 42],
              [6, 50],
              [5.5, 52],
            ],
            24,
          ),
        ),
        gr(
          'Foil',
          '#f0b323',
          lathe(
            [
              [6.2, 48],
              [6.2, 64],
              [7, 66],
              [6, 70],
              [0, 71],
            ],
            20,
          ),
        ),
        gr(
          'Label',
          '#f7efd8',
          put3(
            lathe(
              [
                [14.3, 0],
                [14.3, 17],
              ],
              24,
            ),
            [0, 10, 0],
          ),
        ),
      ],
    ],
    rocket: [
      'Firework rocket',
      'New Year',
      () => [
        gr('Rocket', '#1f49d8', put3(cyl(8, 8, 34), [0, 24, 0])),
        gr('Tip', '#e8143c', put3(cone(10.5, 18), [0, 58, 0])),
        gr(
          'Bands',
          '#ffd23c',
          [30, 41, 52].flatMap((y) => put3(hoop(8, 1.5), [0, y, 0], [90, 0, 0])),
        ),
        gr('Stick', '#9c6b3b', put3(slab(2.6, 58, 2.6), [6, 0, -8])),
      ],
    ],
    burst: [
      'Fireworks',
      'New Year',
      () =>
        ['#ffd23c', '#ff4f8b', '#4fd2ff'].map((c, q) =>
          gr(
            'Sparks ' + (q + 1),
            c,
            Array.from({ length: 14 }, (_, i) => {
              const k = i * 3 + q,
                y = 1 - (2 * (k + 0.5)) / 42,
                r = Math.sqrt(1 - y * y),
                a = k * 2.4,
                d = [Math.cos(a) * r, y, Math.sin(a) * r],
                L = 27 + (k % 3) * 6;
              return [
                ...tube(
                  [d.map((v) => v * 10), d.map((v) => v * L)].map((p) => [p[0], p[1] + 42, p[2]]),
                  0.9,
                  6,
                ),
                ...put3(ball(2.3, 8, 6), [d[0] * L, d[1] * L + 42, d[2] * L]),
              ];
            }).flat(),
            { e: 1 },
          ),
        ),
    ],
    clock: [
      'Clock',
      'New Year',
      () => [
        gr('Frame', '#f0b323', [...put3(put3(cyl(27, 27, 6, 36), [0, 0, 0], [90, 0, 0]), [0, 28, -3])]),
        gr('Face', '#fbf8ee', put3(put3(cyl(23.5, 23.5, 1, 36), [0, 0, 0], [90, 0, 0]), [0, 28, 3])),
        gr('Hands', '#1b1d22', [
          ...put3(slab(2, 19, 1.5), [0, 28, 4.8]),
          ...put3(slab(2.4, 13, 1.5), [0, 28, 4.8], [0, 0, 8]),
          ...spread3(12, (i, a) => put3(slab(1.5, 4, 1), [Math.sin(a * D2) * 18, 28 + Math.cos(a * D2) * 18, 4.3], [0, 0, -a])),
        ]),
      ],
    ],
    heart: ['Heart', 'Love and Easter', () => [gr('Heart', '#e8143c', puffy(SHAPES.heart[1](), 46, 14))]],
    rose: [
      'Rose',
      'Love and Easter',
      () => [
        gr('Flower', '#d81836', [
          ...put3(ball(5, 10, 8), [0, 54, 0]),
          ...[0, 1, 2].flatMap((j) =>
            spread3(3 + j, (i, a) =>
              put3(
                put3(ball(7 + j * 1.5, 10, 8), [0, 0, 0], [0, 0, 0], [1, 1.1, 0.28]),
                [Math.sin((a + j * 40) * D2) * (4 + j * 3.5), 53 - j * 1.8, Math.cos((a + j * 40) * D2) * (4 + j * 3.5)],
                [14 + j * 10, a + j * 40, 0],
              ),
            ),
          ),
        ]),
        gr('Stem', '#2c7a35', [
          ...tube(
            [
              [0, 0, 0],
              [1, 22, 0],
              [0, 47, 0],
            ],
            1.7,
            8,
          ),
          ...put3(cutOut(LEAF, 18, 18, 1.2, 40), [0, 14, 0], [0, 20, -55]),
          ...put3(cutOut(LEAF, 18, 18, 1.2, 40), [0, 22, 0], [0, -20, 55]),
        ]),
      ],
    ],
    egg: [
      'Easter egg',
      'Love and Easter',
      () => {
        const P = Array.from({ length: 15 }, (_, i) => {
          const a = (i / 14) * Math.PI;
          return [Math.sin(a) * 17 * (1 - 0.13 * -Math.cos(a)), 24 - Math.cos(a) * 24];
        });
        return [
          gr('Egg', '#ff8fc3', lathe(P, 26)),
          ...[
            ['#fff07a', 14],
            ['#7ad7ff', 24],
            ['#a8f08a', 34],
          ].map(([c, y], q) => gr('Stripe ' + (q + 1), c, put3(hoop([15.7, 16.9, 14.2][q], 1.7, 1, 30), [0, y, 0], [90, 0, 0]))),
        ];
      },
    ],
    'bunny-ears': [
      'Bunny ears',
      'Love and Easter',
      () => [
        gr(
          'Ears',
          '#f4f0ee',
          [-1, 1].flatMap((s) => put3(ball(13, 16, 12), [s * 13, 34, 0], [0, 0, -s * 11], [0.72, 2.5, 0.35])),
        ),
        gr(
          'Inside',
          '#ff9fb8',
          [-1, 1].flatMap((s) => put3(ball(9, 14, 10), [s * 13, 33, 2.7], [0, 0, -s * 11], [0.62, 2.7, 0.26])),
        ),
        gr('Band', '#f4f0ee', put3(hoop(20, 2.5, 0.5), [0, 0, 0], [0, 0, 0], [1, 0.5, 1])),
      ],
    ],
    balloons: [
      'Balloons',
      'Party',
      () => {
        const L = [
          ['#e8143c', -17, 62, 0],
          ['#ffd23c', 15, 68, 4],
          ['#2f7bff', 0, 86, -7],
          ['#19b56b', 3, 56, 14],
        ];
        return [
          ...L.map(([c, x, y, z], i) => gr('Balloon ' + (i + 1), c, balloon(x, y, z, 14))),
          gr(
            'Strings',
            '#e9ecea',
            L.flatMap(([, x, y, z]) =>
              tube(
                [
                  [0, 0, 0],
                  [x * 0.6, y * 0.5, z * 0.6],
                  [x, y - 17, z],
                ],
                0.6,
                5,
              ),
            ),
          ),
        ];
      },
    ],
    cake: [
      'Birthday cake',
      'Party',
      () => [
        gr('Cake', '#8a4b26', [...cyl(30, 30, 18, 30), ...put3(cyl(20, 20, 15, 30), [0, 19, 0])]),
        gr('Icing', '#ffd9e8', [
          ...put3(
            lathe(
              [
                [0, 0],
                [31, 0],
                [32, 3],
                [30, 6],
                [0, 6],
              ],
              36,
              (a) => 1 + 0.03 * Math.sin(a * 12),
            ),
            [0, 14, 0],
          ),
          ...put3(
            lathe(
              [
                [0, 0],
                [21, 0],
                [22, 3],
                [20, 6],
                [0, 6],
              ],
              36,
              (a) => 1 + 0.04 * Math.sin(a * 9),
            ),
            [0, 30, 0],
          ),
        ]),
        gr(
          'Candles',
          '#2f9bff',
          spread3(5, (i, a) => put3(cyl(1.6, 1.6, 12, 8), [Math.sin(a * D2) * 12, 35, Math.cos(a * D2) * 12])),
        ),
        gr(
          'Flames',
          '#ffb01f',
          spread3(5, (i, a) => put3(ball(2.1, 8, 6), [Math.sin(a * D2) * 12, 50, Math.cos(a * D2) * 12], [0, 0, 0], [1, 1.7, 1])),
          { e: 1 },
        ),
      ],
    ],
    'party-hat': [
      'Party hat',
      'Party',
      () => [
        gr('Hat', '#2f7bff', cone(19, 50, 26)),
        gr(
          'Stripes',
          '#ffd23c',
          [
            [4, 17.8],
            [17, 12.7],
            [30, 7.7],
          ].flatMap(([y, r]) => put3(hoop(r, 1.5), [0, y, 0], [90, 0, 0])),
        ),
        gr('Pompom', '#ff4f8b', put3(ball(6), [0, 51, 0])),
      ],
    ],
    bunting: [
      'Little flags',
      'Party',
      () => {
        const P = arcOf(30, (t) => [(t - 0.5) * 160, 32 - Math.sin(t * Math.PI) * 13, 0]);
        return [
          gr('Rope', '#f0ead8', tube(P, 0.9, 6)),
          ...['#e8143c', '#ffd23c', '#2f7bff', '#19b56b'].map((c, q) =>
            gr(
              'Flags ' + (q + 1),
              c,
              P.filter((_, i) => i % 3 === 1).flatMap((p, i) =>
                i % 4 === q ? put3(cutOut('M-1 -1H1V1L0 .4L-1 1Z', 13, 17, 1, 30), [p[0], p[1] - 17.5, 0]) : [],
              ),
            ),
          ),
        ];
      },
    ],
    campfire: [
      'Campfire',
      'Party',
      () => [
        gr(
          'Wood',
          '#6b4423',
          spread3(6, (i, a) =>
            put3(
              tube(
                [
                  [0, 4, 20],
                  [0, 17, 2],
                ],
                4,
                8,
              ),
              [0, 0, 0],
              [0, a, 0],
            ),
          ),
        ),
        gr(
          'Fire',
          '#ff7a1a',
          [
            ...lathe(
              [
                [0, 6],
                [13, 8],
                [15, 18],
                [8, 32],
                [0, 52],
              ],
              14,
              (a) => 1 + 0.16 * Math.sin(a * 5),
            ),
            ...[-9, 9].flatMap((x) =>
              put3(
                lathe(
                  [
                    [0, 0],
                    [6, 6],
                    [0, 26],
                  ],
                  10,
                ),
                [x, 10, 3],
              ),
            ),
          ],
          { e: 1 },
        ),
        gr(
          'Bright fire',
          '#ffd84a',
          put3(
            lathe(
              [
                [0, 0],
                [8, 7],
                [0, 27],
              ],
              12,
            ),
            [0, 9, 9],
          ),
          { e: 1 },
        ),
      ],
    ],
    'straw-hat': [
      'Straw hat',
      'Party',
      () => [
        gr(
          'Straw',
          '#e3bd62',
          lathe(
            [
              [0, 1],
              [40, 4],
              [41, 6],
              [21, 4],
              [20, 20],
              [15, 26],
              [0, 28],
            ],
            32,
          ),
        ),
        gr(
          'Band',
          '#c8102e',
          put3(
            lathe(
              [
                [21.4, 0],
                [21, 7],
              ],
              32,
            ),
            [0, 5, 0],
          ),
        ),
      ],
    ],
    football: [
      'Football',
      'Party',
      () => {
        const g = (1 + 5 ** 0.5) / 2,
          V = [0, 1, 2].flatMap((k) =>
            [
              [1, 1],
              [1, -1],
              [-1, 1],
              [-1, -1],
            ].map(([a, b]) => {
              const v = [0, 0, 0];
              v[(k + 1) % 3] = a;
              v[(k + 2) % 3] = b * g;
              return V3.unit(v);
            }),
          );
        return [
          gr('Ball', '#f7f7f4', put3(ball(22, 26, 16), [0, 22, 0])),
          gr(
            'Patches',
            '#1b1d22',
            V.flatMap((v) => {
              const a = Math.atan2(v[0], v[2]) / D2,
                b = -Math.asin(v[1]) / D2;
              return put3(put3(cutOut(ngon(5), 15, 15, 1.2, 30), [0, -7.5, 21]), [0, 22, 0], [b, a, 0]);
            }),
          ),
        ];
      },
    ],
    trophy: [
      'Trophy',
      'Party',
      () => [
        gr('Cup', '#f5b921', [
          ...lathe(
            [
              [0, 14],
              [5, 14],
              [4, 24],
              [12, 30],
              [18, 42],
              [20, 60],
              [18, 60],
              [15, 44],
              [0, 36],
            ],
            28,
          ),
          ...[-1, 1].flatMap((s) => put3(hoop(9, 2, 0.6), [s * 19, 47, 0], [0, 0, s > 0 ? -108 : 72])),
        ]),
        gr('Foot', '#2b2320', slab(24, 14, 24)),
      ],
    ],
    palm: [
      'Palm tree',
      'Nature',
      () => [
        gr(
          'Trunk',
          '#8a6236',
          tube(
            arcOf(9, (t) => [t * t * 14, t * 74, 0]),
            (t) => 6 - t * 2.5,
            10,
          ),
        ),
        gr(
          'Leaves',
          '#2c9a45',
          spread3(8, (i, a) =>
            put3(put3(cutOut(LEAF, 46, 46, 1.5, 40), [0, 0, 0], [0, 0, 0], [0.6, 1, 1]), [14, 73, 0], [62 + (i % 2) * 26, a, 0]),
          ),
        ),
        gr(
          'Coconuts',
          '#5a3a1e',
          [
            [10, 70, 6],
            [18, 70, 4],
            [13, 69, -6],
          ].flatMap((p) => put3(ball(4.5, 10, 7), p)),
        ),
      ],
    ],
    cactus: [
      'Cactus',
      'Nature',
      () => [
        gr('Cactus', '#3f8f45', [
          ...tube(
            [
              [0, 2, 0],
              [0, 30, 0],
              [0, 60, 0],
            ],
            9,
            14,
          ),
          ...tube(
            [
              [0, 24, 0],
              [17, 25, 0],
              [20, 30, 0],
              [20, 44, 0],
            ],
            5.5,
            10,
          ),
          ...tube(
            [
              [0, 32, 0],
              [-15, 33, 0],
              [-18, 38, 0],
              [-18, 50, 0],
            ],
            5,
            10,
          ),
        ]),
        gr('Flower', '#ff5fa2', put3(five(8, 0.5, 5), [0, 62, 0])),
      ],
    ],
    flower: [
      'Flower',
      'Nature',
      () => [
        gr(
          'Petals',
          '#ff6fb0',
          put3(
            spread3(8, (i, a) => put3(ball(8, 12, 8), [Math.cos(a * D2) * 13, Math.sin(a * D2) * 13, 0], [0, 0, a], [1.15, 0.62, 0.35])),
            [0, 44, 0],
          ),
        ),
        gr('Middle', '#ffd23c', put3(ball(7), [0, 44, 1.5], [0, 0, 0], [1, 1, 0.6])),
        gr('Stem', '#2c8a3a', [
          ...tube(
            [
              [0, 0, 0],
              [0, 40, -1],
            ],
            1.9,
            8,
          ),
          ...put3(cutOut(LEAF, 20, 20, 1.5, 40), [0, 10, 0], [0, 0, -50]),
        ]),
      ],
    ],
    sunglasses: [
      'Sunglasses',
      'Nature',
      () => [
        gr(
          'Glass',
          '#14181f',
          [-1, 1].flatMap((s) => put3(put3(cyl(14, 14, 3, 26), [0, 0, 0], [90, 0, 0]), [s * 17, 15, 0])),
        ),
        gr('Frame', '#ff4f1a', [
          ...[-1, 1].flatMap((s) => [
            ...put3(hoop(14, 2.3), [s * 17, 15, 1.5]),
            ...tube(
              [
                [s * 31, 18, 1],
                [s * 32, 18, -26],
                [s * 32, 13, -34],
              ],
              1.8,
              8,
            ),
          ]),
          ...tube(
            [
              [-5, 18, 1.5],
              [0, 20, 2],
              [5, 18, 1.5],
            ],
            2,
            8,
          ),
        ]),
      ],
    ],
    spikes: [
      'Spikes',
      'Army',
      () => [
        gr(
          'Spikes',
          '#c4ccd2',
          [-2, -1, 0, 1, 2].flatMap((i) => put3(cone(6, 26, 10), [i * 16, 3, 0])),
        ),
        gr('Base', '#4a5258', slab(82, 5, 14)),
      ],
    ],
    sandbags: [
      'Sandbags',
      'Army',
      () => [
        gr(
          'Bags',
          '#b39a68',
          [
            [-26, 0, 0],
            [0, 0, 0],
            [26, 0, 0],
            [-13, 10, 0],
            [13, 10, 0],
            [0, 20, 0],
          ].flatMap(([x, y]) => put3(ball(13, 14, 9), [x, y + 6, 0], [0, 0, 0], [1.08, 0.5, 0.76])),
        ),
      ],
    ],
    'ammo-box': [
      'Ammo box',
      'Army',
      () => [
        gr('Box', '#55613a', [...slab(48, 24, 26), ...put3(slab(50, 5, 28), [0, 22, 0])]),
        gr('Metal', '#8f9698', [...[-14, 14].flatMap((x) => put3(slab(4, 8, 2), [x, 17, 14])), ...put3(hoop(7, 1.3, 0.5), [0, 27, 0])]),
        gr('Letters', '#f2d64a', put3(textMesh('AMMO', 1, 11, 1), [0, 5, 13.2])),
      ],
    ],
    antenna: [
      'Antenna',
      'Army',
      () => [
        gr('Antenna', '#2b3034', [
          ...cyl(5, 4, 8),
          ...tube(
            [
              [0, 6, 0],
              [0, 50, 0],
              [2, 100, -3],
            ],
            (t) => 1.4 - t * 0.7,
            6,
          ),
        ]),
        gr('Tip', '#ff3b30', put3(ball(3), [2, 101, -3]), { e: 1 }),
      ],
    ],
    siren: [
      'Siren',
      'Army',
      () => [
        gr(
          'Light',
          '#ff8a00',
          lathe([
            [0, 5],
            [12, 5],
            [12, 20],
            [9, 26],
            [0, 28],
          ]),
          { e: 1 },
        ),
        gr('Base', '#2b3034', cyl(15, 13, 6)),
      ],
    ],
    horns: [
      'Horns',
      'Army',
      () => [
        gr(
          'Horns',
          '#e8dfc8',
          [-1, 1].flatMap((s) =>
            tube(
              arcOf(10, (t) => [s * (6 + Math.sin(t * 1.9) * 30), 6 + t * t * 36, t * 10]),
              (t) => 8 * (1 - t) + 0.8,
              12,
            ),
          ),
        ),
        gr('Base', '#3b2a1c', put3(ball(11), [0, 5, 0], [0, 0, 0], [1.3, 0.7, 1])),
      ],
    ],
    wing: [
      'Wing',
      'Army',
      () => [
        gr('Wing', '#c8102e', [...put3(slab(110, 3.5, 24), [0, 26, 0], [-8, 0, 0])]),
        gr(
          'Holders',
          '#2b3034',
          [-38, 38].flatMap((x) => put3(slab(4, 28, 14), [x, 0, 0])),
        ),
      ],
    ],
    exhaust: [
      'Exhaust pipes',
      'Army',
      () => [
        gr(
          'Pipes',
          '#b7bfc5',
          [-9, 9].flatMap((x) =>
            put3(
              lathe(
                [
                  [0, 0],
                  [6, 0],
                  [6, 34],
                  [7.5, 36],
                  [7.5, 42],
                  [5.5, 42],
                  [5.5, 20],
                  [0, 20],
                ],
                18,
              ),
              [x, 0, 0],
              [-14, 0, 0],
            ),
          ),
        ),
        gr('Base', '#3a4146', slab(36, 6, 16)),
      ],
    ],
    sword: [
      'Sword',
      'Army',
      () => [
        gr('Blade', '#d5dde3', cutOut('M-.09 .52V-.82L0 -1L.09 -.82V.52Z', 96, 96, 3)),
        gr('Handle', '#f0b323', [...put3(slab(26, 4.5, 6), [0, 20, 0]), ...put3(ball(4), [0, 2, 0])]),
        gr('Grip', '#3b2a1c', put3(cyl(2.6, 2.6, 17), [0, 3.5, 0])),
      ],
    ],
    cube: ['Cube', 'Basic shapes', () => [gr('Cube', '#2f7bff', slab(40, 40, 40))]],
    sphere: ['Sphere', 'Basic shapes', () => [gr('Sphere', '#2f7bff', put3(ball(22, 32, 20), [0, 22, 0]))]],
    cylinder: ['Cylinder', 'Basic shapes', () => [gr('Cylinder', '#2f7bff', cyl(20, 20, 40, 32))]],
    cone: ['Cone', 'Basic shapes', () => [gr('Cone', '#2f7bff', cone(22, 44, 32))]],
    ring: ['Ring', 'Basic shapes', () => [gr('Ring', '#2f7bff', put3(hoop(18, 5), [0, 23, 0]))]],
    pyramid: ['Pyramid', 'Basic shapes', () => [gr('Pyramid', '#2f7bff', put3(cone(28, 38, 4), [0, 0, 0], [0, 45, 0]))]],
    plate: ['Plate', 'Basic shapes', () => [gr('Plate', '#2f7bff', slab(60, 4, 40))]],
    pipe: [
      'Pipe',
      'Basic shapes',
      () => [
        gr(
          'Pipe',
          '#2f7bff',
          lathe(
            [
              [14, 0],
              [18, 0],
              [18, 44],
              [14, 44],
              [14, 0],
            ],
            28,
          ),
        ),
      ],
    ],
  };
  const SHELF3 = [
      'Christmas',
      'Halloween',
      'Carnival',
      'New Year',
      'Love and Easter',
      'Party',
      'Nature',
      'Army',
      'Basic shapes',
      'Shapes and icons',
      'Trees of the map',
      'Boxes and game items',
    ],
    TREES = { 4: 'Bush', 11: 'Big tree', 17: 'Small bush' };
  function puffy(path, w, d) {
    return cutOut(path, w, w, d, 70).map((t) => ({
      ...t,
      v: t.v.map((p) => {
        const r = Math.min(1, Math.hypot(p[0], p[1] - w / 2) / (w / 2));
        return [p[0], p[1], p[2] * (1.15 - 0.6 * r * r)];
      }),
    }));
  }
  function textPic(t, font) {
    const f = FNT[font]?.[1] ?? FNT[0][1];
    meter.font = f;
    const m = meter.measureText(t),
      w = Math.max(20, Math.ceil(m.width) + 24),
      c = mk(w, 130),
      x = c.getContext('2d');
    x.font = f;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(t, w / 2, 69);
    const d = x.getImageData(0, 0, w, 130).data;
    let a = 130,
      b = 0;
    for (let i = 3; i < d.length; i += 4)
      if (d[i] > 90) {
        const y = ((i >> 2) / w) | 0;
        a = Math.min(a, y);
        b = Math.max(b, y);
      }
    if (b <= a) return c;
    const o = mk(w, b - a + 7);
    o.getContext('2d').drawImage(c, 0, 3 - a);
    return o;
  }
  function textMesh(t, font, h, d) {
    const c = textPic(t, font);
    return thick(c, (c.width * h) / c.height, h, d, clamp(t.length * 34, 70, 200));
  }
  /* what an object is made of: groups with a colour or a picture. null while a game picture is still loading */
  const made = new Map(),
    waiting = new Map(),
    treeBase = {};
  const later = (key, f) => {
      if (!waiting.has(key))
        waiting.set(
          key,
          f().then(
            () => {
              paint3();
              cardSoon();
            },
            (e) => console.warn(e),
          ),
        );
      return null;
    },
    treesReady = () =>
      Promise.all(
        Object.keys(TREES).map(async (i) => {
          treeBase[i] ??= canvasOf(await gameImg(GAME.map.x[i][0]));
        }),
      );
  const data3 = (T) => softData(T.map((t) => triOf(t.v, t.uv)));
  function modelOf(s, d = 8, p = null) {
    if (s.k === 'tree') {
      if (!treeBase[s.i]) return later('trees', treesReady);
      const c = treePic(s.i, p?.TR?.[s.i]),
        h = 74,
        w = (h * c.width) / c.height,
        key = 'tree' + w;
      if (!made.has(key))
        made.set(
          key,
          [0, 90].flatMap((a) => {
            const f = put3(
              [
                tri([-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, h, 0], [0, 256], [256, 256], [256, 0]),
                tri([-w / 2, 0, 0], [w / 2, h, 0], [-w / 2, h, 0], [0, 256], [256, 0], [0, 0]),
              ],
              [0, 0, 0],
              [0, a, 0],
            );
            return [...f, ...f.map(flip)];
          }),
        );
      const T = made.get(key);
      return [{ n: 'Tree', c: '#ffffff', v: (T.data ??= data3(T)), img: c, own: 1, cut: 1, e: 1, key: 'tree' + s.i + c.no }];
    }
    if (s.k === 'box') {
      const v = shapeOf(hashOf(s.b));
      const o = new Float32Array(v);
      for (let i = 0; i < o.length; i += 8) {
        o[i] *= 24;
        o[i + 1] = o[i + 1] * 24 + 24;
        o[i + 2] *= 24;
      }
      const c = compose(s.b, 512);
      return [{ n: 'Box', c: '#ffffff', v: o, img: c, own: 1, key: 'box' + s.b }];
    }
    const key = JSON.stringify(s) + (['text', 'shape', 'icon', 'pic'].includes(s.k) ? d : '');
    if (made.has(key)) return made.get(key);
    let g = null;
    if (s.k === 'set') g = PROPS[s.m][2]();
    if (s.k === 'text') g = [gr('Letters', '#ffd23c', textMesh(s.t || ' ', s.f, 30, d))];
    if (s.k === 'shape') g = [gr('Shape', '#ffd23c', cutOut(SHAPES[s.s][1](), 44, 44, d))];
    if (s.k === 'icon' || s.k === 'pic') {
      const c = s.k === 'icon' ? inkPic((x) => ICON[s.s](x, '#ffb400'), 256) : PIX[s.i];
      if (!c) return null;
      const q = 48 / Math.max(c.width, c.height);
      g = [{ n: 'Picture', c: '#ffffff', T: thick(c, c.width * q, c.height * q, d), img: solidPic(c), own: 1, key: 'pic' + key }];
    }
    if (s.k === 'item') {
      const v = GAME.i[s.n]?.[s.v];
      if (!v) return null;
      const im = `item${v[2]}`;
      if (!later[im])
        return later(im, async () => {
          later[im] = canvasOf(await gameImg(v[2]));
        });
      const G = geoOf(v[1]),
        k = 60 / Math.max(...G.high.map((q, i) => q - G.low[i])),
        m = [(G.low[0] + G.high[0]) / 2, G.low[1], (G.low[2] + G.high[2]) / 2];
      g = [
        {
          n: 'Item',
          c: '#ffffff',
          T: G.parts.flatMap((p) => p.tri.map((t) => ({ v: t.v.map((q) => q.map((z, i) => (z - m[i]) * k)), uv: t.uv }))),
          img: later[im],
          own: 1,
          key: im,
        },
      ];
    }
    if (s.k === 'glb')
      g = s.p.map((q, i) => ({
        n: q.n || 'Part ' + (i + 1),
        c: q.c,
        v: MESH[q.m],
        img: q.i ? PIX[q.i] : null,
        own: q.i ? 1 : 0,
        key: 'glb' + q.i,
        e: q.e,
        cut: q.a,
      }));
    for (const q of g) q.v ??= data3(q.T);
    if (made.size > 140) made.delete(made.keys().next().value);
    made.set(key, g);
    return g;
  }
  /* the tank under the objects: where is its surface */
  const geoFor = (on) => (on === 't' ? GAME.t[garage.t][garage.tv][1] : GAME.h[garage.h][garage.hv][1]);
  function sizeOfGeo(h) {
    const g = geoOf(h);
    return (g.span ??= (() => {
      const V = g.parts.flatMap((p) => p.tri.flatMap((t) => t.v)),
        w = Math.max(-g.low[0], g.high[0]),
        W = V.filter((v) => Math.abs(v[0]) > w * 0.4);
      return { x: w, z0: Math.min(...W.map((v) => v[2])), z1: Math.max(...W.map((v) => v[2])), top: g.high[1] };
    })());
  }
  function topAt(h, x, z) {
    let best = null;
    for (const p of geoOf(h).parts)
      for (const t of p.tri) {
        const [a, b, c] = t.v,
          d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]);
        if (Math.abs(d) < 1e-6) continue;
        const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d,
          v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d;
        if (u < -0.001 || v < -0.001 || u + v > 1.001) continue;
        const y = u * a[1] + v * b[1] + (1 - u - v) * c[1];
        if (best === null || y > best) best = y;
      }
    return best;
  }
  function seatOf(o) {
    // another turret or hull has another shape: the object keeps its place on it
    const now = geoFor(o.on);
    if (o.at === now || !GAME.mod[o.at]) return [o.x, o.y, o.z];
    const a = sizeOfGeo(o.at),
      b = sizeOfGeo(now),
      z = (o.z / (o.z > 0 ? a.z1 || 1 : -a.z0 || 1)) * (o.z > 0 ? b.z1 : -b.z0),
      x = (o.x / a.x) * b.x,
      t = topAt(o.at, o.x, o.z),
      u = topAt(now, x, z);
    return [x, t !== null && u !== null ? o.y - t + u : (o.y * b.top) / a.top, z];
  }
  const settle = (o) => {
    [o.x, o.y, o.z] = seatOf(o).map((v) => r1(v, 10));
    o.at = geoFor(o.on);
    return o;
  };
  const spotAt = (on, fx, fz) => {
    const h = geoFor(on),
      s = sizeOfGeo(h),
      x = fx * s.x,
      z = fz * (fz > 0 ? s.z1 : -s.z0);
    return { on, at: h, x, y: topAt(h, x, z) ?? s.top * 0.6, z };
  };
  const OBJ0 = () => ({
      id: '',
      name: '',
      s: { k: 'set', m: 'cube' },
      on: 'h',
      at: '',
      x: 0,
      y: 0,
      z: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      sc: 100,
      sx: 100,
      sy: 100,
      sz: 100,
      d: 8,
      c: {},
      m: { ...mat0(), t: 'own' },
      hide: false,
      lock: false,
    }),
    nid = () => 'o' + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 6);
  const thing = (s, on, fx, fz, o = {}) => settle({ ...OBJ0(), id: nid(), name: nameOf3(s), s, ...spotAt(on, fx, fz), ...o }),
    nameOf3 = (s) =>
      s.k === 'set'
        ? PROPS[s.m][0]
        : s.k === 'text'
          ? s.t
          : s.k === 'shape'
            ? SHAPES[s.s][0]
            : s.k === 'icon'
              ? iconName(s.s)
              : s.k === 'tree'
                ? TREES[s.i]
                : s.k === 'box'
                  ? NAME[s.b] + ' box'
                  : s.k === 'item'
                    ? s.n
                    : s.k === 'pic'
                      ? '3D picture'
                      : '3D model';
  /* ready triangles of all objects, with their picture */
  const flatCol = new Map(),
    colPic = (c) => {
      if (!flatCol.has(c)) {
        const o = mk(4),
          x = o.getContext('2d');
        x.fillStyle = c;
        x.fillRect(0, 0, 4, 4);
        flatCol.set(c, o);
      }
      return flatCol.get(c);
    },
    tintPic = new Map(),
    wallPic = new Map();
  function skinOf(q, i, o) {
    const col = o.c[i] ?? q.c;
    if (o.m.t !== 'own') {
      const key = 'w' + JSON.stringify(o.m);
      if (!wallPic.has(key)) {
        if (wallPic.size > 20) wallPic.clear();
        const s = matOf(o.m),
          c = mk(256);
        c.getContext('2d').drawImage(s, 0, 0, 256, 256);
        wallPic.set(key, c);
      }
      return { c: wallPic.get(key), key, wall: 1 };
    }
    if (!q.img) return { c: colPic(col), key: col };
    if (!o.c[i]) return { c: q.img, key: q.key };
    const key = q.key + col;
    if (!tintPic.has(key)) {
      if (tintPic.size > 20) tintPic.clear();
      const c = mk(q.img.width, q.img.height),
        x = c.getContext('2d');
      x.drawImage(q.img, 0, 0);
      x.globalCompositeOperation = 'color';
      x.fillStyle = col;
      x.fillRect(0, 0, c.width, c.height);
      x.globalCompositeOperation = 'destination-in';
      x.drawImage(q.img, 0, 0);
      tintPic.set(key, c);
    }
    return { c: tintPic.get(key), key };
  }
  const baked = new Map();
  function bakeObj(o, p) {
    const G = modelOf(o.s, o.d, p);
    if (!G) return null;
    const at = seatOf(o),
      key = JSON.stringify([o.id, at, o.rx, o.ry, o.rz, o.sc, o.sx, o.sy, o.sz, o.c, o.m, o.s, o.d]) + G.map((q) => q.key ?? '').join(),
      h = baked.get(o.id);
    if (h?.key === key) return h.v;
    const R = rotM(o.rx, o.ry, o.rz),
      S = [o.sx, o.sy, o.sz].map((v) => (v * o.sc) / 1e4),
      neg = S[0] * S[1] * S[2] < 0;
    const v = G.map((q, i) => {
      const k = skinOf(q, i, o),
        a = q.v,
        n = new Float32Array(a.length),
        u = (110 * o.m.sc) / 100;
      for (let f = 0; f < a.length; f += 24)
        for (let j = 0; j < 3; j++) {
          const e = f + j * 8,
            w = f + (neg && j ? 3 - j : j) * 8,
            x = a[e] * S[0],
            y = a[e + 1] * S[1],
            z = a[e + 2] * S[2],
            P = by3(R, [x, y, z]),
            N = V3.unit(by3(R, [a[e + 3] / S[0], a[e + 4] / S[1], a[e + 5] / S[2]]));
          n[w] = P[0] + at[0];
          n[w + 1] = P[1] + at[1];
          n[w + 2] = P[2] + at[2];
          n[w + 3] = N[0];
          n[w + 4] = N[1];
          n[w + 5] = N[2];
          if (k.wall) {
            const b = f + 3,
              ax = Math.abs(a[b]),
              ay = Math.abs(a[b + 1]),
              az = Math.abs(a[b + 2]);
            n[w + 6] = (ax > ay && ax > az ? z : x) / u;
            n[w + 7] = -(ay >= ax && ay >= az ? -z : y) / u;
          } else {
            n[w + 6] = a[e + 6];
            n[w + 7] = a[e + 7];
          }
        }
      return { v: n, pic: k.c, key: k.key, wall: !!k.wall, e: o.m.t === 'own' && !!q.e, cut: !!q.cut, no: ++bakeNo };
    });
    baked.set(o.id, { key, v });
    return v;
  }
  let bakeNo = 0;
  const objectsOn = (p, on) => (p?.D ?? []).filter((o) => !o.hide && (!on || o.on === on));
  /* in the 3D view of the editor */
  const decoGl = new Map(),
    decoTx = new Map();
  let picNo = 0;
  const picNos = new WeakMap(),
    noPic = (c) => {
      if (!picNos.has(c)) picNos.set(c, ++picNo);
      return picNos.get(c);
    };
  function decoTex(c) {
    const g = g3d,
      id = noPic(c);
    let t = decoTx.get(id);
    if (!t) {
      if (decoTx.size > 90) {
        for (const q of decoTx.values()) g.deleteTexture(q);
        decoTx.clear();
      }
      const pot = (n) => Math.min(1024, 2 ** Math.round(Math.log2(n))),
        s = mk(pot(c.width), pot(c.height));
      s.getContext('2d').drawImage(c, 0, 0, s.width, s.height);
      t = g.createTexture();
      decoTx.set(id, t);
      g.bindTexture(g.TEXTURE_2D, t);
      g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE);
      g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, s);
      g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      g.generateMipmap(g.TEXTURE_2D);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
    }
    g.bindTexture(g.TEXTURE_2D, t);
  }
  const partAt = () => {
    const s = M.scale,
      m = mountOf({ g: geoOf(geoFor('h')) }),
      d = M.shift;
    return { t: M.tank === 't' ? d : d.map((q, i) => q + m[i] * s), h: M.tank === 'h' ? d : d.map((q, i) => q - m[i] * s) };
  };
  const decoBuf = (q) => {
    const g = g3d;
    let h = decoGl.get(q.no);
    if (!h) {
      h = { b: g.createBuffer(), n: q.v.length / 8 };
      g.bindBuffer(g.ARRAY_BUFFER, h.b);
      g.bufferData(g.ARRAY_BUFFER, q.v, g.STATIC_DRAW);
      decoGl.set(q.no, h);
    }
    return h;
  };
  /* real shadows: the tank is drawn once more as the lamp sees it */
  let SH = null;
  const SHN = 2048,
    SHR = 2.6;
  function initShadow() {
    const g = g3d,
      sh = (P, t, s) => {
        const o = g.createShader(t);
        g.shaderSource(o, s);
        g.compileShader(o);
        g.attachShader(P, o);
      },
      P = g.createProgram();
    sh(
      P,
      g.VERTEX_SHADER,
      'attribute vec3 p;attribute vec2 t;uniform mat3 r;uniform vec4 f;varying vec2 v;varying float d;void main(){vec3 q=r*(p*f.w+f.xyz);v=t;d=q.z*.5+.5;gl_Position=vec4(q.xy,-q.z,1.);}',
    );
    sh(
      P,
      g.FRAGMENT_SHADER,
      'precision highp float;uniform sampler2D x;uniform float c;varying vec2 v;varying float d;void main(){if(c>0.&&texture2D(x,v).a<c)discard;vec3 e=fract(d*vec3(1.,255.,65025.));e.xy-=e.yz/255.;gl_FragColor=vec4(e,1.);}',
    );
    ['p', 'n', 't'].forEach((a, i) => g.bindAttribLocation(P, i, a));
    g.linkProgram(P);
    if (!g.getProgramParameter(P, g.LINK_STATUS)) return (SH = { off: 1 });
    const u = {};
    for (const k of ['r', 'f', 'c']) u[k] = g.getUniformLocation(P, k);
    const n = Math.min(SHN, g.getParameter(g.MAX_RENDERBUFFER_SIZE)),
      t = g.createTexture(),
      F = g.createFramebuffer(),
      D = g.createRenderbuffer();
    g.bindTexture(g.TEXTURE_2D, t);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, n, n, 0, g.RGBA, g.UNSIGNED_BYTE, null);
    for (const [k, v] of [
      [g.TEXTURE_MIN_FILTER, g.NEAREST],
      [g.TEXTURE_MAG_FILTER, g.NEAREST],
      [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE],
      [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE],
    ])
      g.texParameteri(g.TEXTURE_2D, k, v);
    g.bindRenderbuffer(g.RENDERBUFFER, D);
    g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT16, n, n);
    g.bindFramebuffer(g.FRAMEBUFFER, F);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0);
    g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, D);
    const ok = g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE;
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    SH = ok ? { P, u, t, F, n } : { off: 1 };
  }
  function shadowPass(at, W, H, own) {
    const g = g3d,
      p = mineOf(garage.paint);
    g.uniform1f(u3.sk, 0);
    if (page !== 'paints' || !p || !onTank(M)) return;
    if (!SH) initShadow();
    if (SH.off) return g.useProgram(P3);
    const R = rot3(),
      l = V3.unit([-0.42, 0.85, 0.5]),
      L = [0, 1, 2].map((i) => R[i * 3] * l[0] + R[i * 3 + 1] * l[1] + R[i * 3 + 2] * l[2]),
      X = V3.unit(V3.cross([0, 1, 0.01], L)),
      Y = V3.cross(L, X),
      m = [];
    for (let i = 0; i < 3; i++) m.push(X[i] / SHR, Y[i] / SHR, L[i] / SHR);
    g.useProgram(SH.P);
    g.bindFramebuffer(g.FRAMEBUFFER, SH.F);
    g.viewport(0, 0, SH.n, SH.n);
    g.disable(g.BLEND);
    g.disable(g.CULL_FACE);
    g.clearColor(0, 0, 0, 1);
    g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    g.uniformMatrix3fv(SH.u.r, false, m);
    g.uniform1f(SH.u.c, 0);
    const run = (b, d, w) => {
      at(b.b);
      g.uniform4f(SH.u.f, ...d, w);
      g.drawArrays(g.TRIANGLES, 0, b.n);
    };
    for (const [b, , d, w] of mates()) run(b, d, w);
    run(own, M.shift, M.scale);
    const off = partAt();
    for (const o of objectsOn(p))
      for (const q of bakeObj(o, p) ?? []) {
        const h = decoBuf(q);
        if (q.cut) decoTex(q.pic);
        g.uniform1f(SH.u.c, q.cut ? 0.4 : 0);
        run(h, off[o.on], M.scale);
      }
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.viewport(0, 0, W, H);
    g.useProgram(P3);
    g.enable(g.CULL_FACE);
    g.uniformMatrix3fv(u3.sr, false, m);
    g.uniform1f(u3.sk, 1);
    g.uniform1i(u3.y, 1);
    g.activeTexture(g.TEXTURE1);
    g.bindTexture(g.TEXTURE_2D, SH.t);
    g.activeTexture(g.TEXTURE0);
  }
  function drawDeco(at, spot) {
    const p = mineOf(garage.paint);
    if (!p?.D.length || !onTank(M)) return;
    const g = g3d,
      on = page === 'paints' || garage.whole ? '' : M.tank,
      off = partAt(),
      use = new Set();
    g.disable(g.CULL_FACE);
    for (const pass of [0, 1])
      for (const o of objectsOn(p, on)) {
        const b = bakeObj(o, p);
        if (!b) continue;
        for (const q of b) {
          if (q.cut !== !!pass) {
            use.add(q.no);
            continue;
          }
          use.add(q.no);
          const h = decoBuf(q);
          decoTex(q.pic);
          at(h.b);
          g.uniform4f(u3.k, 0, 0, 0, q.e ? -2 : 0);
          spot(off[o.on], M.scale);
          g.drawArrays(g.TRIANGLES, 0, h.n);
        }
      }
    for (const [k, h] of decoGl)
      if (!use.has(k)) {
        g.deleteBuffer(h.b);
        decoGl.delete(k);
      }
    const o = marks && !shotR && draftOn() && MKS.tab === 'obj' && p.D.find((q) => q.id === MKS.obj && !q.hide),
      b = o && baked.get(o.id)?.v;
    if (b) {
      const [l, h] = boundsOf(b),
        P = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i & 1 ? h[0] : l[0], i & 2 ? h[1] : l[1], i & 4 ? h[2] : l[2]]),
        L = [];
      for (const [i, j] of [
        [0, 1],
        [2, 3],
        [4, 5],
        [6, 7],
        [0, 2],
        [1, 3],
        [4, 6],
        [5, 7],
        [0, 4],
        [1, 5],
        [2, 6],
        [3, 7],
      ])
        L.push(...P[i], 0, 0, 1, 0, 0, ...P[j], 0, 0, 1, 0, 0);
      g.bindBuffer(g.ARRAY_BUFFER, lineBuf);
      g.bufferData(g.ARRAY_BUFFER, new Float32Array(L), g.DYNAMIC_DRAW);
      at(lineBuf);
      g.uniform4f(u3.k, 0.15, 0.52, 1, 1);
      spot(off[o.on], M.scale);
      g.drawArrays(g.LINES, 0, L.length / 8);
    }
    g.uniform4f(u3.k, 0, 0, 0, 0);
  }
  const boundsOf = (b) => {
    const l = [1e9, 1e9, 1e9],
      h = [-1e9, -1e9, -1e9];
    for (const q of b)
      for (let i = 0; i < q.v.length; i += 8)
        for (let k = 0; k < 3; k++) {
          const v = q.v[i + k];
          if (v < l[k]) l[k] = v;
          if (v > h[k]) h[k] = v;
        }
    return [l, h];
  };
  /* the small picture of an object */
  const thumb3 = new Map();
  function objPic(s) {
    const key = JSON.stringify(s);
    if (thumb3.has(key)) return thumb3.get(key);
    const G = modelOf(s, 8, MKS.draft);
    if (!G || !g3d || !P3) return null;
    const g = g3d,
      S = 144,
      l = boundsOf(G),
      k = 2.05 / Math.hypot(...l[1].map((v, i) => v - l[0][i])),
      mid = l[0].map((v, i) => (v + l[1][i]) / 2),
      o = { ...view3 };
    Object.assign(view3, { yaw: -0.5, pitch: 0.3 });
    c3.width = c3.height = S;
    g.viewport(0, 0, S, S);
    g.clearColor(0, 0, 0, 0);
    g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    g.enable(g.BLEND);
    g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
    g.disable(g.CULL_FACE);
    g.uniformMatrix3fv(u3.r, false, rot3());
    g.uniform2f(u3.s, 5.8, 5.8);
    g.uniform1f(u3.o, 0);
    g.uniform1f(u3.sk, 0);
    g.uniform4f(u3.f, ...mid.map((v) => -v * k), k);
    for (const q of G) {
      const b = g.createBuffer();
      g.bindBuffer(g.ARRAY_BUFFER, b);
      g.bufferData(g.ARRAY_BUFFER, q.v, g.STATIC_DRAW);
      [
        [0, 3, 0],
        [1, 3, 12],
        [2, 2, 24],
      ].forEach(([i, n, f]) => {
        g.enableVertexAttribArray(i);
        g.vertexAttribPointer(i, n, g.FLOAT, false, 32, f);
      });
      decoTex(q.img ?? colPic(q.c));
      g.uniform4f(u3.k, 0, 0, 0, q.e ? -2 : 0);
      g.drawArrays(g.TRIANGLES, 0, q.v.length / 8);
      g.deleteBuffer(b);
    }
    const c = mk(S);
    c.getContext('2d').drawImage(c3, 0, 0);
    Object.assign(view3, o);
    g.disable(g.BLEND);
    g.enable(g.CULL_FACE);
    if (thumb3.size > 200) thumb3.clear();
    thumb3.set(key, c);
    paint3();
    return c;
  }
  /* mouse: what is under it, and moving over the tank */
  function under3(px, py, T) {
    // T: [vertices, stride, offset]; gives the nearest point
    const r = c3.getBoundingClientRect(),
      R = rot3(),
      [sx, sy] = scale3(),
      X = (px / r.width) * 2 - 1,
      Y = 1 - (py / r.height) * 2,
      s = M.scale,
      pr = (a, i, f) => {
        const x = a[i] * s + f[0],
          y = a[i + 1] * s + f[1],
          z = a[i + 2] * s + f[2],
          w = 6 - (R[2] * x + R[5] * y + R[8] * z);
        return [((R[0] * x + R[3] * y + R[6] * z) * sx) / w, ((R[1] * x + R[4] * y + R[7] * z) * sy) / w, w];
      };
    let best = null;
    for (const [a, st, f, tag] of T)
      for (let i = 0; i < a.length; i += st * 3) {
        const A = pr(a, i, f),
          B = pr(a, i + st, f),
          C = pr(a, i + st * 2, f),
          d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]);
        if (Math.abs(d) < 1e-12) continue;
        const u = ((B[1] - C[1]) * (X - C[0]) + (C[0] - B[0]) * (Y - C[1])) / d,
          v = ((C[1] - A[1]) * (X - C[0]) + (A[0] - C[0]) * (Y - C[1])) / d,
          q = 1 - u - v;
        if (u < 0 || v < 0 || q < 0) continue;
        const w = 1 / (u / A[2] + v / B[2] + q / C[2]);
        if (!best || w < best.w)
          best = {
            w,
            tag,
            p: [0, 1, 2].map((k) => ((a[i + k] * u) / A[2] + (a[i + st + k] * v) / B[2] + (a[i + st * 2 + k] * q) / C[2]) * w),
          };
      }
    return best;
  }
  const skinV = (h) => (geoOf(h).flat3 ??= new Float32Array(geoOf(h).parts.flatMap((p) => p.tri.flatMap((t) => t.v.flat())))),
    tankT = () => {
      const f = partAt();
      return ['t', 'h'].map((on) => [skinV(geoFor(on)), 3, f[on], on]);
    };
  const screenOf = (o) => {
    const r = c3.getBoundingClientRect(),
      R = rot3(),
      [sx, sy] = scale3(),
      f = partAt()[o.on],
      [x, y, z] = [o.x, o.y, o.z].map((v, i) => v * M.scale + f[i]),
      w = 6 - (R[2] * x + R[5] * y + R[8] * z);
    return [
      ((((R[0] * x + R[3] * y + R[6] * z) * sx) / w + 1) / 2) * r.width,
      ((1 - ((R[1] * x + R[4] * y + R[7] * z) * sy) / w) / 2) * r.height,
      w,
      sx,
      sy,
      R,
      r,
    ];
  };
  let carry = null;
  const objTab = () => draftOn() && MKS.tab === 'obj';
  c3.addEventListener(
    'pointerdown',
    (e) => {
      if (!objTab()) return;
      const f = partAt(),
        p = MKS.draft,
        T = tankT();
      for (const o of objectsOn(p)) for (const q of baked.get(o.id)?.v ?? []) T.push([q.v, 8, f[o.on], o]);
      const h = under3(e.offsetX, e.offsetY, T);
      if (!h || typeof h.tag === 'string') return;
      e.stopImmediatePropagation();
      c3.setPointerCapture(e.pointerId);
      const o = h.tag;
      if (MKS.obj !== o.id) {
        MKS.obj = o.id;
        drawMaker();
        draw3();
      }
      if (o.lock) return;
      settle(o);
      const s = screenOf(o);
      carry = { o, dx: s[0] - e.offsetX, dy: s[1] - e.offsetY, x: e.offsetX, y: e.offsetY, m: 0 };
      c3.style.cursor = 'grabbing';
    },
    true,
  );
  c3.addEventListener(
    'pointermove',
    (e) => {
      if (!carry) return;
      e.stopImmediatePropagation();
      if (!carry.m && Math.hypot(e.offsetX - carry.x, e.offsetY - carry.y) < 4) return;
      carry.m = 1;
      const o = carry.o,
        X = e.offsetX + carry.dx,
        Y = e.offsetY + carry.dy,
        h = MKS.stick !== false && under3(X, Y, tankT());
      if (h) Object.assign(o, { on: h.tag, at: geoFor(h.tag), x: h.p[0], y: h.p[1], z: h.p[2] });
      else {
        const [a, b, w, sx, sy, R, r] = screenOf(o),
          U = (((X - a) / r.width) * 2 * w) / sx / M.scale,
          V = ((-(Y - b) / r.height) * 2 * w) / sy / M.scale;
        o.x += R[0] * U + R[1] * V;
        o.y += R[3] * U + R[4] * V;
        o.z += R[6] * U + R[7] * V;
      }
      paint3();
    },
    true,
  );
  for (const n of ['pointerup', 'pointercancel'])
    c3.addEventListener(
      n,
      (e) => {
        if (!carry) return;
        e.stopImmediatePropagation();
        const m = carry.m;
        carry = null;
        c3.style.cursor = 'grab';
        if (m) {
          mSnap();
          drawMaker();
        }
      },
      true,
    );
  /* ---------- files for Blender: .glb out, .glb .gltf .obj .stl in ---------- */
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4),
    srgb = (v) => Math.round(255 * clamp(v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055, 0, 1)),
    hexLin = (h) => [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16))),
    linHex = (c) => hex(c.slice(0, 3).map(srgb));
  const quatOf = (R) => {
    const [a, b, c, d, e, f, g, h, i] = R,
      t = a + e + i;
    let q;
    if (t > 0) {
      const s = Math.sqrt(t + 1) * 2;
      q = [(h - f) / s, (c - g) / s, (d - b) / s, s / 4];
    } else if (a > e && a > i) {
      const s = Math.sqrt(1 + a - e - i) * 2;
      q = [s / 4, (b + d) / s, (c + g) / s, (h - f) / s];
    } else if (e > i) {
      const s = Math.sqrt(1 + e - a - i) * 2;
      q = [(b + d) / s, s / 4, (f + h) / s, (c - g) / s];
    } else {
      const s = Math.sqrt(1 + i - a - e) * 2;
      q = [(c + g) / s, (f + h) / s, s / 4, (d - b) / s];
    }
    return q;
  };
  const mul4 = (a, b) => {
      const o = Array(16).fill(0);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
      return o;
    },
    one4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    in4 = (m, v) => [0, 1, 2].map((r) => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r]),
    inv4 = (m) => new DOMMatrix(m).invertSelf().toFloat64Array(),
    nodeM = (n) => {
      if (n.matrix) return n.matrix;
      const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1],
        s = n.scale ?? [1, 1, 1],
        t = n.translation ?? [0, 0, 0];
      return [
        (1 - 2 * (y * y + z * z)) * s[0],
        2 * (x * y + z * w) * s[0],
        2 * (x * z - y * w) * s[0],
        0,
        2 * (x * y - z * w) * s[1],
        (1 - 2 * (x * x + z * z)) * s[1],
        2 * (y * z + x * w) * s[1],
        0,
        2 * (x * z + y * w) * s[2],
        2 * (y * z - x * w) * s[2],
        (1 - 2 * (x * x + y * y)) * s[2],
        0,
        ...t,
        1,
      ];
    };
  async function tankGlb(p) {
    // the whole tank with every object as a thing of its own
    live = false;
    const bin = [],
      J = {
        asset: { version: '2.0', generator: 'Event Box Maker' },
        scene: 0,
        scenes: [{ nodes: [0] }],
        nodes: [],
        meshes: [],
        materials: [],
        textures: [],
        images: [],
        samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }],
        accessors: [],
        bufferViews: [],
      };
    let len = 0;
    const view = (b, target) => {
        const pad = (4 - (len % 4)) % 4;
        if (pad) {
          bin.push(new Uint8Array(pad));
          len += pad;
        }
        J.bufferViews.push({ buffer: 0, byteOffset: len, byteLength: b.byteLength, ...(target && { target }) });
        bin.push(new Uint8Array(b.buffer, b.byteOffset, b.byteLength));
        len += b.byteLength;
        return J.bufferViews.length - 1;
      },
      mats = new Map();
    const mat = async (key, c, col, q = {}) => {
      key += q.e ? 'e' : '';
      if (mats.has(key)) return mats.get(key);
      const m = {
        name: q.name ?? key.slice(0, 30),
        pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: q.rough ?? 0.6 },
        doubleSided: true,
      };
      if (c) {
        const b = await blobOf(c, q.cut ? 'image/png' : 'image/jpeg'),
          d = await bytes(b);
        J.images.push({ bufferView: view(d), mimeType: b.type, name: m.name });
        J.textures.push({ source: J.images.length - 1, sampler: 0 });
        m.pbrMetallicRoughness.baseColorTexture = { index: J.textures.length - 1 };
        if (q.cut) {
          m.alphaMode = 'MASK';
          m.alphaCutoff = 0.4;
        }
        if (q.e) {
          m.emissiveFactor = [1, 1, 1];
          m.emissiveTexture = { index: J.textures.length - 1 };
        }
      } else {
        m.pbrMetallicRoughness.baseColorFactor = [...hexLin(col), 1];
        if (q.e) m.emissiveFactor = hexLin(col);
      }
      J.materials.push(m);
      mats.set(key, J.materials.length - 1);
      return J.materials.length - 1;
    };
    const prim = (v, material) => {
      const at = new Map(),
        I = [],
        O = [];
      for (let i = 0; i < v.length; i += 8) {
        const k = Array.from(v.subarray(i, i + 8), (q) => Math.round(q * 2e3)).join();
        let n = at.get(k);
        if (n === undefined) {
          n = O.length / 8;
          at.set(k, n);
          O.push(...v.subarray(i, i + 8));
        }
        I.push(n);
      }
      const n = O.length / 8,
        pick = (f, w, s) => {
          const a = new Float32Array(n * w);
          for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) a[i * w + j] = O[i * 8 + f + j] * s;
          return a;
        },
        acc = (a, w) => {
          const m = {};
          if (w === 3) {
            m.min = [0, 1, 2].map((j) => a.reduce((q, z, i) => (i % 3 === j && z < q ? z : q), 1e9));
            m.max = [0, 1, 2].map((j) => a.reduce((q, z, i) => (i % 3 === j && z > q ? z : q), -1e9));
          }
          J.accessors.push({ bufferView: view(a, 34962), componentType: 5126, count: n, type: 'VEC' + w, ...m });
          return J.accessors.length - 1;
        },
        big = n > 65535,
        idx = big ? new Uint32Array(I) : new Uint16Array(I);
      const a = { POSITION: acc(pick(0, 3, 0.01), 3), NORMAL: acc(pick(3, 3, 1), 3), TEXCOORD_0: acc(pick(6, 2, 1), 2) };
      J.accessors.push({ bufferView: view(idx, 34963), componentType: big ? 5125 : 5123, count: I.length, type: 'SCALAR' });
      return { attributes: a, indices: J.accessors.length - 1, material };
    };
    const mt = mountOf({ g: geoOf(geoFor('h')) }),
      node = { h: 0, t: 1 };
    for (const k of ['h', 't']) {
      const at = await pictureOf(tankId(k));
      J.meshes.push({
        name: k === 'h' ? 'Tank hull' : 'Tank turret',
        primitives: [
          prim(
            softData(geoOf(geoFor(k)).parts.flatMap((q) => q.tri)),
            await mat('tank' + k, at, '', { name: k === 'h' ? 'Hull paint' : 'Turret paint' }),
          ),
        ],
      });
      J.nodes.push({
        name: k === 'h' ? 'Tank hull' : 'Tank turret',
        mesh: J.meshes.length - 1,
        ...(k === 't' && { translation: mt.map((v) => v / 100) }),
        children: [],
      });
    }
    J.nodes[0].children.push(1);
    for (const o of p?.D ?? []) {
      const G = modelOf(o.s, o.d, p);
      if (!G) continue;
      const pr = [];
      for (let i = 0; i < G.length; i++) {
        const k = skinOf(G[i], i, o),
          solid = !G[i].img && !k.wall;
        let v = G[i].v;
        if (k.wall) {
          const b = bakeObj({ ...o, id: '~', x: 0, y: 0, z: 0, at: geoFor(o.on), rx: 0, ry: 0, rz: 0 }, p)[i].v;
          v = new Float32Array(v);
          for (let f = 6; f < v.length; f += 8) {
            v[f] = b[f];
            v[f + 1] = b[f + 1];
          }
        }
        pr.push(
          prim(
            v,
            await mat(solid ? k.key : k.key + noPic(k.c), solid ? null : k.c, k.key, {
              e: G[i].e && !k.wall,
              cut: G[i].cut,
              name: solid ? `${G[i].n} ${k.key}` : G[i].n,
            }),
          ),
        );
      }
      J.meshes.push({ name: o.name, primitives: pr });
      J.nodes.push({
        name: `${o.name} #${o.id}`,
        mesh: J.meshes.length - 1,
        translation: seatOf(o).map((v) => v / 100),
        rotation: quatOf(rotM(o.rx, o.ry, o.rz)),
        scale: [o.sx, o.sy, o.sz].map((v) => (v * o.sc) / 1e4),
      });
      J.nodes[node[o.on]].children.push(J.nodes.length - 1);
    }
    for (const n of J.nodes) if (n.children && !n.children.length) delete n.children;
    if (len % 4) {
      bin.push(new Uint8Array(4 - (len % 4)));
      len += 4 - (len % 4);
    }
    J.buffers = [{ byteLength: len }];
    let j = new TextEncoder().encode(JSON.stringify(J));
    if (j.length % 4) {
      const q = new Uint8Array(j.length + 4 - (j.length % 4)).fill(32);
      q.set(j);
      j = q;
    }
    const H = new Uint32Array([0x46546c67, 2, 28 + j.length + len, j.length, 0x4e4f534a]);
    return new Blob([H, j, new Uint32Array([len, 0x004e4942]), ...bin], { type: 'model/gltf-binary' });
  }
  const why = (t) => Object.assign(new Error(t), { say: t });
  async function readGltf(buf) {
    // gives [{ name, m, parent, prims }]
    let J,
      B = null;
    const u = new Uint8Array(buf),
      dv = new DataView(buf);
    if (dv.getUint32(0, true) === 0x46546c67) {
      for (let i = 12; i + 8 <= buf.byteLength;) {
        const n = dv.getUint32(i, true),
          t = dv.getUint32(i + 4, true),
          d = u.subarray(i + 8, i + 8 + n);
        if (t === 0x4e4f534a) J = JSON.parse(new TextDecoder().decode(d));
        if (t === 0x004e4942) B = d;
        i += 8 + n;
      }
    } else J = JSON.parse(new TextDecoder().decode(u));
    if (!J?.meshes?.length) throw why('There is no 3D model in that file.');
    const bad = (J.extensionsRequired ?? []).find((e) => /draco|meshopt|basisu/i.test(e));
    if (bad) throw why('That file is compressed. In Blender, turn off Compression when you export.');
    const file = (s) => {
        if (!/^data:/.test(s ?? '')) throw why('That model keeps its parts in other files. Export it from Blender as glTF Binary (.glb).');
        return fetch(s)
          .then((r) => r.arrayBuffer())
          .then((b) => new Uint8Array(b));
      },
      bufs2 = await Promise.all((J.buffers ?? []).map((b) => (b.uri === undefined ? B : file(b.uri)))),
      slice = (i) => {
        const v = J.bufferViews[i],
          b = bufs2[v.buffer];
        return b.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength);
      };
    const read = (i) => {
      const a = J.accessors[i],
        w = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type],
        C = {
          5120: ['getInt8', 1, 127],
          5121: ['getUint8', 1, 255],
          5122: ['getInt16', 2, 32767],
          5123: ['getUint16', 2, 65535],
          5125: ['getUint32', 4, 1],
          5126: ['getFloat32', 4, 1],
        }[a.componentType],
        o = new Float64Array(a.count * w);
      if (a.bufferView === undefined || a.sparse) return o;
      const v = J.bufferViews[a.bufferView],
        d = slice(a.bufferView),
        D = new DataView(d.buffer, d.byteOffset + (a.byteOffset ?? 0)),
        st = v.byteStride || C[1] * w;
      for (let k = 0; k < a.count; k++)
        for (let j = 0; j < w; j++) o[k * w + j] = D[C[0]](k * st + j * C[1], true) / (a.normalized ? C[2] : 1);
      return o;
    };
    const pics = new Map(),
      pic = async (t) => {
        const s = J.textures?.[t]?.source ?? J.textures?.[t]?.extensions?.EXT_texture_webp?.source;
        if (s === undefined) return null;
        if (!pics.has(s)) {
          const im = J.images[s],
            b = im.bufferView !== undefined ? new Blob([slice(im.bufferView)], { type: im.mimeType }) : new Blob([await file(im.uri)]),
            url = URL.createObjectURL(b);
          try {
            pics.set(s, await keepPic(url));
          } finally {
            URL.revokeObjectURL(url);
          }
        }
        return pics.get(s);
      };
    const out = [],
      total = { n: 0 };
    const walk3 = async (i, up, parent) => {
      const n = J.nodes[i],
        m = mul4(up, nodeM(n)),
        prims = [];
      for (const p of n.mesh === undefined ? [] : J.meshes[n.mesh].primitives) {
        if (![undefined, 4].includes(p.mode) || p.attributes.POSITION === undefined) continue;
        const P = read(p.attributes.POSITION),
          N = p.attributes.NORMAL !== undefined ? read(p.attributes.NORMAL) : null,
          T = p.attributes.TEXCOORD_0 !== undefined ? read(p.attributes.TEXCOORD_0) : null,
          I = p.indices !== undefined ? read(p.indices) : Float64Array.from({ length: P.length / 3 }, (_, k) => k);
        total.n += I.length / 3;
        if (total.n > 3e5) throw why('That model is too heavy. Keep it under 300,000 triangles, for example with Decimate in Blender.');
        const v = new Float32Array(I.length * 8);
        for (let k = 0; k < I.length; k++) {
          const q = I[k];
          for (let j = 0; j < 3; j++) {
            v[k * 8 + j] = P[q * 3 + j];
            v[k * 8 + 3 + j] = N ? N[q * 3 + j] : 0;
          }
          if (T) {
            v[k * 8 + 6] = T[q * 2];
            v[k * 8 + 7] = T[q * 2 + 1];
          }
        }
        if (!N) flatN(v);
        const M2 = J.materials?.[p.material] ?? {},
          R = M2.pbrMetallicRoughness ?? {},
          S = M2.extensions?.KHR_materials_pbrSpecularGlossiness,
          f = R.baseColorFactor ?? S?.diffuseFactor ?? [1, 1, 1, 1],
          em = M2.emissiveFactor ?? [0, 0, 0],
          tx = R.baseColorTexture?.index ?? S?.diffuseTexture?.index,
          glow = Math.max(...em) > 0.2,
          img = tx !== undefined ? await pic(tx) : null,
          dull = Math.max(...f.slice(0, 3)) < 0.02 && glow;
        prims.push({
          v,
          c: linHex(dull ? em : f),
          i: img,
          a: M2.alphaMode && M2.alphaMode !== 'OPAQUE' && img ? 1 : 0,
          e: glow ? 1 : 0,
          n: M2.name ?? '',
        });
      }
      out.push({ i, name: n.name ?? J.meshes[n.mesh]?.name ?? '', m, parent, prims });
      for (const c of n.children ?? []) await walk3(c, m, i);
    };
    const roots = J.scenes?.[J.scene ?? 0]?.nodes ?? J.nodes.map((_, i) => i).filter((i) => !J.nodes.some((n) => n.children?.includes(i)));
    for (const r of roots) await walk3(r, one4, null);
    return out;
  }
  const flatN = (v) => {
    for (let i = 0; i < v.length; i += 24) {
      const P = (k) => [v[i + k * 8], v[i + k * 8 + 1], v[i + k * 8 + 2]],
        n = V3.unit(V3.cross(V3.sub(P(1), P(0)), V3.sub(P(2), P(0))));
      for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) v[i + k * 8 + 3 + j] = n[j];
    }
  };
  function readObj(t) {
    const P = [],
      N = [],
      U = [],
      G = new Map();
    let g = null;
    const use = (n) => {
      if (!G.has(n)) G.set(n, []);
      g = G.get(n);
    };
    use('Part');
    for (const l of t.split('\n')) {
      const q = l.trim().split(/\s+/),
        k = q.shift();
      if (k === 'v') P.push(q.slice(0, 3).map(Number));
      else if (k === 'vn') N.push(q.map(Number));
      else if (k === 'vt') U.push([+q[0], 1 - q[1]]);
      else if (k === 'usemtl' || k === 'o') use(k === 'o' ? q.join(' ') : q.join(' '));
      else if (k === 'f') {
        const c = q.map((z) => z.split('/').map(Number)),
          ix = (a, i) => a[i < 0 ? a.length + i : i - 1];
        for (let i = 1; i < c.length - 1; i++)
          for (const w of [c[0], c[i], c[i + 1]])
            g.push(
              ...(ix(P, w[0]) ?? [0, 0, 0]),
              ...(w[2] ? (ix(N, w[2]) ?? [0, 0, 0]) : [0, 0, 0]),
              ...(w[1] ? (ix(U, w[1]) ?? [0, 0]) : [0, 0]),
            );
      }
    }
    return [...G]
      .filter(([, a]) => a.length)
      .map(([n, a]) => {
        const v = new Float32Array(a);
        if (!v[3] && !v[4] && !v[5]) flatN(v);
        return { v, c: '#b7bfc5', i: null, n };
      });
  }
  function readStl(buf) {
    const dv = new DataView(buf),
      n = buf.byteLength > 84 ? dv.getUint32(80, true) : 0,
      o = [];
    if (buf.byteLength === 84 + n * 50)
      for (let i = 0; i < n; i++)
        for (let k = 0; k < 3; k++) {
          const f = 84 + i * 50 + 12 + k * 12,
            [x, y, z] = [0, 4, 8].map((q) => dv.getFloat32(f + q, true));
          o.push(x, z, -y, 0, 0, 0, 0, 0);
        }
    else
      for (const m of new TextDecoder().decode(buf).matchAll(/vertex\s+(\S+)\s+(\S+)\s+(\S+)/g)) o.push(+m[1], +m[3], -m[2], 0, 0, 0, 0, 0);
    const v = new Float32Array(o);
    flatN(v);
    return [{ v, c: '#b7bfc5', i: null, n: 'Part' }];
  }
  const keepMesh = (v) => {
      const id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      MESH[id] = v;
      return id;
    },
    moveV = (v, m) => {
      const N = inv4(m),
        o = new Float32Array(v),
        neg = new DOMMatrix(m).toFloat64Array(),
        det =
          neg[0] * (neg[5] * neg[10] - neg[6] * neg[9]) -
          neg[4] * (neg[1] * neg[10] - neg[2] * neg[9]) +
          neg[8] * (neg[1] * neg[6] - neg[2] * neg[5]);
      for (let i = 0; i < v.length; i += 8) {
        const p = in4(m, [v[i], v[i + 1], v[i + 2]]),
          a = [v[i + 3], v[i + 4], v[i + 5]],
          n = V3.unit([0, 1, 2].map((k) => N[k * 4] * a[0] + N[k * 4 + 1] * a[1] + N[k * 4 + 2] * a[2]));
        o.set(p, i);
        o.set(n, i + 3);
      }
      if (det < 0)
        for (let i = 0; i < o.length; i += 24) {
          const t = o.slice(i + 8, i + 16);
          o.copyWithin(i + 8, i + 16, i + 24);
          o.set(t, i + 16);
        }
      return o;
    };
  const glbSrc = (L) => ({
    k: 'glb',
    p: L.map((q) => ({
      m: keepMesh(q.v),
      i: q.i,
      c: q.c,
      a: q.a ? 1 : 0,
      e: q.e ? 1 : 0,
      n: String(q.n).slice(0, 40),
      o: String(q.o ?? '').slice(0, 60),
    })),
  });
  const parts4 = (m) => {
      const s = [0, 1, 2].map((c) => Math.hypot(m[c * 4], m[c * 4 + 1], m[c * 4 + 2]) || 1e-6),
        R = [0, 1, 2].map((r) => [0, 1, 2].map((c) => m[c * 4 + r] / s[c])),
        det = V3.cross(R[0], R[1]).reduce((a, v, i) => a + v * R[2][i], 0);
      if (det < 0) {
        s[0] *= -1;
        for (const r of R) r[0] *= -1;
      }
      const rx = Math.asin(clamp(-R[1][2], -1, 1)),
        edge = Math.abs(R[1][2]) > 0.99999,
        ry = edge ? Math.atan2(-R[2][0], R[0][0]) : Math.atan2(R[0][2], R[2][2]),
        rz = edge ? 0 : Math.atan2(R[1][0], R[1][1]);
      return { x: m[12], y: m[13], z: m[14], rx: rx / D2, ry: ry / D2, rz: rz / D2, s };
    },
    r1 = (v, n = 100) => Math.round(v * n) / n;
  async function import3(f) {
    // a file from Blender or any other 3D program
    const buf = await f.arrayBuffer(),
      ext = f.name.split('.').pop().toLowerCase(),
      name = f.name.replace(/\.\w+$/, '').slice(0, 40);
    let L;
    if (ext === 'obj') L = readObj(new TextDecoder().decode(buf));
    else if (ext === 'stl') L = readStl(buf);
    else if (ext === 'glb' || ext === 'gltf') {
      const N = await readGltf(buf),
        hull = N.find((n) => /^Tank hull(\.\d+)?$/.test(n.name)),
        tur = N.find((n) => /^Tank turret(\.\d+)?$/.test(n.name));
      if (hull && tur) return comeBack(N, hull, tur);
      L = N.flatMap((n) => n.prims.map((q) => ({ ...q, v: moveV(q.v, n.m), o: n.name })));
    } else throw why('Use a .glb, .gltf, .obj or .stl file. Blender saves .glb with File, Export, glTF 2.0.');
    L = L.filter((q) => q.v.length);
    if (!L.length) throw why('There is no 3D model in that file.');
    if (L.reduce((a, q) => a + q.v.length / 24, 0) > 3e5)
      throw why('That model is too heavy. Keep it under 300,000 triangles, for example with Decimate in Blender.');
    if (L.length > 60) throw why('That model has too many parts. Join them in Blender first with Ctrl+J.');
    const [l, h] = boundsOf(L),
      k = 80 / (Math.max(...h.map((v, i) => v - l[i])) || 1),
      m = [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, (-(l[0] + h[0]) / 2) * k, -l[1] * k, (-(l[2] + h[2]) / 2) * k, 1];
    for (const q of L) q.v = moveV(q.v, m);
    addObj(thing(glbSrc(L), ...freeSpot(), { name }));
    mkSay('The 3D model is on your tank. Drag it to its place.');
  }
  function comeBack(N, hull, tur) {
    // the tank went to Blender and comes back
    const p = MKS.draft,
      inTur = (n) => {
        for (let q = n; q; q = N.find((z) => z.i === q.parent)) if (q === tur) return true;
        return false;
      },
      D = [];
    let kept = 0,
      news = 0;
    for (const n of N) {
      if (n === hull || n === tur || !n.prims.length) continue;
      const on = inTur(n) ? 't' : 'h',
        m = mul4(Array.from(inv4((on === 't' ? tur : hull).m)), n.m),
        t = parts4(m),
        id = n.name.match(/#(o\w+)(?:\.\d+)?$/)?.[1],
        old = p.D.find((o) => o.id === id),
        G = old && modelOf(old.s, old.d, p),
        size = (b) => boundsOf(b).flat(),
        same =
          G &&
          G.length === n.prims.length &&
          G.every((g, i) => n.prims.some((q) => q.v.length === g.v.length)) &&
          size(G.map((g) => ({ v: g.v }))).every((v, i, a) => Math.abs(v - size(n.prims)[i] * 100) < Math.max(0.3, Math.abs(v) * 0.01));
      const o = {
        ...(old ? copy(old) : OBJ0()),
        id: D.some((q) => q.id === id) || !old ? nid() : id,
        on,
        at: geoFor(on),
        x: r1(t.x * 100),
        y: r1(t.y * 100),
        z: r1(t.z * 100),
        rx: r1(t.rx),
        ry: r1(t.ry),
        rz: r1(t.rz),
      };
      if (same) {
        const s = Math.max(...t.s.map(Math.abs));
        o.sc = r1(s * 100);
        [o.sx, o.sy, o.sz] = t.s.map((v) => r1((v / s) * 100));
        if (o.m.t === 'own')
          G.forEach((g, i) => {
            if (!g.img) {
              const q = n.prims[i];
              if (q.c !== (old.c[i] ?? g.c) && !q.i) o.c[i] = q.c;
            }
          });
        kept++;
      } else {
        const s = Math.max(...t.s.map(Math.abs));
        for (const q of n.prims) q.v = moveV(q.v, [100, 0, 0, 0, 0, 100, 0, 0, 0, 0, 100, 0, 0, 0, 0, 1]);
        Object.assign(o, { s: glbSrc(n.prims), c: {}, m: OBJ0().m, sc: r1(s * 100), hide: false });
        [o.sx, o.sy, o.sz] = t.s.map((v) => r1((v / s) * 100));
        if (!old) o.name = n.name.replace(/ ?#o\w+(\.\d+)?$/, '').slice(0, 40) || '3D model';
        news++;
      }
      D.push(o);
    }
    D.push(...p.D.filter((o) => o.hide && !D.some((q) => q.id === o.id)));
    mSet((q) => {
      q.D = D;
    });
    MKS.obj = null;
    drawMaker();
    mkSay(`Back from Blender: ${kept} objects kept, ${news} new or changed.`);
  }
  const split3 = (o) => {
    const by = Object.groupBy ? Object.groupBy(o.s.p, (q) => q.o || q.n) : o.s.p.reduce((a, q) => ((a[q.o || q.n] ??= []).push(q), a), {});
    return Object.entries(by).map(([n, p]) => ({ ...copy(o), id: nid(), name: n.slice(0, 40) || o.name, s: { k: 'glb', p }, c: {} }));
  };
  /* ---------- the trees and bushes of the map ---------- */
  const TREE0 = () => ({
      m: 'keep',
      img: null,
      col: '#7fb04a',
      tint: 0,
      b: 0,
      s: 100,
      c: 100,
      sz: 100,
      snow: 0,
      lights: 0,
      dots: 0,
      dotc: '#ff8fc3',
      L: [],
    }),
    treeKeep = new Map();
  let treeNo = 0;
  function treePic(i, cfg) {
    // the picture of one tree with everything on it
    const q = { ...TREE0(), ...cfg },
      key = i + JSON.stringify(q);
    if (treeKeep.has(key)) return treeKeep.get(key);
    const src = q.m === 'pic' && PIX[q.img] ? PIX[q.img] : treeBase[i],
      k = 512 / Math.max(src.width, src.height),
      w = Math.round(src.width * k),
      h = Math.round(src.height * k),
      c = mk(w, h),
      x = c.getContext('2d', { willReadFrequently: true }),
      R = rngOf('tree' + i);
    x.imageSmoothingQuality = 'high';
    x.drawImage(src, 0, 0, w, h);
    c.no = '-' + ++treeNo;
    if (q.b || q.s !== 100 || q.c !== 100 || q.tint) {
      const d = x.getImageData(0, 0, w, h),
        a = d.data,
        s = q.s / 100,
        kc = q.c / 100,
        T = [1, 3, 5].map((z) => parseInt(q.col.slice(z, z + 2), 16)),
        t = q.tint / 100;
      for (let z = 0; z < a.length; z += 4)
        if (a[z + 3]) {
          const g = a[z] * 0.3 + a[z + 1] * 0.59 + a[z + 2] * 0.11;
          for (let j = 0; j < 3; j++) {
            let v = a[z + j];
            v += (Math.min(255, (T[j] * g) / 95) - v) * t;
            v = g + (v - g) * (t ? 1 + (s - 1) * 0.5 : s);
            a[z + j] = (v - 128) * kc + 128 + q.b * 1.28;
          }
        }
      x.putImageData(d, 0, 0);
    }
    const A = x.getImageData(0, 0, w, h).data,
      on = (X, Y) => X >= 0 && Y >= 0 && X < w && Y < h && A[((Y | 0) * w + (X | 0)) * 4 + 3] > 140,
      spots = (n) => {
        const o = [];
        for (let z = 0; z < n * 30 && o.length < n; z++) {
          const X = R() * w,
            Y = R() * h * 0.94;
          if (on(X, Y) && on(X + 6, Y) && on(X - 6, Y) && !o.some((p) => Math.hypot(p[0] - X, p[1] - Y) < 17)) o.push([X, Y]);
        }
        return o;
      };
    if (q.snow) {
      const d = x.getImageData(0, 0, w, h),
        a = d.data,
        no = evenNoise('chips', 24, 4),
        lim = q.snow / 100;
      for (let X = 0; X < w; X++) {
        let run = 0;
        for (let Y = 0; Y < h; Y++) {
          const z = (Y * w + X) * 4;
          if (a[z + 3] < 60) {
            run = 0;
            continue;
          }
          run++;
          const l = (a[z] + a[z + 1] + a[z + 2]) / 3,
            v = clamp(
              0.5 * lim * Math.max(0, 1 - run / 26) +
                ((l - 78 + lim * 45) / 95) * lim +
                (no[(Y % 512) * 512 + (X % 512)] - 0.5) * 0.8 * lim,
              0,
              0.97,
            );
          for (let j = 0; j < 3; j++) a[z + j] += ([244, 249, 255][j] * (0.82 + l / 700) - a[z + j]) * v;
        }
      }
      x.putImageData(d, 0, 0);
    }
    for (const [X, Y] of q.dots ? spots(q.dots * 1.3) : []) {
      const r = 5 + R() * 5;
      x.fillStyle = q.dotc;
      for (let z = 0; z < 5; z++) {
        x.beginPath();
        x.arc(X + Math.cos(z * 1.257) * r * 0.6, Y + Math.sin(z * 1.257) * r * 0.6, r * 0.5, 0, 7);
        x.fill();
      }
      x.fillStyle = '#fff8';
      x.beginPath();
      x.arc(X, Y, r * 0.3, 0, 7);
      x.fill();
    }
    for (const [n, [X, Y]] of (q.lights ? spots(q.lights * 0.9) : []).entries()) {
      const col = bulbs[n % 5],
        g = x.createRadialGradient(X, Y, 0, X, Y, 16);
      g.addColorStop(0, '#fff');
      g.addColorStop(0.24, col);
      g.addColorStop(0.4, col + 'aa');
      g.addColorStop(1, col + '00');
      x.fillStyle = g;
      x.beginPath();
      x.arc(X, Y, 16, 0, 7);
      x.fill();
    }
    if (q.L.length) {
      const S = Math.min(w, h);
      x.save();
      x.translate(w / 2, h / 2);
      x.scale(S / 64, S / 64);
      for (const l of q.L) putLayer(x, { ...l, over: true }, S, null);
      x.restore();
    }
    if (treeKeep.size > 30) treeKeep.clear();
    treeKeep.set(key, c);
    return c;
  }
  const treeSame = (q) => !q || JSON.stringify({ ...TREE0(), ...q }) === JSON.stringify(TREE0());
  /* ---------- paint maker: your own paint, the metal around it, the garage card and the final picture ---------- */
  const MATS = {
    plate: 'Game metal',
    silver: 'Silver',
    'brushed-steel': 'Brushed steel',
    'black-chrome': 'Black chrome',
    'polished-gold': 'Gold',
    'hammered-gold': 'Hammered gold',
    'rose-gold': 'Rose gold',
    'hammered-copper': 'Copper',
    'tread-plate': 'Tread plate',
    shipwreck: 'Rusty',
    'woven-black': 'Carbon',
    'black-leather': 'Leather',
    walnut: 'Wood',
    granite: 'Stone',
  };
  const mat0 = () => ({ t: 'plate', img: null, col: '#c8102e', tint: 0, sc: 100 });
  const MY0 = () => ({
    name: '',
    base: 'col',
    col: '#c8102e',
    img: null,
    tx: 'g-carbon',
    lie: 'tile',
    mir: false,
    sc: 100,
    rot: 0,
    ox: 0,
    oy: 0,
    b: 0,
    s: 100,
    c: 100,
    L: [],
    fr: { on: true, w: 5, up: 70, riv: true, rz: 100, rd: 34, m: mat0() },
    me: { m: 'keep', k: 100, m2: { ...mat0(), t: 'polished-gold' } },
    fit: { on: true, sh: 100, wear: 12, grain: 0 },
    card: {
      m: mat0(),
      cover: 85,
      edge: 4,
      riv: true,
      can: 'metal',
      brush: true,
      wood: '#a5521f',
      bg: 'none',
      ct: { x: 0, y: 0, k: 100, r: 0 },
      bt: { x: 0, y: 0, k: 100, r: 0 },
      L: [],
    },
    D: [],
    TR: {},
  });
  var MKS = {
    use: { paint: true, obj: true, trees: true, card: true },
    shelf: 'Christmas',
    tree: '11',
    list: [],
    draft: null,
    open: false,
    id: null,
    from: 'g-green',
    tab: 'paint',
    layer: null,
  };
  const DRAFT = 'my-draft',
    isMine = (id) => /^my-/.test(id ?? ''),
    mineOf = (id) => TX[id]?.my;
  /* checks a paint that comes from a file or from the last visit */
  const MRANGE = {
    sc: [10, 400],
    rot: [-180, 180],
    ox: [-100, 100],
    oy: [-100, 100],
    b: [-80, 80],
    s: [0, 250],
    c: [40, 200],
    'fr.w': [1, 20],
    'fr.up': [0, 100],
    'fr.rz': [30, 250],
    'fr.rd': [12, 90],
    'me.k': [0, 100],
    'fit.sh': [0, 100],
    'fit.wear': [0, 100],
    'fit.grain': [0, 100],
    'card.cover': [0, 100],
    'card.edge': [0, 14],
    ...Object.fromEntries(
      ['ct', 'bt'].flatMap((k) => [
        [`card.${k}.x`, [-150, 150]],
        [`card.${k}.y`, [-100, 100]],
        [`card.${k}.k`, [20, 250]],
        [`card.${k}.r`, [-180, 180]],
      ]),
    ),
  };
  const TRANGE = {
      tint: [0, 100],
      b: [-80, 80],
      s: [0, 250],
      c: [40, 200],
      sz: [30, 250],
      snow: [0, 100],
      lights: [0, 100],
      dots: [0, 100],
    },
    ORANGE = {
      x: [-900, 900],
      y: [-900, 900],
      z: [-900, 900],
      rx: [-180, 180],
      ry: [-180, 180],
      rz: [-180, 180],
      sc: [1, 2000],
      sx: [-1000, 1000],
      sy: [-1000, 1000],
      sz: [-1000, 1000],
      d: [1, 60],
    },
    hexRe = /^#[0-9a-f]{6}$/i;
  const okSrc = (s) =>
    s &&
    {
      set: () => PROPS[s.m],
      text: () => typeof s.t === 'string' && s.t,
      shape: () => SHAPES[s.s],
      icon: () => ICON[s.s],
      pic: () => PIX[s.i],
      tree: () => TREES[s.i],
      box: () => KEYS.includes(s.b),
      item: () => GAME.i[s.n]?.[s.v],
      glb: () =>
        Array.isArray(s.p) && s.p.length && s.p.length <= 200 && s.p.every((q) => MESH[q.m] && (!q.i || PIX[q.i]) && hexRe.test(q.c)),
    }[s.k]?.();
  const tidyL = (l) =>
    (Array.isArray(l) ? l : [])
      .filter(
        (l) =>
          l &&
          ['shape', 'icon', 'text', 'pic'].includes(l.k) &&
          (l.k !== 'shape' || SHAPES[l.sh2]) &&
          (l.k !== 'icon' || ICON[l.ic]) &&
          (l.k !== 'pic' || PIX[l.img]),
      )
      .slice(0, 40)
      .map((l) => {
        const o = fill2(newLayer(l.k), l);
        if (l.k === 'shape') o.sh2 = l.sh2;
        if (l.k === 'icon') o.ic = l.ic;
        if (l.k === 'pic') Object.assign(o, { img: l.img, cutout: '' });
        if (l.k === 'text')
          Object.assign(o, { text: String(l.text ?? '').slice(0, 24) || 'TEXT', font: FNT[l.font] ? l.font : 0, gap: 0, bend: 0, fh: 15 });
        for (const k of ['x', 'y', 'w', 'h', 'rot', 'op', 'line']) if (!Number.isFinite(o[k])) o[k] = newLayer(l.k)[k];
        o.w = clamp(o.w, 0.5, 200);
        o.h = clamp(o.h, 0.5, 200);
        o.over = true;
        o.fill = 'one';
        return o;
      });
  function tidyMine(d) {
    const z = MY0(),
      n = fill2(z, d ?? {}),
      hexOk = (o, k, f) => {
        if (!/^#[0-9a-f]{6}$/i.test(o[k])) o[k] = f;
      },
      one = (o, k, l, f) => {
        if (!l.includes(o[k])) o[k] = f;
      };
    for (const [p, [a, b]] of Object.entries(MRANGE)) {
      const q = p.split('.'),
        k = q.pop(),
        o = q.reduce((x, y) => x[y], n),
        f = q.reduce((x, y) => x[y], z);
      o[k] = Number.isFinite(o[k]) ? clamp(o[k], a, b) : f[k];
    }
    for (const m of [n.fr.m, n.me.m2, n.card.m]) {
      hexOk(m, 'col', '#c8102e');
      m.tint = clamp(+m.tint || 0, 0, 100);
      m.sc = clamp(+m.sc || 100, 20, 300);
      if (m.t === 'img' ? !PIX[m.img] : m.t !== 'plate' && (!TX[m.t] || isMine(m.t))) m.t = 'plate';
    }
    hexOk(n, 'col', z.col);
    hexOk(n.card, 'wood', z.card.wood);
    one(n, 'base', ['col', 'img', 'tex'], 'col');
    one(n, 'lie', ['tile', 'wrap'], 'tile');
    one(n.me, 'm', ['keep', 'none', 'new'], 'keep');
    one(n.card, 'can', ['metal', 'label', 'none'], 'metal');
    one(n.card, 'bg', ['none', 'light', 'dark'], 'none');
    if (n.base === 'img' && !PIX[n.img]) n.base = 'col';
    if (!TX[n.tx] || isMine(n.tx)) n.tx = z.tx;
    n.name = String(n.name).slice(0, 40);
    n.L = tidyL(d?.L);
    n.card.L = tidyL(d?.card?.L);
    n.TR = Object.fromEntries(
      Object.keys(TREES)
        .filter((i) => d?.TR?.[i])
        .map((i) => {
          const q = fill2(TREE0(), d.TR[i]);
          for (const [k, [a, b]] of Object.entries(TRANGE)) q[k] = Number.isFinite(q[k]) ? clamp(q[k], a, b) : TREE0()[k];
          hexOk(q, 'col', '#7fb04a');
          hexOk(q, 'dotc', '#ff8fc3');
          one(q, 'm', ['keep', 'none', 'pic'], 'keep');
          if (q.m === 'pic' && !PIX[q.img]) q.m = 'keep';
          q.L = tidyL(d.TR[i].L);
          return [i, q];
        })
        .filter(([, q]) => !treeSame(q)),
    );
    n.D = (Array.isArray(d?.D) ? d.D : [])
      .filter((o) => o && okSrc(o.s))
      .slice(0, 120)
      .map((o) => {
        const z = OBJ0(),
          q = fill2(z, o);
        q.s = copy(o.s);
        if (q.s.k === 'text') {
          q.s.t = q.s.t.slice(0, 24);
          q.s.f = FNT[q.s.f] ? q.s.f : 0;
        }
        for (const [k, [a, b]] of Object.entries(ORANGE)) q[k] = Number.isFinite(q[k]) ? clamp(q[k], a, b) : z[k];
        for (const k of ['sc', 'sx', 'sy', 'sz']) if (!q[k]) q[k] = 100;
        q.id = /^o\w+$/.test(o.id) ? o.id : nid();
        q.name = String(q.name).slice(0, 40) || nameOf3(q.s);
        one(q, 'on', ['t', 'h'], 'h');
        if (!GAME.mod[q.at]) q.at = geoFor(q.on);
        q.c = Object.fromEntries(Object.entries(o.c ?? {}).filter(([k, v]) => /^\d+$/.test(k) && hexRe.test(v)));
        hexOk(q.m, 'col', '#c8102e');
        q.m.tint = clamp(+q.m.tint || 0, 0, 100);
        q.m.sc = clamp(+q.m.sc || 100, 20, 300);
        if (q.m.t === 'img' ? !PIX[q.m.img] : !['own', 'plate'].includes(q.m.t) && (!TX[q.m.t] || isMine(q.m.t))) q.m.t = 'own';
        return q;
      });
    const ids = new Set();
    for (const o of n.D) {
      if (ids.has(o.id)) o.id = nid();
      ids.add(o.id);
    }
    return n;
  }
  /* the picture of a paint before it goes on the tank */
  const noise1 = {};
  function evenNoise(seed, f, oct) {
    return (noise1[seed] ??= (() => {
      const N = 512,
        c = cloud(rngOf(seed), f, oct),
        a = new Float32Array(N * N),
        n = new Uint32Array(4096);
      for (let i = 0; i < a.length; i++) a[i] = c((i % N) / N, ((i / N) | 0) / N);
      let lo = 1,
        hi = 0;
      for (const v of a) {
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
      for (let i = 0; i < a.length; i++) n[(((a[i] - lo) / (hi - lo)) * 4095) | 0]++;
      for (let i = 1; i < 4096; i++) n[i] += n[i - 1];
      for (let i = 0; i < a.length; i++) a[i] = n[(((a[i] - lo) / (hi - lo)) * 4095) | 0] / a.length;
      return a;
    })());
  } // every value from 0 to 1 comes equally often
  let platePic = null;
  const plateOf = () =>
    (platePic ??= (() => {
      // speckled steel, like the plate behind the paints in the game's garage
      const N = 512,
        a = evenNoise('plate', 3, 6),
        b = evenNoise('chips', 24, 4),
        R = rngOf('steel'),
        c = mk(N),
        x = c.getContext('2d'),
        d = x.createImageData(N, N);
      for (let i = 0; i < N * N; i++) {
        const big = a[i],
          v = clamp(92 + (big - 0.5) * 78 + (b[i] - 0.5) * 74 + (R() - 0.5) * 38, 18, 226);
        d.data.set([v, v * 1.005, v * 1.015, 255], i * 4);
      }
      x.putImageData(d, 0, 0);
      x.lineCap = 'round';
      for (let i = 0; i < 46; i++) {
        const X = R() * N,
          Y = R() * N,
          l = 10 + R() * 60,
          t = -0.9 + R() * 0.5;
        x.strokeStyle = R() > 0.5 ? '#ffffff30' : '#00000048';
        x.lineWidth = 0.5 + R();
        x.beginPath();
        x.moveTo(X, Y);
        x.lineTo(X + Math.cos(t) * l, Y + Math.sin(t) * l);
        x.stroke();
      }
      return c;
    })());
  const matKeep = new Map();
  function matOf(m) {
    // the tile of a metal or any other material, with its tint
    const src = m.t === 'img' && PIX[m.img] ? PIX[m.img] : m.t === 'plate' || !TX[m.t] ? plateOf() : tileOf(m.t, TX[m.t].c);
    if (!m.tint) return src;
    const key = [m.t, m.img, m.col, m.tint].join();
    if (matKeep.has(key)) return matKeep.get(key);
    if (matKeep.size > 12) matKeep.clear();
    const c = mk(src.width, src.height),
      x = c.getContext('2d');
    x.drawImage(src, 0, 0);
    x.globalAlpha = m.tint / 100;
    x.globalCompositeOperation = 'color';
    x.fillStyle = m.col;
    x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = 'soft-light';
    x.fillRect(0, 0, c.width, c.height);
    matKeep.set(key, c);
    return c;
  }
  function spread(x, m, S, u = 96) {
    const c = matOf(m),
      p = x.createPattern(c, 'repeat');
    p.setTransform(new DOMMatrix().scale((u * m.sc) / 100 / Math.min(c.width, c.height)));
    x.fillStyle = p;
    x.fillRect(0, 0, S, S);
  }
  function tileOfMine(p) {
    const T0 = p.base === 'img' ? PIX[p.img] : p.base === 'tex' ? tileOf(p.tx, TX[p.tx].c) : null,
      max = live ? 512 : 1024,
      asp = T0 ? T0.width / T0.height : 1,
      w = Math.max(8, Math.round(asp >= 1 ? max : max * asp)),
      h = Math.max(8, Math.round(asp >= 1 ? max / asp : max)),
      c = mk(w, h),
      x = c.getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high';
    x.fillStyle = p.col;
    x.fillRect(0, 0, w, h);
    if (T0) x.drawImage(T0, 0, 0, w, h);
    if (p.b || p.s !== 100 || p.c !== 100) {
      const d = x.getImageData(0, 0, w, h),
        a = d.data,
        s = p.s / 100,
        k = p.c / 100,
        b = 128 + p.b * 1.28;
      for (let i = 0; i < a.length; i += 4) {
        const g = a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11;
        for (let j = 0; j < 3; j++) a[i + j] = (g + (a[i + j] - g) * s - 128) * k + b;
      }
      x.putImageData(d, 0, 0);
    }
    if (p.L.length) {
      const S = Math.min(w, h);
      x.save();
      x.translate(w / 2, h / 2);
      x.scale(S / 64, S / 64);
      for (const l of p.L) putLayer(x, { ...l, over: true }, S, null);
      x.restore();
    }
    if (!p.mir) return c;
    const o = mk(w * 2, h * 2),
      y = o.getContext('2d');
    for (const [i, j] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ]) {
      y.setTransform(i ? -1 : 1, 0, 0, j ? -1 : 1, i ? w * 2 : 0, j ? h * 2 : 0);
      y.drawImage(c, 0, 0);
    }
    return o;
  }
  const paintUnits = (p) => (110 * p.sc) / 100,
    placeMine = (p, c) =>
      new DOMMatrix()
        .translate(128 + p.ox * 0.64, 128 + p.oy * 0.64)
        .rotate(p.rot)
        .scale((paintUnits(p) / Math.min(c.width, c.height)) * (p.mir ? 2 : 1))
        .translate(-c.width / 2, -c.height / 2);
  /* one big picture laid over the whole tank like a cloth */
  function drape(x, p, c, M) {
    const hull = geoOf(GAME.h[garage.h][garage.hv][1]),
      at = M.tank === 't' ? mountOf({ g: hull }) : [0, 0, 0],
      X = Math.max(-hull.low[0], hull.high[0]),
      Z = Math.max(-hull.low[2], hull.high[2]),
      top = M.g.high[1],
      k = (Math.max((2 * X) / c.width, (2 * Z) / c.height) * p.sc) / 100,
      a = (p.rot * Math.PI) / 180,
      ca = Math.cos(a),
      sa = Math.sin(a),
      pat = x.createPattern(c, 'repeat'),
      mid = [(hull.low[0] + hull.high[0]) / 2, (hull.low[2] + hull.high[2]) / 2];
    const flat = (v, n) => {
      const d = top - v[1],
        up = Math.abs(n[1]) > 0.5,
        side = !up && Math.abs(n[0]) >= Math.abs(n[2]);
      const u = -(v[0] + at[0] - mid[0] + (side ? Math.sign(n[0]) * d : 0)),
        w = v[2] + at[2] - mid[1] + (!up && !side ? Math.sign(n[2]) * d : 0),
        U = u - (p.ox / 100) * X,
        W = -w - (p.oy / 100) * Z;
      return [(U * ca + W * sa) / k + c.width / 2, (-U * sa + W * ca) / k + c.height / 2];
    }; // u to the right, up on the picture is the front of the tank
    x.lineWidth = 0.9;
    x.lineJoin = 'round';
    for (const part of M.PARTS)
      for (const t of part.tri) {
        const [A, B, C] = t.v.map((v) => flat(v, t.n)),
          [a0, b0, c0] = t.uv,
          d = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
        if (Math.abs(d) < 1e-6) continue;
        const m = [0, 1].map((j) => {
          const e = b0[j] - a0[j],
            f = c0[j] - a0[j],
            q = (e * (C[1] - A[1]) - f * (B[1] - A[1])) / d,
            r = (f * (B[0] - A[0]) - e * (C[0] - A[0])) / d;
          return [q, r, a0[j] - q * A[0] - r * A[1]];
        });
        pat.setTransform(new DOMMatrix([m[0][0], m[1][0], m[0][1], m[1][1], m[0][2], m[1][2]]));
        x.fillStyle = x.strokeStyle = pat;
        poly(x, t.uv);
        x.stroke();
        x.fill();
      }
  }
  /* how far every point of the paint is from the metal or the end of its panel */
  function edgesOf(M, det) {
    const key = det ? 'edgeA' : 'edgeB';
    if (M[key]) return M[key];
    const N = 512,
      lab = new Uint8Array(N * N),
      c = mk(N),
      x = c.getContext('2d', { willReadFrequently: true });
    M.PARTS.forEach((p, i) => {
      const m = (p.mask ??= triMask(p));
      x.clearRect(0, 0, N, N);
      x.drawImage(m.c, m.x0 * 2, m.y0 * 2, m.w * 2, m.h * 2);
      const a = x.getImageData(0, 0, N, N).data;
      for (let k = 0; k < lab.length; k++) if (a[k * 4 + 3] > 127 && !lab[k]) lab[k] = (i % 254) + 1;
    });
    if (det) {
      x.clearRect(0, 0, N, N);
      x.drawImage(M.det, 0, 0, N, N);
      const a = x.getImageData(0, 0, N, N).data;
      for (let k = 0; k < lab.length; k++) if (a[k * 4 + 3] > 150) lab[k] = 0;
    }
    const d = new Float32Array(N * N);
    for (let k = 0; k < d.length; k++) {
      const X = k % N;
      d[k] =
        !lab[k] ||
        (X && lab[k - 1] !== lab[k]) ||
        (X < N - 1 && lab[k + 1] !== lab[k]) ||
        (k >= N && lab[k - N] !== lab[k]) ||
        (k < N * (N - 1) && lab[k + N] !== lab[k])
          ? 0
          : 1e4;
    }
    const see = (k, q, w) => {
      if (q >= 0 && q < d.length && d[q] + w < d[k]) d[k] = d[q] + w;
    };
    for (let k = 0; k < d.length; k++) {
      see(k, k - 1, 1);
      see(k, k - N, 1);
      see(k, k - N - 1, 1.41);
      see(k, k - N + 1, 1.41);
    }
    for (let k = d.length - 1; k >= 0; k--) {
      see(k, k + 1, 1);
      see(k, k + N, 1);
      see(k, k + N + 1, 1.41);
      see(k, k + N - 1, 1.41);
    }
    const most = new Float32Array(N * N),
      seen = new Uint8Array(N * N);
    for (let s = 0; s < d.length; s++) {
      if (seen[s] || !lab[s]) continue;
      const l = [s];
      seen[s] = 1;
      let m = 0;
      for (let i = 0; i < l.length; i++) {
        const k = l[i],
          X = k % N;
        if (d[k] > m) m = d[k];
        for (const q of [X ? k - 1 : -1, X < N - 1 ? k + 1 : -1, k - N, k + N])
          if (q >= 0 && q < d.length && !seen[q] && lab[q] === lab[s]) {
            seen[q] = 1;
            l.push(q);
          }
      }
      for (const k of l) most[k] = m;
    }
    return (M[key] = { N, d, most, lab });
  }
  function wearMine(p, M) {
    // the finished texture of a turret or a hull with this paint
    const S = live ? 512 : 1024,
      c = mk(S),
      x = c.getContext('2d', { willReadFrequently: true }),
      tile = TX[p.id]?.pic ?? tileOfMine(p),
      k = S / 256,
      fit = p.fit.on;
    x.imageSmoothingQuality = 'high';
    x.scale(k, k);
    const pat = x.createPattern(tile, 'repeat');
    pat.setTransform(placeMine(p, tile));
    x.fillStyle = pat;
    x.fillRect(0, 0, 256, 256);
    if (p.lie === 'wrap') drape(x, p, tile, M);
    const w = p.fr.on ? p.fr.w : 0,
      wear = fit ? p.fit.wear / 100 : 0;
    if (w || wear) {
      const E2 = edgesOf(M, p.me.m !== 'none'),
        { N, d, most } = E2,
        z = N / S,
        tc = mk(S),
        tx = tc.getContext('2d', { willReadFrequently: true });
      spread(tx, p.fr.m, S, S * 0.3);
      const I = x.getImageData(0, 0, S, S),
        a = I.data,
        t = tx.getImageData(0, 0, S, S).data,
        R = evenNoise('wear', 7, 6),
        up = p.fr.up / 100;
      const at = (X, Y) => {
        X = clamp(X, 0, N - 1.001);
        Y = clamp(Y, 0, N - 1.001);
        const i = X | 0,
          j = Y | 0,
          f = X - i,
          g = Y - j,
          q = j * N + i;
        return (d[q] * (1 - f) + d[q + 1] * f) * (1 - g) + (d[q + N] * (1 - f) + d[q + N + 1] * f) * g;
      };
      for (let Y = 0, i = 0; Y < S; Y++)
        for (let X = 0; X < S; X++, i += 4) {
          const u = (X + 0.5) * z - 0.5,
            v = (Y + 0.5) * z - 0.5,
            q = clamp(Math.round(v), 0, N - 1) * N + clamp(Math.round(u), 0, N - 1),
            D = at(u, v),
            big = most[q] > 3,
            fw = Math.min(w, most[q] * 0.36);
          let b = 0,
            mix = 0;
          if (w && ((big && D < fw) || !most[q])) {
            if (!most[q]) b = 0.8;
            else {
              const gx = at(u + 1, v) - at(u - 1, v),
                gy = at(u, v + 1) - at(u, v - 1),
                l = Math.hypot(gx, gy) || 1,
                f = D / fw,
                s = f < 0.34 ? -1 : f > 0.7 ? 1 : 0;
              b = 1.08 + (up * 0.62 * s * (gx * -0.5 + gy * -0.86)) / l;
              if (D < 0.9) b *= 0.55;
              else if (D > fw - 0.8) b *= 1 - 0.45 * up;
            }
            mix = 1;
          } else {
            const e = w && big ? D - fw : D;
            if (w && big && e < 4.5) {
              const s = 1 - (1 - e / 4.5) * 0.55 * up;
              a[i] *= s;
              a[i + 1] *= s;
              a[i + 2] *= s;
            }
            if (wear && most[q]) {
              const n =
                  R[(((Y * z) | 0) % 512) * 512 + (((X * z) | 0) % 512)] + Math.exp(-Math.max(0, e) / 9) * 0.3 * Math.min(1, wear * 2.5),
                lim = 1.06 - wear * 0.72;
              if (n > lim) {
                mix = Math.min(1, (n - lim) * 22);
                b = 0.86;
              } else if (n > lim - 0.025) {
                a[i] *= 0.72;
                a[i + 1] *= 0.72;
                a[i + 2] *= 0.72;
              }
            }
          }
          if (mix) for (let j = 0; j < 3; j++) a[i + j] += (t[i + j] * b - a[i + j]) * mix;
        }
      x.putImageData(I, 0, 0);
      if (w && p.fr.riv) {
        const r = (w * 0.36 * p.fr.rz) / 100,
          want = Math.max(w * 0.5, r + 0.8),
          gap = p.fr.rd,
          got = [],
          cell = new Map(),
          one = mk(1),
          o = one.getContext('2d', { willReadFrequently: true });
        o.drawImage(matOf(p.fr.m), 0, 0, 1, 1);
        const col = hex([...o.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => Math.min(255, v * 1.18 + 12)));
        for (let q = 0; q < d.length; q++) {
          if (most[q] <= Math.max(w * 2.4, want + r) || Math.abs(d[q] - want) > 0.55) continue;
          const X = q % N,
            Y = (q / N) | 0,
            cx = (X / gap) | 0,
            cy = (Y / gap) | 0;
          let ok = true;
          for (let i = -1; i < 2 && ok; i++)
            for (let j = -1; j < 2 && ok; j++)
              for (const g of cell.get((cy + j) * 99 + cx + i) ?? [])
                if (Math.hypot(g[0] - X, g[1] - Y) < gap) {
                  ok = false;
                  break;
                }
          if (!ok) continue;
          const id = cy * 99 + cx;
          if (!cell.has(id)) cell.set(id, []);
          cell.get(id).push([X, Y]);
          got.push([X, Y]);
        }
        for (const [X, Y] of got) {
          x.fillStyle = '#0006';
          x.beginPath();
          x.arc(X / 2 + r * 0.12, Y / 2 + r * 0.16, r * 0.62, 0, 7);
          x.fill();
          stud(x, X / 2, Y / 2, r / 2, col);
        }
      }
    }
    if (fit && p.fit.sh) shadeOf(x, M.lm, p.fit.sh / 100);
    if (fit && p.fit.grain) {
      const g = x.createPattern(fxMap('grain'), 'repeat');
      g.setTransform(new DOMMatrix().scale(0.16));
      x.globalAlpha = p.fit.grain / 130;
      x.fillStyle = g;
      x.fillRect(0, 0, 256, 256);
      x.globalAlpha = 1;
    }
    if (p.me.m !== 'none') x.drawImage(M.det, 0, 0, 256, 256);
    if (p.me.m === 'new') {
      const n = mk(S),
        y = n.getContext('2d');
      spread(y, p.me.m2, S, S * 0.34);
      y.globalCompositeOperation = 'hard-light';
      y.drawImage((M.dgrey ??= greyOf(M.det)), 0, 0, S, S);
      y.globalCompositeOperation = 'destination-in';
      y.drawImage(M.det, 0, 0, S, S);
      x.globalAlpha = p.me.k / 100;
      x.drawImage(n, 0, 0, 256, 256);
      x.globalAlpha = 1;
    }
    return c;
  }
  /* the picture of the paint in the garage: a metal plate, a can and a brush */
  function garageCard(p, W = 1312) {
    const k = W / 164,
      H = Math.round(105 * k),
      c = mk(W, H),
      x = c.getContext('2d'),
      q = p.card,
      tile = TX[p.id]?.pic ?? tileOfMine(p),
      R = rngOf('card');
    x.imageSmoothingQuality = 'high';
    if (q.bg !== 'none') {
      x.fillStyle = q.bg === 'light' ? '#e9ecea' : '#15191a';
      x.fillRect(0, 0, W, H);
    }
    x.scale(k, k);
    const [px, py, pw, ph] = [16, 5, 132, 79],
      rough = (i, j) => {
        const o = new Path2D(),
          l = [];
        for (let a = 0; a < pw - 2 * i; a += 1.6) l.push([px + i + a, py + i + R() * j]);
        for (let a = 0; a < ph - 2 * i; a += 1.6) l.push([px + pw - i - R() * j, py + i + a]);
        for (let a = pw - 2 * i; a > 0; a -= 1.6) l.push([px + i + a, py + ph - i - R() * j]);
        for (let a = ph - 2 * i; a > 0; a -= 1.6) l.push([px + i + R() * j, py + i + a]);
        l.forEach((z) => o.lineTo(...z));
        o.closePath();
        return o;
      },
      edge = rough(0, 0.9);
    const cover = (y, X, Y, w, h) => {
      const s = Math.max(w / tile.width, h / tile.height),
        t = y.createPattern(tile, 'repeat');
      t.setTransform(
        new DOMMatrix()
          .translate(X + w / 2, Y + h / 2)
          .rotate(p.rot)
          .scale(s * (p.mir ? 1.6 : 1))
          .translate(-tile.width / 2, -tile.height / 2),
      );
      return t;
    };
    x.save();
    x.shadowColor = '#0008';
    x.shadowBlur = 2.4 * k;
    x.shadowOffsetY = 1.3 * k;
    x.fillStyle = '#555';
    x.fill(edge);
    x.restore();
    x.save();
    x.clip(edge);
    {
      const m = matOf(q.m),
        t = x.createPattern(m, 'repeat');
      t.setTransform(new DOMMatrix().translate(px, py).scale((66 * q.m.sc) / 100 / Math.min(m.width, m.height)));
      x.fillStyle = t;
      x.fillRect(px, py, pw, ph);
    }
    if (q.cover) {
      const o = mk(W, H),
        y = o.getContext('2d', { willReadFrequently: true });
      y.scale(k, k);
      y.fillStyle = cover(y, px, py, pw, ph);
      y.fill(rough(q.edge, q.edge ? 1 : 0));
      if (q.cover < 100) {
        const I = y.getImageData(0, 0, W, H),
          a = evenNoise('patch', 3, 7),
          b = evenNoise('chips', 24, 4),
          lim = q.cover / 100,
          z = 512 / W;
        for (let i = 0; i < W * H; i++) {
          if (!I.data[i * 4 + 3]) continue;
          const n = (((((i / W) | 0) * z * 1.6) | 0) % 512) * 512 + ((((i % W) * z * 1.6) | 0) % 512),
            v = a[n] * 0.72 + b[n] * 0.28;
          I.data[i * 4 + 3] *= clamp((lim * 1.02 - v) * 16 + 0.5, 0, 1);
        }
        y.putImageData(I, 0, 0);
      }
      x.save();
      x.shadowColor = '#0009';
      x.shadowBlur = 0.5 * k;
      x.shadowOffsetY = 0.25 * k;
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.drawImage(o, 0, 0);
      x.restore();
    }
    {
      const g = x.createLinearGradient(px, py, px + pw * 0.7, py + ph);
      g.addColorStop(0, '#fff4');
      g.addColorStop(0.45, '#fff0');
      g.addColorStop(1, '#0007');
      x.fillStyle = g;
      x.fillRect(px, py, pw, ph);
    }
    x.lineWidth = 1.5;
    x.strokeStyle = '#0008';
    x.stroke(edge);
    x.restore();
    x.lineWidth = 0.35;
    x.strokeStyle = '#000a';
    x.stroke(edge);
    if (q.riv) {
      const o = mk(1),
        y = o.getContext('2d', { willReadFrequently: true });
      y.drawImage(matOf(q.m), 0, 0, 1, 1);
      const col = hex([...y.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v * 0.82));
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 5; i++) {
          x.fillStyle = '#0007';
          x.beginPath();
          x.arc(22.4 + i * 30, 11.9 + j * 33.4, 3.9, 0, 7);
          x.fill();
          stud(x, 22 + i * 30, 11.3 + j * 33.4, 3.1, col);
        }
    }
    const piece = (t, cx, cy, f) => {
      const o = mk(W, H),
        y = o.getContext('2d');
      y.imageSmoothingQuality = 'high';
      y.scale(k, k);
      f(y);
      x.save();
      x.translate(cx + t.x, cy + t.y);
      x.rotate((t.r * Math.PI) / 180);
      x.scale(t.k / 100, t.k / 100);
      x.translate(-cx, -cy);
      x.drawImage(o, 0, 0, W / k, H / k);
      x.restore();
    };
    if (q.brush)
      piece(q.bt, 103, 51, (x) => {
        const BW = 12.5,
          tip = mk(W, H),
          y = tip.getContext('2d');
        y.scale(k, k);
        const put = (z) => {
          z.translate(103, 51);
          z.rotate(0.53);
        };
        y.fillStyle = cover(y, 100, 4, 44, 44);
        y.save();
        put(y);
        y.beginPath();
        y.moveTo(-BW + 0.5, -14);
        for (let a = -BW + 0.5; a <= BW; a += 0.55) y.lineTo(a, -17 - R() * 9 + Math.abs(a) * 0.25);
        y.lineTo(BW, -36);
        for (let a = BW; a >= -BW; a -= 1) y.lineTo(a, -41.5 + (a / BW) ** 2 * 2 - R() * 1.6);
        y.closePath();
        y.fill();
        const lg = y.createLinearGradient(-BW, 0, BW, 0);
        lg.addColorStop(0, '#0005');
        lg.addColorStop(0.3, '#fff5');
        lg.addColorStop(0.6, '#0000');
        lg.addColorStop(1, '#0006');
        y.globalCompositeOperation = 'source-atop';
        y.fillStyle = lg;
        y.fillRect(-BW, -46, 2 * BW, 40);
        y.lineWidth = 0.22;
        for (let i = 0; i < 90; i++) {
          const a = (R() * 2 - 1) * BW,
            b = -40 + R() * 16;
          y.strokeStyle = R() > 0.5 ? '#fff4' : '#0003';
          y.beginPath();
          y.moveTo(a, b);
          y.lineTo(a * 0.98, b + 5 + R() * 7);
          y.stroke();
        }
        y.restore();
        x.save();
        put(x);
        x.shadowColor = '#000a';
        x.shadowBlur = 2.6 * k;
        x.shadowOffsetX = 1.4 * k;
        x.shadowOffsetY = 1.6 * k;
        const wood = new Path2D(
            'M-12 3C-12 8 -5 8.500 -3.700 15C-3 20 -4.600 27 -4.300 35C-4 42 -3 45.500 0 45.500C3 45.500 4 42 4.300 35C4.600 27 3 20 3.700 15C5 8.500 12 8 12 3Z',
          ),
          g = x.createLinearGradient(-9, 0, 9, 0);
        g.addColorStop(0, dark(q.wood, 0.55));
        g.addColorStop(0.38, light(q.wood, 0.28));
        g.addColorStop(0.55, q.wood);
        g.addColorStop(1, dark(q.wood, 0.6));
        x.fillStyle = g;
        x.fill(wood);
        x.shadowColor = 'transparent';
        x.save();
        x.clip(wood);
        x.lineWidth = 0.3;
        for (let i = 0; i < 16; i++) {
          const a = -8 + i;
          x.strokeStyle = '#0002';
          x.beginPath();
          x.moveTo(a, 2);
          x.bezierCurveTo(a * 0.4, 14, a * 0.6, 30, a * 0.45, 46);
          x.stroke();
        }
        x.restore();
        x.fillStyle = '#0c0a08';
        x.beginPath();
        x.arc(0, 40.5, 1.5, 0, 7);
        x.fill();
        const br = x.createLinearGradient(0, -8, 0, -34);
        br.addColorStop(0, '#4a2a14');
        br.addColorStop(0.5, '#a87346');
        br.addColorStop(1, '#e2c39a');
        x.fillStyle = br;
        x.fillRect(-BW + 0.4, -34, 2 * BW - 0.8, 28);
        x.lineWidth = 0.25;
        for (let i = 0; i < 130; i++) {
          const a = (R() * 2 - 1) * (BW - 0.6);
          x.strokeStyle = R() > 0.5 ? '#2a140866' : '#ffe2b84d';
          x.beginPath();
          x.moveTo(a, -9);
          x.lineTo(a + R() - 0.5, -20 - R() * 14);
          x.stroke();
        }
        const f = x.createLinearGradient(-BW, 0, BW, 0);
        for (const [o, v] of [
          [0, '#4d4644'],
          [0.12, '#c9c0bd'],
          [0.3, '#8d8481'],
          [0.52, '#f1ebe8'],
          [0.7, '#a59c99'],
          [0.9, '#6d6461'],
          [1, '#3a3432'],
        ])
          f.addColorStop(o, v);
        x.fillStyle = f;
        x.fillRect(-BW, -9, 2 * BW, 13);
        x.fillStyle = '#0006';
        for (const a of [-7.4, 1.8]) x.fillRect(-BW, a, 2 * BW, 0.5);
        x.fillStyle = '#fff8';
        for (const a of [-6.9, 2.3]) x.fillRect(-BW, a, 2 * BW, 0.4);
        x.fillStyle = '#0005';
        for (const a of [-8, 0, 8]) {
          x.beginPath();
          x.arc(a, -2.5, 0.8, 0, 7);
          x.fill();
        }
        x.restore();
        x.save();
        x.setTransform(1, 0, 0, 1, 0, 0);
        x.drawImage(tip, 0, 0);
        x.restore();
      });
    if (q.can !== 'none')
      piece(q.ct, 51.5, 70, (x) => {
        const [L, r, T1, B1, ry] = [31, 72, 49, 91, 3.8],
          m = (L + r) / 2,
          hw = (r - L) / 2,
          body = new Path2D(),
          g = x.createLinearGradient(L, 0, r, 0);
        body.moveTo(L, T1);
        body.lineTo(L, B1);
        body.ellipse(m, B1, hw, ry, 0, Math.PI, 0, true);
        body.lineTo(r, T1);
        body.closePath();
        for (const [o, v] of [
          [0, '#171717'],
          [0.07, '#6d6d6d'],
          [0.14, '#3a3a3a'],
          [0.28, '#8f8f8f'],
          [0.42, '#f4f4f4'],
          [0.5, '#ffffff'],
          [0.58, '#a5a5a5'],
          [0.72, '#565656'],
          [0.84, '#b9b9b9'],
          [0.93, '#4a4a4a'],
          [1, '#121212'],
        ])
          g.addColorStop(o, v);
        x.save();
        x.shadowColor = '#000b';
        x.shadowBlur = 3 * k;
        x.shadowOffsetX = 0.6 * k;
        x.shadowOffsetY = 1.4 * k;
        x.fillStyle = g;
        x.fill(body);
        x.restore();
        x.save();
        x.clip(body);
        const ring = (a, col, w) => {
          x.lineWidth = w;
          x.strokeStyle = col;
          x.beginPath();
          x.ellipse(m, a, hw, ry, 0, 0, Math.PI);
          x.stroke();
        };
        if (q.can === 'label') {
          x.save();
          x.beginPath();
          x.moveTo(L, 57);
          x.ellipse(m, 57, hw, ry, 0, Math.PI, 0, true);
          x.lineTo(r, 85);
          x.ellipse(m, 85, hw, ry, 0, 0, Math.PI);
          x.closePath();
          x.clip();
          for (let a = 0; a < 82; a++) {
            const u = -1 + a / 41,
              s = (Math.asin(clamp(u, -1, 1)) / Math.PI) * 2,
              dy = Math.sqrt(1 - u * u) * ry;
            x.save();
            x.beginPath();
            x.rect(m + u * hw - 0.05, 50, 0.62, 48);
            x.clip();
            x.translate(m + u * hw - (m + s * hw * 1.2), dy - ry);
            x.fillStyle = cover(x, L - 4, 58, 49, 33);
            x.fillRect(0, 40, 164, 70);
            x.restore();
          }
          x.globalAlpha = 0.62;
          x.globalCompositeOperation = 'hard-light';
          x.fillStyle = g;
          x.fillRect(L, 50, r - L, 50);
          x.restore();
          ring(57, '#0009', 0.6);
          ring(85, '#0009', 0.6);
        } else
          for (let a = 57.5; a < 86; a += 2) {
            ring(a, '#0008', 0.75);
            ring(a + 0.8, '#fff6', 0.5);
          }
        x.restore();
        x.fillStyle = g;
        x.beginPath();
        x.ellipse(m, T1, hw + 0.7, ry + 0.5, 0, 0, 7);
        x.fill();
        x.strokeStyle = '#0009';
        x.lineWidth = 0.4;
        x.stroke();
        const lid = x.createLinearGradient(L, T1 - 3, r, T1 + 3);
        lid.addColorStop(0, '#2b2b2b');
        lid.addColorStop(0.5, '#a8a8a8');
        lid.addColorStop(1, '#3a3a3a');
        x.fillStyle = lid;
        x.beginPath();
        x.ellipse(m, T1 + 0.1, hw - 2, ry - 0.9, 0, 0, 7);
        x.fill();
        x.strokeStyle = '#0007';
        x.stroke();
        x.fillStyle = '#0a0a0a99';
        x.beginPath();
        x.ellipse(m, T1 + 0.4, hw - 5.5, ry - 2, 0, 0, 7);
        x.fill();
        x.lineWidth = 1;
        x.strokeStyle = g;
        x.beginPath();
        x.ellipse(m, B1 - 0.2, hw + 0.2, ry, 0, 0.05, Math.PI - 0.05);
        x.stroke();
      });
    if (q.L.length) {
      x.save();
      x.translate(82, H / k / 2);
      x.scale(164 / 64, 164 / 64);
      for (const l of q.L) putLayer(x, { ...l, over: true }, W, null);
      x.restore();
    }
    return c;
  }
  /* the library: names, saving and opening */
  let mineRev = 0;
  function putMine(p, id) {
    p.id = id;
    const t = (TX[id] ??= { id, group: 'My paints', img: id, c: ['#ffffff', '#ffffff', '#ffffff', '#ffffff'] });
    t.name = p.name || 'My new paint';
    t.my = p;
    t.rev = ++mineRev;
    t.pic = tileOfMine(p);
    t.px = t.pic.width;
    t.py = t.pic.height;
    if (id !== DRAFT) {
      const c = mk(480, 304),
        x = c.getContext('2d'),
        k = Math.max(480 / t.px, 304 / t.py);
      x.imageSmoothingQuality = 'high';
      x.drawImage(t.pic, 240 - (t.px * k) / 2, 152 - (t.py * k) / 2, t.px * k, t.py * k);
      GF[id] = c.toDataURL('image/jpeg', 0.9);
      delete gPics[id];
    }
    return t;
  }
  function shelve() {
    for (let i = TEX2.length - 1; i >= 0; i--) if (isMine(TEX2[i].id)) TEX2.splice(i, 1);
    TEX2.push(...MKS.list.map((p) => TX[p.id]));
    if (E('pnKind').options.length > 1) {
      const k = E('pnKind').value;
      E('pnKind').replaceChildren(new Option('All kinds', ''), ...allPaints().map(([g]) => new Option(g, g)));
      E('pnKind').value = [...E('pnKind').options].some((o) => o.value === k) ? k : '';
    }
    E('pnList').replaceChildren();
  }
  const wearQuiet = (id) => {
    garage.paint = id;
    if (M.tank && B0.paint !== id) {
      B0.paint = id;
      gWas = JSON.stringify(B0);
    }
    wearNow();
    paint3();
  };
  function draftOn() {
    return MKS?.open && MKS.draft && page === 'paints';
  }
  const newMineName = () => {
    let i = 1;
    const n = () => `${tr('My paint')} ${i}`;
    while (MKS.list.some((p) => p.name === n())) i++;
    return n();
  };
  let mU = [],
    mR = [],
    mWas = '',
    mTimer = 0;
  const mSnap = () => {
      clearTimeout(mTimer);
      mTimer = 0;
      if (!MKS.draft) return;
      const n = JSON.stringify(MKS.draft);
      if (n === mWas) return;
      mU.push(mWas);
      if (mU.length > 80) mU.shift();
      mR = [];
      mWas = n;
      barMine();
      studio.keep();
    },
    barMine = () => {
      if (!draftOn()) return;
      E('gUndo').disabled = !mU.length && !mTimer;
      E('gRedo').disabled = !mR.length;
    };
  function backMine(a, b) {
    mSnap();
    if (!a.length) return;
    b.push(mWas);
    mWas = a.pop();
    MKS.draft = JSON.parse(mWas);
    touchMine(true);
    clearTimeout(mTimer);
    mTimer = 0;
    drawMaker();
    barMine();
    studio.keep();
  }
  const lite = () => ['theme', 'obj', 'trees', 'card'].includes(MKS.tab);
  function touchMine(quiet) {
    putMine(MKS.draft, DRAFT);
    paint3();
    cardSoon();
    if (!quiet) {
      clearTimeout(mTimer);
      mTimer = setTimeout(() => {
        if (live) {
          live = false;
          touchMine(true);
        }
        mSnap();
      }, 350);
    }
  }
  const mSet = (f, ui = true) => {
    live = false;
    f(MKS.draft);
    touchMine(true);
    mSnap();
    if (ui) drawMaker();
  };
  async function openMaker(from, id = null, tab = 'theme') {
    // from: a paint to start with, id: the saved paint it replaces
    const p = tidyMine(copy(from ?? { ...MY0(), name: '' }));
    await Promise.all([ready(usedIn(JSON.stringify(p))), treesReady()]);
    if (!MKS.open) MKS.from = isMine(garage.paint) && garage.paint === DRAFT ? 'g-green' : garage.paint;
    Object.assign(MKS, { draft: p, open: true, id, tab, layer: null, obj: null });
    mU = [];
    mR = [];
    putMine(p, DRAFT);
    mWas = JSON.stringify(p);
    wearQuiet(DRAFT);
    drawMaker();
    gUI();
    E('mk').scrollTop = 0;
    studio.keep();
  }
  function closeMaker(wear) {
    clearTimeout(mTimer);
    mTimer = 0;
    Object.assign(MKS, { open: false, draft: null, id: null });
    shelve();
    wearQuiet(wear ?? (TX[MKS.from] ? MKS.from : 'g-green'));
    drawMaker();
    bar();
    studio.keep();
  }
  function saveMine() {
    live = false;
    mSnap();
    const p = copy(MKS.draft);
    p.name = p.name.trim() || newMineName();
    const same = MKS.list.find((q) => q.name.toLowerCase() === p.name.toLowerCase() && q.id !== MKS.id);
    if (same) {
      let i = 2;
      while (MKS.list.some((q) => q.name.toLowerCase() === `${p.name} ${i}`.toLowerCase())) i++;
      p.name = `${p.name} ${i}`;
    }
    const id = MKS.id ?? 'my-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      i = MKS.list.findIndex((q) => q.id === id);
    p.id = id;
    putMine(p, id);
    if (i < 0) MKS.list.unshift(p);
    else MKS.list[i] = p;
    closeMaker(id);
    E('pn').scrollTop = 0;
    E('pnMsg').textContent = same
      ? `Saved as “${p.name}”, because that name was taken.`
      : `Saved “${p.name}”. You find it under My paints.`;
  }
  function dropMine(id) {
    MKS.list = MKS.list.filter((p) => p.id !== id);
    shelve();
    if (garage.paint === id) wearQuiet('g-green');
    else wearNow();
    studio.keep();
    E('pnMsg').textContent = 'Paint deleted.';
  }
  const plainName = (t) =>
    tr(t)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^\w (),'&-]+/g, ' ')
      .trim() || 'my-paint';
  const b64 = (a) => {
    const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    let s = '';
    for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
    return btoa(s);
  };
  const packMine = (p) => {
    const { id, ...o } = p,
      j = JSON.stringify(o);
    return {
      app: 'event-box-paint',
      v: 1,
      paint: o,
      meshes: Object.fromEntries(
        Object.entries(MESH)
          .filter(([k]) => j.includes(`"${k}"`))
          .map(([k, a]) => [k, b64(a)]),
      ),
      pics: Object.fromEntries(
        Object.entries(PIX)
          .filter(([k]) => j.includes(`"${k}"`))
          .map(([k, c]) => [k, c.toDataURL('image/webp', 0.93)]),
      ),
    };
  };
  async function readMine(f) {
    try {
      const d = JSON.parse(await f.text());
      if (d?.app !== 'event-box-paint') throw 0;
      let j = JSON.stringify(d.paint);
      for (const [k, u] of Object.entries(d.pics ?? {})) {
        if (!/^data:image\/(png|jpeg|webp);/.test(u) || !/^[\w-]+$/.test(k)) throw 0;
        j = j.replaceAll(`"${k}"`, `"${await keepPic(u)}"`);
      }
      for (const [k, a] of Object.entries(d.meshes ?? {})) {
        if (!/^\w+$/.test(k)) throw 0;
        const v = new Float32Array(Uint8Array.from(atob(a), (c) => c.charCodeAt(0)).buffer);
        if (v.length % 24) throw 0;
        j = j.replaceAll(`"${k}"`, `"${keepMesh(v)}"`);
      }
      await openMaker(JSON.parse(j));
      mkSay('Paint opened. Give it a name and save it.');
    } catch (e) {
      console.warn(e);
      (MKS.open
        ? mkSay
        : (t) => {
            E('pnMsg').textContent = t;
          })('That file is not a paint from this page.');
    }
  }
  /* the panel */
  const mkSay = (t) => {
    const m = E('mkMsg');
    if (m) m.textContent = t;
  };
  let cardTimer = 0,
    treeTimer = 0;
  const cardSoon = () => {
    clearTimeout(cardTimer);
    if (draftOn() && MKS.tab === 'trees') {
      clearTimeout(treeTimer);
      treeTimer = setTimeout(() => {
        for (const c of E('mk').querySelectorAll('canvas[data-tree]')) {
          const t = MKS.draft?.TR[c.dataset.tree],
            x = c.getContext('2d');
          x.clearRect(0, 0, 200, 180);
          if (t?.m === 'none' || !treeBase[c.dataset.tree]) continue;
          const z = treePic(c.dataset.tree, t),
            k = Math.min(190 / z.width, 170 / z.height);
          x.drawImage(z, 100 - (z.width * k) / 2, 176 - z.height * k, z.width * k, z.height * k);
        }
      }, 60);
    }
    const c = E('mkCard');
    if (c && MKS.draft)
      cardTimer = setTimeout(
        () => {
          if (!MKS.draft || !c.isConnected) return;
          const n = garageCard(MKS.draft, 656);
          c.width = n.width;
          c.height = n.height;
          c.getContext('2d').drawImage(n, 0, 0);
        },
        live ? 120 : 20,
      );
  };
  function drawMaker() {
    const box = E('mk'),
      on = MKS.open && !!MKS.draft;
    E('pn').classList.toggle('make', on);
    box.hidden = !on;
    if (!on) {
      box.replaceChildren();
      return wearNow();
    }
    const p = MKS.draft,
      act = document.activeElement,
      key = box.contains(act) ? act.ariaLabel || act.textContent : null,
      y = E('pn').scrollTop;
    const s = (n, o, k, a, b, u = '', st = 1) => {
      const out = el('output', { textContent: Math.round(o[k]) + u }),
        i = el('input', {
          type: 'range',
          min: a,
          max: b,
          step: st,
          value: o[k],
          ariaLabel: n,
          oninput: () => {
            o[k] = +i.value;
            out.textContent = i.value + u;
            if (lite()) return touchLite();
            live = true;
            touchMine();
          },
          onchange: () => {
            if (!lite()) {
              live = false;
              touchMine(true);
            }
            mSnap();
          },
        });
      return row(n, i, out);
    };
    const color = (n, o, k) =>
        el('input', {
          type: 'color',
          value: o[k],
          ariaLabel: n,
          title: n,
          oninput: (e) => {
            o[k] = e.target.value;
            if (lite()) return touchLite();
            live = true;
            touchMine();
          },
          onchange: () => {
            if (!lite()) {
              live = false;
              touchMine(true);
            }
            mSnap();
          },
        }),
      check = (n, o, k) =>
        el(
          'label',
          { className: 'check' },
          el('input', {
            type: 'checkbox',
            checked: o[k],
            ariaLabel: n,
            onchange: (e) =>
              mSet(() => {
                o[k] = e.target.checked;
              }),
          }),
          n,
        ),
      pick = (o, now, f) => segs(o, now, (v) => mSet(() => f(v)));
    const material = (m, title) => {
      const set = async (t) => {
        await ready([t]);
        mSet(() => {
          m.t = t;
        });
      };
      return [
        el(
          'div',
          { className: 'pick mats', role: 'group', ariaLabel: title },
          ...Object.entries(MATS)
            .filter(([t]) => t === 'plate' || TX[t])
            .map(([t, n]) => {
              const c = mk(120, 76),
                x = c.getContext('2d'),
                i = matOf({ ...mat0(), t }),
                q = x.createPattern(i, 'repeat');
              q.setTransform(new DOMMatrix().scale(150 / i.width));
              x.fillStyle = q;
              x.fillRect(0, 0, 120, 76);
              const b = btn(n, () => set(t));
              b.prepend(c);
              b.setAttribute('aria-pressed', m.t === t);
              return b;
            }),
        ),
        btns(
          btn(m.t === 'img' ? 'Change the picture' : 'Use my own picture', () =>
            askPic(async (f) => {
              const id = await keepPic(f);
              mSet(() => {
                m.t = 'img';
                m.img = id;
              });
            }),
          ),
        ),
        el(
          'details',
          {
            open: MKS.more === title,
            ontoggle: (e) => {
              if (e.target.open) {
                if (MKS.more !== title) {
                  MKS.more = title;
                  drawMaker();
                }
              } else if (MKS.more === title) MKS.more = '';
            },
          },
          el('summary', { textContent: 'All other textures' }),
          ...(MKS.more === title ? shelfOf(m.t, set) : []),
        ),
        row('Colour over it', color('Colour over it', m, 'col')),
        s('Colour strength', m, 'tint', 0, 100, '%'),
        s('Texture size', m, 'sc', 20, 300, '%'),
      ];
    };
    const place3 = (o, w) =>
      el(
        'details',
        {
          open: MKS.pin === w,
          ontoggle: (e) => {
            if (e.target.open) MKS.pin = w;
            else if (MKS.pin === w) MKS.pin = 0;
          },
        },
        el('summary', { textContent: w === 'can' ? 'Move the can' : 'Move the brush' }),
        s('Size', o, 'k', 20, 250, '%'),
        s('Turn', o, 'r', -180, 180, '°'),
        s('Left / right', o, 'x', -150, 150),
        s('Up / down', o, 'y', -100, 100),
      );
    const layersOf = (title, list) => {
      const l = list.find((q) => q.id === MKS.layer),
        add = (q) =>
          mSet(() => {
            q.over = true;
            list.push(q);
            MKS.layer = q.id;
          });
      return sec(
        title,
        btns(
          btn('Text', () => {
            const t = newLayer('text', { name: 'Text', text: 'TANKI', font: 0, gap: 0, bend: 0, c: '#ffffff', line: 1, h: 15, fh: 15 });
            fitText(t);
            add(t);
          }),
          btn('Picture', () =>
            askPic(async (f) => {
              const id = await keepPic(f),
                i = PIX[id],
                k = 34 / Math.max(i.width, i.height);
              add(newLayer('pic', { name: 'Picture', img: id, w: i.width * k, h: i.height * k, cutout: '' }));
            }),
          ),
          ...[
            ['shape', 'Shapes'],
            ['icon', 'Icons'],
          ].map(([k, n]) => {
            const b = btn(
              n,
              () => {
                MKS.add = MKS.add === k ? '' : k;
                drawMaker();
              },
              { className: 'tog' },
            );
            b.setAttribute('aria-pressed', MKS.add === k);
            return b;
          }),
        ),
        MKS.add === 'shape' &&
          el(
            'div',
            { className: 'pick six' },
            Object.entries(SHAPES).map(([k, [n, f]]) =>
              el(
                'button',
                { title: n, ariaLabel: n, onclick: () => add(newLayer('shape', { name: n, sh2: k, c: '#ffffff' })) },
                tiny((x) => {
                  x.fillStyle = '#23513b';
                  x.fill(f(), 'evenodd');
                }),
              ),
            ),
          ),
        MKS.add === 'icon' &&
          el(
            'div',
            { className: 'pick six' },
            PICS.map((k) =>
              el(
                'button',
                {
                  title: iconName(k),
                  ariaLabel: iconName(k),
                  onclick: () => add(newLayer('icon', { name: iconName(k), ic: k, c: '#ffb400', w: 30, h: 30 })),
                },
                tiny((x) => ICON[k](x, '#ffb400')),
              ),
            ),
          ),
        ...[...list].reverse().map((q) => {
          const b = btn(q.k === 'text' ? `“${q.text}”` : q.name, () => {
              MKS.layer = MKS.layer === q.id ? null : q.id;
              drawMaker();
            }),
            i = list.indexOf(q);
          b.setAttribute('aria-pressed', q === l);
          return el(
            'div',
            { className: 'lay' },
            b,
            btn(
              '↑',
              () =>
                mSet(() => {
                  [list[i], list[i + 1]] = [list[i + 1], list[i]];
                }),
              { ariaLabel: 'Move up', title: 'Move up', disabled: i === list.length - 1 },
            ),
            btn(
              '✕',
              () =>
                mSet(() => {
                  list.splice(i, 1);
                }),
              { title: 'Delete', ariaLabel: 'Delete ' + q.name },
            ),
          );
        }),
        l && [
          l.k === 'text' &&
            row(
              'Text',
              el('input', {
                type: 'text',
                maxLength: 24,
                value: l.text,
                ariaLabel: 'Text',
                oninput: (e) => {
                  const v = e.target.value;
                  if (!v) return;
                  l.text = v;
                  fitText(l);
                  lite() ? touchLite() : touchMine();
                },
              }),
            ),
          l.k === 'text' &&
            row(
              'Font',
              el(
                'select',
                {
                  ariaLabel: 'Font',
                  onchange: (e) =>
                    mSet(() => {
                      l.font = +e.target.value;
                      fitText(l);
                    }),
                },
                FNT.map(([n], i) => new Option(n, i, false, i === l.font)),
              ),
            ),
          l.k !== 'pic' && row('Colour', color('Colour of this layer', l, 'c')),
          (() => {
            const o = {
              get z() {
                return Math.round(Math.max(l.w, l.h));
              },
              set z(v) {
                const k = v / Math.max(l.w, l.h);
                l.w *= k;
                l.h *= k;
              },
            };
            return s('Size of this layer', o, 'z', 4, 90);
          })(),
          s('Turn this layer', l, 'rot', -180, 180, '°'),
          s('Left / right of this layer', l, 'x', -32, 32),
          s('Up / down of this layer', l, 'y', -32, 32),
          s('Strength', l, 'op', 5, 100, '%'),
        ],
      );
    };
    const T3 = {
      paint: () => [
        sec(
          'What to paint with',
          segs({ img: 'My picture', col: 'One colour', tex: 'Ready pattern' }, p.base, (v) =>
            v === 'img' && !PIX[p.img]
              ? upload()
              : mSet(() => {
                  p.base = v;
                }),
          ),
          p.base === 'img'
            ? btns(btn('Change the picture', upload))
            : p.base === 'col'
              ? row('Colour', color('Colour', p, 'col'))
              : shelfOf(p.tx, async (t) => {
                  await ready([t]);
                  mSet(() => {
                    p.tx = t;
                  });
                }),
        ),
        layersOf('Add to the paint', p.L),
        sec(
          'How it lies on the tank',
          pick({ tile: 'Repeats like a game paint', wrap: 'One big picture' }, p.lie, (v) => {
            p.lie = v;
          }),
          s('Size', p, 'sc', 10, 400, '%'),
          s('Turn', p, 'rot', -180, 180, '°'),
          s('Left / right', p, 'ox', -100, 100),
          s('Up / down', p, 'oy', -100, 100),
          check('Mirror it, so no edges show', p, 'mir'),
        ),
        sec('Colours', s('Brightness', p, 'b', -80, 80), s('Colour power', p, 's', 0, 250, '%'), s('Contrast', p, 'c', 40, 200, '%')),
      ],
      frame: () => [
        sec(
          'Metal frame around the paint',
          check('Show the metal frame', p.fr, 'on'),
          p.fr.on && [
            s('Width', p.fr, 'w', 1, 20, '', 0.5),
            s('Raised look', p.fr, 'up', 0, 100, '%'),
            check('Rivets', p.fr, 'riv'),
            p.fr.riv && [s('Rivet size', p.fr, 'rz', 30, 250, '%'), s('Space between rivets', p.fr, 'rd', 12, 90)],
          ],
        ),
        (p.fr.on || p.fit.on) && sec('What the frame is made of', ...material(p.fr.m, 'Frame material')),
      ],
      metal: () => [
        sec(
          'Metal parts of the tank',
          note('These are the grey pieces that every tank has on top of its paint.'),
          pick({ keep: 'Keep', none: 'Remove', new: 'Replace' }, p.me.m, (v) => {
            p.me.m = v;
          }),
          p.me.m === 'none' && note('Your paint now covers the whole tank.'),
          p.me.m === 'new' && s('Strength', p.me, 'k', 0, 100, '%'),
        ),
        p.me.m === 'new' && sec('Replace them with', ...material(p.me.m2, 'New metal')),
      ],
      look: () => [
        sec(
          'Fitted look',
          note('Shadows, panel lines and wear make the paint look like a part of the tank. Turn it off for a clean, flat paint.'),
          check('Fitted look', p.fit, 'on'),
          p.fit.on && [
            s('Shadows and panel lines', p.fit, 'sh', 0, 100, '%'),
            s('Worn paint', p.fit, 'wear', 0, 100, '%'),
            s('Rough surface', p.fit, 'grain', 0, 100, '%'),
          ],
        ),
      ],
      card: () => [
        sec(
          'Garage card',
          note('The small picture of your paint, like the ones in the garage of the game.'),
          el('canvas', { id: 'mkCard', width: 656, height: 420, role: 'img', ariaLabel: 'Garage card' }),
          note('Drag the can, the brush and your own pictures to move them.'),
          row(
            'Paint can',
            el(
              'select',
              {
                ariaLabel: 'Paint can',
                onchange: (e) =>
                  mSet(() => {
                    p.card.can = e.target.value;
                  }),
              },
              [
                ['metal', 'Metal'],
                ['label', 'With my paint on it'],
                ['none', 'Remove'],
              ].map(([v, n]) => new Option(n, v, false, v === p.card.can)),
            ),
          ),
          p.card.can === 'none'
            ? el(
                'button',
                {
                  id: 'mkSpot',
                  onclick: () =>
                    askPic(async (f) => {
                      const id = await keepPic(f),
                        i = PIX[id],
                        k = 19 / Math.max(i.width, i.height),
                        q = newLayer('pic', {
                          name: 'Picture',
                          img: id,
                          w: i.width * k,
                          h: i.height * k,
                          x: -11.9,
                          y: 6.8,
                          cutout: '',
                          sh: 45,
                          over: true,
                        }),
                        old = p.card.L.find((l) => l.id === MKS.spot);
                      if (old)
                        return mSet(() => {
                          old.img = id;
                          old.w = q.w;
                          old.h = q.h;
                        });
                      MKS.spot = MKS.layer = q.id;
                      mSet(() => p.card.L.push(q));
                    }),
                },
                'Put my picture where the can was',
              )
            : place3(p.card.ct, 'can'),
          check('Brush', p.card, 'brush'),
          p.card.brush && [row('Handle colour', color('Handle colour', p.card, 'wood')), place3(p.card.bt, 'brush')],
          check('Rivets on the plate', p.card, 'riv'),
          s('Paint on the plate', p.card, 'cover', 0, 100, '%'),
          s('Metal edge', p.card, 'edge', 0, 14),
          row(
            'Background',
            el(
              'select',
              {
                ariaLabel: 'Background',
                onchange: (e) =>
                  mSet(() => {
                    p.card.bg = e.target.value;
                  }),
              },
              [
                ['none', 'See-through'],
                ['light', 'Light'],
                ['dark', 'Dark'],
              ].map(([v, n]) => new Option(n, v, false, v === p.card.bg)),
            ),
          ),
          btns(btn('Save this card', () => garageCard(p).toBlob((b) => save(b, plainName(p.name || 'my-paint') + '-card.png')))),
        ),
        layersOf('Add to the card', p.card.L),
        sec('What the plate is made of', ...material(p.card.m, 'Plate material')),
      ],
      theme: () => [
        sec(
          'Themes for events',
          note('A theme changes everything you tick here. After that you can edit every piece on its own.'),
          el(
            'div',
            { className: 'ticks' },
            Object.entries({ paint: 'Paint and metal', obj: '3D objects', trees: 'Trees', card: 'Garage card' }).map(([k, n]) =>
              el(
                'label',
                { className: 'check' },
                el('input', {
                  type: 'checkbox',
                  checked: MKS.use[k],
                  ariaLabel: n,
                  onchange: (e) => {
                    MKS.use[k] = e.target.checked;
                  },
                }),
                n,
              ),
            ),
          ),
          el(
            'div',
            { className: 'pick themes' },
            Object.entries(THEMES).map(([k, [n, a, b, m]]) => {
              const q = btn(n, async () => {
                  const d = themeDesign(k);
                  await ready(usedIn(JSON.stringify(d)));
                  useParts(d, MKS.use);
                  if (!p.name || Object.values(THEMES).some((q) => p.name === q[0] || p.name === tr(q[0]))) {
                    MKS.draft.name = tr(n);
                    touchMine(true);
                    mSnap();
                    drawMaker();
                  }
                  mkSay('Theme is on your tank. Change anything you like.');
                }),
                c = mk(240, 150),
                x = c.getContext('2d'),
                g = x.createLinearGradient(0, 0, 240, 150);
              g.addColorStop(0.5, a);
              g.addColorStop(0.5, b);
              x.fillStyle = g;
              x.fillRect(0, 0, 240, 150);
              const i = objPic(P3D(m));
              if (i) {
                x.shadowColor = '#0009';
                x.shadowBlur = 14;
                x.drawImage(i, 50, 5, 140, 140);
              }
              q.prepend(c);
              return q;
            }),
          ),
        ),
        sec(
          'Start from my own designs',
          MKS.list.length
            ? el(
                'div',
                { className: 'btns' },
                MKS.list.map((q) => btn(q.name, () => useParts(q, MKS.use), { translate: false })),
              )
            : note('Every design you save can be used here as a theme.'),
        ),
        sec(
          '',
          btns(
            btn(
              'Remove all 3D objects',
              () =>
                mSet(() => {
                  p.D = [];
                }),
              { disabled: !p.D.length },
            ),
            btn(
              'Normal trees',
              () =>
                mSet(() => {
                  p.TR = {};
                }),
              { disabled: !Object.keys(p.TR).length },
            ),
          ),
        ),
      ],
      obj: () => {
        const o = objNow(),
          G = o && modelOf(o.s, o.d, p);
        if (o) settle(o);
        const src = (s, n) => {
            const b = btn(n, () =>
                MKS.swap && objNow()
                  ? mSet(() => {
                      const q = objNow();
                      Object.assign(q, { s, name: nameOf3(s), c: {}, m: OBJ0().m });
                      MKS.swap = false;
                    })
                  : addObj(thing(s, ...freeSpot(), { sc: 90 })),
              ),
              c = objPic(s);
            b.prepend(c ? again(c) : mk(8));
            return b;
          },
          k = MKS.shelf,
          L =
            k === 'Shapes and icons'
              ? [...Object.keys(SHAPES).map((s) => ({ k: 'shape', s })), ...PICS.map((s) => ({ k: 'icon', s }))]
              : k === 'Trees of the map'
                ? Object.keys(TREES).map((i) => ({ k: 'tree', i: +i }))
                : k === 'Boxes and game items'
                  ? [...KEYS.map((b) => ({ k: 'box', b })), ...Object.keys(GAME.i).map((n) => ({ k: 'item', n, v: 0 }))]
                  : Object.keys(PROPS)
                      .filter((m) => PROPS[m][1] === k)
                      .map(P3D);
        const num = (n, key, a, b, u = '') => s(n, o, key, a, b, u);
        return [
          sec(
            'Objects on the tank',
            note('Drag an object in the 3D view to move it over the tank. Drag next to it to turn the view.'),
            p.D.length
              ? [...p.D].reverse().map((q) => {
                  const b = btn(
                    q.name,
                    () => {
                      MKS.obj = MKS.obj === q.id ? null : q.id;
                      MKS.swap = false;
                      drawMaker();
                      draw3();
                    },
                    { translate: !['text', 'glb'].includes(q.s.k) },
                  );
                  b.setAttribute('aria-pressed', q === o);
                  return el(
                    'div',
                    { className: 'lay' },
                    b,
                    btn(
                      q.hide ? 'Show' : 'Hide',
                      () =>
                        mSet(() => {
                          q.hide = !q.hide;
                        }),
                      { ariaLabel: `${q.hide ? 'Show' : 'Hide'} ${q.name}` },
                    ),
                    btn(
                      '✕',
                      () => {
                        if (o === q) MKS.obj = null;
                        mSet(() => {
                          p.D = p.D.filter((z) => z !== q);
                        });
                      },
                      { title: 'Delete', ariaLabel: 'Delete ' + q.name },
                    ),
                  );
                })
              : note('No objects yet. Add one below.'),
          ),
          o &&
            sec(
              'Chosen object',
              row(
                'Name',
                el('input', {
                  type: 'text',
                  maxLength: 40,
                  value: o.name,
                  ariaLabel: 'Name of the object',
                  oninput: (e) => {
                    o.name = e.target.value || nameOf3(o.s);
                    touchLite();
                  },
                }),
              ),
              o.s.k === 'text' && [
                row(
                  'Text',
                  el('input', {
                    type: 'text',
                    maxLength: 24,
                    value: o.s.t,
                    ariaLabel: '3D text',
                    oninput: (e) => {
                      if (!e.target.value.trim()) return;
                      if (o.name === o.s.t) o.name = e.target.value;
                      o.s.t = e.target.value;
                      touchLite();
                    },
                  }),
                ),
                row(
                  'Font',
                  el(
                    'select',
                    {
                      ariaLabel: 'Font',
                      onchange: (e) =>
                        mSet(() => {
                          o.s.f = +e.target.value;
                        }),
                    },
                    FNT.map(([n], i) => new Option(n, i, false, i === o.s.f)),
                  ),
                ),
              ],
              num('Object size', 'sc', 5, 400, '%'),
              num('Turn left / right', 'ry', -180, 180, '°'),
              num('Lean forward / back', 'rx', -180, 180, '°'),
              num('Lean to the side', 'rz', -180, 180, '°'),
              num('Move left / right', 'x', -300, 300),
              num('Move forward / back', 'z', -400, 400),
              num('Move up / down', 'y', -150, 350),
              ['text', 'shape', 'icon', 'pic'].includes(o.s.k) && num('Thickness', 'd', 1, 60),
              el(
                'details',
                {
                  open: MKS.wide,
                  ontoggle: (e) => {
                    MKS.wide = e.target.open;
                  },
                },
                el('summary', { textContent: 'Stretch' }),
                num('Width of the object', 'sx', -300, 300, '%'),
                num('Height of the object', 'sy', 10, 300, '%'),
                num('Depth of the object', 'sz', 10, 300, '%'),
              ),
              row(
                'Sits on',
                segs({ t: 'Turret', h: 'Hull' }, o.on, (v) =>
                  mSet(() => {
                    const m = mountOf({ g: geoOf(geoFor('h')) }),
                      k = v === o.on ? 0 : v === 'h' ? 1 : -1;
                    o.x += m[0] * k;
                    o.y += m[1] * k;
                    o.z += m[2] * k;
                    o.on = v;
                    o.at = geoFor(v);
                  }),
                ),
              ),
              btns(
                btn('Copy', () => twinObj()),
                btn('Copy to the other side', () => twinObj(1)),
                btn('Put on the surface', () =>
                  mSet(() => {
                    const y = topAt(geoFor(o.on), o.x, o.z);
                    if (y !== null) o.y = r1(y);
                  }),
                ),
                btn(
                  'Replace',
                  () => {
                    MKS.swap = !MKS.swap;
                    drawMaker();
                  },
                  { ariaPressed: String(!!MKS.swap), className: 'tog' },
                ),
                btn(o.lock ? 'Unlock' : 'Lock', () =>
                  mSet(() => {
                    o.lock = !o.lock;
                  }),
                ),
                o.s.k === 'glb' &&
                  new Set(o.s.p.map((q) => q.o || q.n)).size > 1 &&
                  btn('Split into parts', () =>
                    mSet((q) => {
                      q.D.splice(q.D.indexOf(o), 1, ...split3(o));
                      MKS.obj = null;
                    }),
                  ),
                btn('Delete', dropObj),
              ),
              MKS.swap && note('Now click another object below. It takes this place.'),
            ),
          o &&
            G &&
            sec(
              'Colours of this object',
              o.m.t === 'own' &&
                G.slice(0, 24).map((g, i) =>
                  row(
                    g.n,
                    el('input', {
                      type: 'color',
                      value: o.c[i] ?? g.c,
                      ariaLabel: 'Colour: ' + g.n,
                      oninput: (e) => {
                        o.c[i] = e.target.value;
                        touchLite();
                      },
                      onchange: mSnap,
                    }),
                  ),
                ),
              Object.keys(o.c).length > 0 &&
                btns(
                  btn('First colours again', () =>
                    mSet(() => {
                      o.c = {};
                    }),
                  ),
                ),
              el(
                'details',
                {
                  open: MKS.more3,
                  ontoggle: (e) => {
                    if (e.target.open !== !!MKS.more3) {
                      MKS.more3 = e.target.open;
                      drawMaker();
                    }
                  },
                },
                el('summary', { textContent: 'Cover it with a material' }),
                ...(MKS.more3
                  ? [
                      o.m.t !== 'own' &&
                        btns(
                          btn('Remove the material', () =>
                            mSet(() => {
                              o.m.t = 'own';
                            }),
                          ),
                        ),
                      ...material(o.m, 'Object material'),
                    ]
                  : []),
              ),
            ),
          sec(
            MKS.swap ? 'Choose the new object' : 'Add an object',
            btns(
              btn('3D text', () => addObj(thing(T3D('TANKI'), ...freeSpot()))),
              btn('My picture in 3D', () =>
                askPic(async (f) => {
                  const i = await keepPic(f);
                  addObj(thing({ k: 'pic', i }, ...freeSpot(), { d: 4 }));
                }),
              ),
            ),
            row(
              'Kind',
              el(
                'select',
                {
                  ariaLabel: 'Kind of object',
                  onchange: (e) => {
                    MKS.shelf = e.target.value;
                    drawMaker();
                  },
                },
                SHELF3.map((n) => new Option(n, n, false, n === k)),
              ),
            ),
            el(
              'div',
              { className: 'pick props' },
              L.map((q) => src(q, nameOf3(q))),
            ),
          ),
          sec(
            'Blender and 3D files',
            note(
              'Download your tank, open it in Blender, change or add things, export it as glTF Binary (.glb) and open that file here. The tank’s own shape stays as it is.',
            ),
            btns(
              btn('Download for Blender', async () => {
                try {
                  mkSay('Making the files…');
                  save(await tankGlb(p), plainName(p.name || 'my-tank') + '.glb');
                  mkSay('Saved. In Blender: File, Import, glTF 2.0.');
                } catch (e) {
                  console.error(e);
                  mkSay('The download did not work. Try again.');
                }
              }),
              btn('Open a 3D file', () => E('mk3d').click()),
            ),
          ),
        ];
      },
      trees: () => {
        const i = MKS.tree,
          q = (p.TR[i] ??= TREE0());
        return [
          sec(
            'Trees and bushes',
            note('These stand on the battle map. Your changes show in the battle and in the final picture.'),
            el(
              'div',
              { className: 'pick three' },
              Object.entries(TREES).map(([k, n]) => {
                const c = mk(200, 180),
                  x = c.getContext('2d'),
                  t = p.TR[k],
                  b = btn(n, () => {
                    MKS.tree = k;
                    MKS.layer = null;
                    drawMaker();
                  });
                c.dataset.tree = k;
                if (t?.m !== 'none' && treeBase[k]) {
                  const z = treePic(k, t),
                    s2 = Math.min(190 / z.width, 170 / z.height);
                  x.drawImage(z, 100 - (z.width * s2) / 2, 176 - z.height * s2, z.width * s2, z.height * s2);
                }
                b.prepend(c);
                b.setAttribute('aria-pressed', k === String(i));
                return b;
              }),
            ),
          ),
          sec(
            'Change this one',
            segs({ keep: 'Keep', pic: 'My picture', none: 'Remove' }, q.m, (v) => {
              const up = () =>
                askPic(async (f) => {
                  const id = await keepPic(f);
                  mSet(() => {
                    q.m = 'pic';
                    q.img = id;
                  });
                });
              if (v === 'pic' && !PIX[q.img]) return up();
              mSet(() => {
                q.m = v;
              });
            }),
            q.m === 'pic' &&
              btns(
                btn('Change the picture', () =>
                  askPic(async (f) => {
                    const id = await keepPic(f);
                    mSet(() => {
                      q.img = id;
                    });
                  }),
                ),
              ),
            q.m !== 'none' && [
              s('Size in the battle', q, 'sz', 30, 250, '%'),
              row('Colour of the leaves', color('Colour of the leaves', q, 'col')),
              s('Colour strength', q, 'tint', 0, 100, '%'),
              s('Brightness', q, 'b', -80, 80),
              s('Colour power', q, 's', 0, 250, '%'),
              s('Contrast', q, 'c', 40, 200, '%'),
            ],
            btns(
              btn('Same for all three', () =>
                mSet(() => {
                  for (const k of Object.keys(TREES)) p.TR[k] = copy(q);
                }),
              ),
              btn('Normal again', () =>
                mSet(() => {
                  p.TR[i] = TREE0();
                }),
              ),
            ),
          ),
          q.m !== 'none' &&
            sec(
              'Decorate',
              s('Snow', q, 'snow', 0, 100, '%'),
              s('Coloured lights', q, 'lights', 0, 100, '%'),
              s('Flowers or confetti', q, 'dots', 0, 100, '%'),
              row('Flower colour', color('Flower colour', q, 'dotc')),
            ),
          q.m !== 'none' && layersOf('Hang on the tree', q.L),
        ];
      },
    };
    const name = el('input', {
      type: 'text',
      id: 'mkName',
      maxLength: 40,
      value: p.name,
      placeholder: newMineName(),
      ariaLabel: 'Name of the paint',
      oninput: (e) => {
        p.name = e.target.value;
        TX[DRAFT].name = p.name || 'My new paint';
        wearNow();
        clearTimeout(mTimer);
        mTimer = setTimeout(mSnap, 400);
      },
      onkeydown: (e) => {
        if (e.key === 'Enter') saveMine();
      },
    });
    const up =
      p.base === 'img' && PIX[p.img]
        ? null
        : el(
            'button',
            { id: 'mkDrop', onclick: upload },
            el('b', { textContent: 'Upload a picture' }),
            el('span', { textContent: 'Click, drop it here, or paste with Ctrl+V' }),
          );
    box.replaceChildren(
      el(
        'div',
        { id: 'mkTop' },
        el(
          'div',
          { className: 'mkRow' },
          el('label', { htmlFor: 'mkName', textContent: 'Name' }),
          name,
          btn('Save paint', saveMine, { className: 'go' }),
        ),
        el(
          'div',
          { className: 'mkRow' },
          btn('Final picture', showFinal),
          btn('Cancel', () => closeMaker()),
          el('p', { id: 'mkMsg', role: 'status' }),
        ),
        segs(
          { theme: 'Theme', paint: 'Paint', frame: 'Frame', metal: 'Metal', look: 'Look', obj: 'Objects', trees: 'Trees', card: 'Card' },
          MKS.tab,
          (v) => {
            MKS.tab = v;
            MKS.layer = null;
            MKS.pin = 0;
            drawMaker();
            E('pn').scrollTop = 0;
            draw3();
          },
        ),
      ),
      ...[MKS.tab === 'paint' && up, ...T3[MKS.tab]().flat(9)].filter(Boolean),
    );
    E('pn').scrollTop = y;
    if (key)
      [...box.querySelectorAll('button,input,select')].find((q) => (q.ariaLabel || q.textContent) === key)?.focus({ preventScroll: true });
    cardSoon();
    barMine();
    cardHands();
  }
  function cardHands() {
    const c = E('mkCard');
    if (!c) return;
    let d = null;
    const at = (e) => {
      const r = c.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * 164, ((e.clientY - r.top) / r.height) * 105];
    };
    c.onpointerdown = (e) => {
      const [X, Y] = at(e),
        q = MKS.draft.card,
        inside = (cx, cy, w, h, a, k) => {
          const t = (-a * Math.PI) / 180,
            x = (X - cx) / k,
            y = (Y - cy) / k;
          return Math.abs(x * Math.cos(t) - y * Math.sin(t)) < w / 2 && Math.abs(x * Math.sin(t) + y * Math.cos(t)) < h / 2;
        },
        l = [...q.L].reverse().find((l) => !l.hide && inside(82 + l.x * 2.5625, 52.5 + l.y * 2.5625, l.w * 2.5625, l.h * 2.5625, l.rot, 1));
      if (l) d = { o: l, k: 1 / 2.5625, id: l.id };
      else if (q.can !== 'none' && inside(51.5 + q.ct.x, 70 + q.ct.y, 43, 50, q.ct.r, q.ct.k / 100)) d = { o: q.ct, k: 1, pin: 'can' };
      else if (q.brush && inside(103 + q.bt.x, 51 + q.bt.y, 27, 92, q.bt.r + 30, q.bt.k / 100)) d = { o: q.bt, k: 1, pin: 'brush' };
      if (!d) return;
      c.setPointerCapture(e.pointerId);
      d.X = X;
      d.Y = Y;
    };
    c.onpointermove = (e) => {
      if (!d) return;
      const [X, Y] = at(e);
      d.o.x = r1(d.o.x + (X - d.X) * d.k);
      d.o.y = r1(d.o.y + (Y - d.Y) * d.k);
      d.X = X;
      d.Y = Y;
      d.m = 1;
      touchLite();
    };
    c.onpointerup = () => {
      if (!d) return;
      if (d.id) MKS.layer = d.id;
      else MKS.pin = d.pin;
      d = null;
      mSnap();
      drawMaker();
    };
  }
  const useMine = async (u) => {
      const id = await keepPic(u);
      if (!MKS.open) await openMaker();
      mSet((p) => {
        if (!p.img) p.lie = 'wrap';
        p.img = id;
        p.base = 'img';
      });
      mkSay('Your picture is on the tank.');
    },
    upload = () => askPic(useMine);
  /* the final picture: tank, name and garage card on a clean background */
  const FIN = { bg: 'studio', card: true, name: true, back: true, trees: undefined },
    treesOn = (p) => FIN.trees ?? Object.keys(TREES).some((i) => !treeSame(p?.TR[i]));
  let shotR = null;
  function tankShot(w, h, yaw, pitch, z) {
    const o = { ...view3 },
      m = marks,
      r = c3.getBoundingClientRect(),
      max = g3d.getParameter(g3d.MAX_RENDERBUFFER_SIZE);
    shotR = { width: Math.min(w, max), height: Math.min(h, max), left: 0, top: 0 };
    Object.assign(view3, { yaw, pitch, z });
    marks = false;
    draw3();
    const c = mk(w, h),
      cx = c.getContext('2d', { willReadFrequently: true });
    cx.drawImage(c3, 0, 0, w, h);
    const edge = [
      [0, 0, w, 4],
      [0, h - 4, w, 4],
      [0, 0, 4, h],
      [w - 4, 0, 4, h],
    ].some((q) => cx.getImageData(...q).data.some((v, i) => i % 4 === 3 && v > 40));
    shotR = null;
    Object.assign(view3, o);
    marks = m;
    if (edge && z > 0.4) return tankShot(w, h, yaw, pitch, z * 0.82);
    draw3();
    return c;
  }
  const soften = (c, n) => {
    const a = mk(Math.max(2, (c.width / n) | 0), Math.max(2, (c.height / n) | 0)),
      x = a.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(c, 0, 0, a.width, a.height);
    const b = mk(a.width, a.height),
      y = b.getContext('2d');
    y.globalAlpha = 1 / 9;
    y.globalCompositeOperation = 'lighter';
    for (const i of [-1.5, 0, 1.5]) for (const j of [-1.5, 0, 1.5]) y.drawImage(a, i, j);
    return b;
  };
  function finalPicture(id) {
    // 1920 x 1080
    live = false;
    send3();
    const W = 1920,
      H = 1080,
      c = mk(W, H),
      x = c.getContext('2d'),
      p = mineOf(id),
      B2 = {
        studio: ['#f3f5f4', '#b9c2be', '#8f9a95', '#17201c'],
        dark: ['#48525a', '#1b2126', '#0c0f12', '#ffffff'],
        sunset: ['#ffd9a0', '#c8693f', '#4a2330', '#ffffff'],
        blue: ['#cfe6fb', '#5b8fc0', '#1c3a5c', '#ffffff'],
        none: null,
      }[FIN.bg];
    x.imageSmoothingQuality = 'high';
    const ink = B2 ? B2[3] : '#17201c';
    if (B2) {
      const g = x.createRadialGradient(W * 0.47, H * 0.42, 60, W * 0.47, H * 0.5, W * 0.68);
      g.addColorStop(0, B2[0]);
      g.addColorStop(0.55, B2[1]);
      g.addColorStop(1, B2[2]);
      x.fillStyle = g;
      x.fillRect(0, 0, W, H);
      const f = x.createLinearGradient(0, H * 0.62, 0, H);
      f.addColorStop(0, '#0000');
      f.addColorStop(1, '#0005');
      x.fillStyle = f;
      x.fillRect(0, H * 0.62, W, H * 0.38);
    }
    const stand = (t, X, Y, w, h) => {
      const d = t.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, t.width, t.height).data;
      let a = t.width,
        b = 0,
        q = t.height,
        e = 0;
      for (let j = 0; j < t.height; j += 3)
        for (let i = 0; i < t.width; i += 3)
          if (d[(j * t.width + i) * 4 + 3] > 40) {
            a = Math.min(a, i);
            b = Math.max(b, i);
            q = Math.min(q, j);
            e = Math.max(e, j);
          }
      if (b <= a) return;
      const k = Math.min(w / (b - a), h / (e - q)),
        sw = (b - a) * k,
        sh = (e - q) * k,
        L = X + (w - sw) / 2,
        T0 = Y + (h - sh);
      const s = mk(b - a + 160, e - q + 160),
        y = s.getContext('2d');
      y.drawImage(t, 80 - a, 80 - q);
      y.globalCompositeOperation = 'source-in';
      y.fillStyle = '#000';
      y.fillRect(0, 0, s.width, s.height);
      const o = soften(s, 24);
      x.globalAlpha = 0.5;
      x.drawImage(o, L - 80 * k, T0 + sh * 0.3 - 60 * k * 0.7, s.width * k, s.height * k * 0.78);
      x.globalAlpha = 0.4;
      x.drawImage(o, L - 80 * k + sw * 0.02, T0 + sh * 0.12 - 80 * k * 0.9, s.width * k, s.height * k * 0.95);
      x.globalAlpha = 1;
      x.drawImage(t, a, q, b - a, e - q, L, T0, sw, sh);
    };
    const tree = (i, X, Y, h) => {
      const q = p?.TR[i];
      if (!treeBase[i] || q?.m === 'none') return;
      const t = treePic(i, q),
        k = (h * (q?.sz ?? 100)) / 100 / t.height,
        g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, '#0007');
      g.addColorStop(1, '#0000');
      x.save();
      x.translate(X, Y - 6);
      x.scale(t.width * k * 0.55, h * 0.09);
      x.fillStyle = g;
      x.beginPath();
      x.arc(0, 0, 1, 0, 7);
      x.fill();
      x.restore();
      x.drawImage(t, X - (t.width * k) / 2, Y - t.height * k, t.width * k, t.height * k);
    };
    if (treesOn(p)) {
      tree(11, 250, 700, 430);
      tree(4, 520, 610, 190);
      tree(17, 1120, 600, 130);
      if (!FIN.back) {
        tree(11, 1640, 660, 470);
        tree(17, 1420, 640, 150);
      }
    }
    const wide = FIN.back || (FIN.card && p);
    stand(tankShot(2600, 2000, view3.yaw, clamp(view3.pitch, 0.1, 0.9), 1.05), wide ? 70 : 260, 150, wide ? 1180 : 1400, 800);
    if (FIN.back) stand(tankShot(1700, 1300, view3.yaw + Math.PI, clamp(view3.pitch, 0.25, 0.9), 1.05), 1310, 110, 540, 370);
    if (FIN.card && p) {
      const g = garageCard({ ...p, card: { ...p.card, bg: 'none' } }, 1080);
      x.drawImage(g, 1290, FIN.back ? 610 : 420, 580, (580 * g.height) / g.width);
    }
    if (FIN.name) {
      x.fillStyle = ink;
      x.textBaseline = 'alphabetic';
      x.font = '700 84px "Barlow Condensed",sans-serif';
      const n = TX[id].name === 'My new paint' ? tr('My new paint') : TX[id].name;
      x.fillText(n, 84, 128, 1150);
      x.globalAlpha = 0.75;
      x.font = '500 34px Barlow,sans-serif';
      x.fillText(`${garage.t} ${GAME.t[garage.t][garage.tv][0]}  +  ${garage.h} ${GAME.h[garage.h][garage.hv][0]}`, 88, 176, 1150);
      x.globalAlpha = 1;
    }
    return c;
  }
  async function showFinal() {
    mSnap();
    await treesReady();
    for (let i = 0; i < 40 && objectsOn(mineOf(garage.paint)).some((o) => !bakeObj(o, mineOf(garage.paint))); i++)
      await new Promise((r) => setTimeout(r, 100));
    let d = E('mkFinal');
    if (!d) {
      d = el('dialog', { id: 'mkFinal', ariaLabel: 'Final picture' });
      document.body.append(d);
      d.addEventListener('keydown', (e) => e.stopPropagation());
      d.onclick = (e) => {
        if (e.target === d) d.close();
      };
    }
    let out = null;
    const id = garage.paint,
      view = el('canvas', { width: 1920, height: 1080, role: 'img', ariaLabel: 'Final picture' }),
      draw = () => {
        out = finalPicture(id);
        const x = view.getContext('2d');
        x.clearRect(0, 0, 1920, 1080);
        x.drawImage(out, 0, 0);
      },
      tk = (n, k) =>
        el(
          'label',
          { className: 'check' },
          el('input', {
            type: 'checkbox',
            checked: k === 'trees' ? treesOn(mineOf(id)) : FIN[k],
            onchange: (e) => {
              FIN[k] = e.target.checked;
              draw();
            },
          }),
          n,
        );
    d.replaceChildren(
      el('h2', { textContent: 'Final picture' }),
      view,
      el(
        'div',
        { className: 'finBar' },
        el(
          'label',
          {},
          'Background ',
          el(
            'select',
            {
              ariaLabel: 'Background',
              onchange: (e) => {
                FIN.bg = e.target.value;
                draw();
              },
            },
            [
              ['studio', 'Light studio'],
              ['dark', 'Dark studio'],
              ['sunset', 'Sunset'],
              ['blue', 'Blue sky'],
              ['none', 'See-through'],
            ].map(([v, n]) => new Option(n, v, false, v === FIN.bg)),
          ),
        ),
        btn('Turn the tank', () => {
          view3.yaw += Math.PI / 4;
          draw();
        }),
        tk('Name', 'name'),
        tk('Back view', 'back'),
        mineOf(id) && tk('Garage card', 'card'),
        tk('Trees', 'trees'),
        el('span', { className: 'grow' }),
        btn('Close', () => d.close()),
        btn('Save picture', () => out.toBlob((b) => save(b, plainName(TX[id].name) + '.png')), { className: 'go', autofocus: true }),
      ),
    );
    draw();
    d.showModal();
  }
  /* everything of one own paint in one file */
  async function zipMine(id) {
    const p = mineOf(id),
      n = plainName(TX[id].name),
      png = (c) => blobOf(c, 'image/png').then(bytes),
      out = [
        [`${n}/final-picture.png`, await png(finalPicture(id))],
        [`${n}/garage-card.png`, await png(garageCard(p))],
        [
          `${n}/garage-card-small.png`,
          await png(
            (() => {
              const a = garageCard(p, 656),
                c = mk(164, 105),
                x = c.getContext('2d');
              x.imageSmoothingQuality = 'high';
              x.drawImage(a, 0, 0, 164, 105);
              return c;
            })(),
          ),
        ],
        [`${n}/paint.png`, await png(TX[id].pic)],
        [`${n}/tank-3d.glb`, await bytes(await tankGlb(p))],
        [`${n}/paint-file.json`, new TextEncoder().encode(JSON.stringify(packMine(p)))],
      ];
    for (const k of ['t', 'h']) out.push(...(await itemFiles(tankId(k), `${n}/${k === 't' ? 'turret' : 'hull'}/`)));
    save(zip(out), `${n}.zip`);
  }
  function mineBar() {
    const box = E('pnMine'),
      id = garage.paint,
      p = !MKS.open && MKS.list.find((q) => q.id === id);
    box.hidden = !p;
    if (!p) {
      box.of = '';
      return box.replaceChildren();
    }
    if (box.of === id + p.name) return;
    box.of = id + p.name;
    let sure = 0;
    box.replaceChildren(
      el('b', { textContent: p.name, translate: false }),
      btn('Edit', () => openMaker(p, id)),
      btn('Make a copy', () => openMaker({ ...copy(p), name: `${p.name} 2` })),
      btn('Final picture', showFinal),
      btn('Save to a file', () => save(new Blob([JSON.stringify(packMine(p))], { type: 'application/json' }), plainName(p.name) + '.json')),
      btn('Delete', (e) => {
        if (Date.now() - sure > 4000) {
          sure = Date.now();
          e.target.textContent = 'Click again to delete';
          setTimeout(() => {
            if (e.target.isConnected) e.target.textContent = 'Delete';
          }, 4000);
          return;
        }
        dropMine(id);
      }),
    );
  }
  E('pnMake').onclick = () => openMaker();
  E('pnOpen').onclick = () => E('mkFile').click();
  E('mkFile').onchange = (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) readMine(f);
  };
  E('mk3d').onchange = (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (f) open3(f);
  };
  const open3 = async (f) => {
    try {
      if (!MKS.open) await openMaker();
      mkSay('Opening the 3D file…');
      await import3(f);
    } catch (e) {
      console.warn(e);
      mkSay(e.say ?? 'That 3D file could not be opened.');
    }
  };
  const mineFile = (f) =>
    /\.(glb|gltf|obj|stl)$/i.test(f.name)
      ? open3(f)
      : /\.json$/i.test(f.name)
        ? readMine(f)
        : f.type.startsWith('image/')
          ? picFile(f, async (u) => {
              try {
                await useMine(u);
              } catch (e) {
                console.warn(e);
                (MKS.open
                  ? mkSay
                  : (t) => {
                      E('pnMsg').textContent = t;
                    })('Could not read that picture.');
              }
            })
          : (E('pnMsg').textContent = 'Use a PNG, JPG or WebP picture.');
  const mineState = () => ({ list: MKS.list, draft: MKS.draft, open: MKS.open, id: MKS.id, from: MKS.from });
  async function mineBack(s) {
    for (const q of Array.isArray(s?.list) ? s.list : [])
      try {
        if (!/^my-[a-z0-9]+$/.test(q.id)) continue;
        await ready(usedIn(JSON.stringify(q)));
        const p = tidyMine(q);
        putMine(p, q.id);
        MKS.list.push(p);
      } catch (e) {
        console.warn(e);
      }
    if (s?.draft && s.open)
      try {
        await ready(usedIn(JSON.stringify(s.draft)));
        MKS.draft = tidyMine(s.draft);
        MKS.open = true;
        MKS.id = MKS.list.some((p) => p.id === s.id) ? s.id : null;
        MKS.from = TX[s.from] ? s.from : 'g-green';
        putMine(MKS.draft, DRAFT);
        mWas = JSON.stringify(MKS.draft);
      } catch (e) {
        console.warn(e);
        MKS.draft = null;
        MKS.open = false;
      }
    shelve();
  }

  /* ---------- themes for events ---------- */
  const scatter = (L, cols, n = 14, size = 11, seed = 'a') => {
    const R = rngOf(seed + L),
      g = Math.ceil(Math.sqrt(n)),
      o = [];
    for (let i = 0; i < n; i++) {
      const [k, v] = L[i % L.length].split(':'),
        w = size * (0.7 + R() * 0.6);
      o.push(
        newLayer(k, {
          name: k === 'shape' ? SHAPES[v][0] : iconName(v),
          [k === 'shape' ? 'sh2' : 'ic']: v,
          x: (((i % g) + 0.5) / g - 0.5) * 58 + R() * 4 - 2,
          y: ((Math.floor(i / g) + 0.5) / Math.ceil(n / g) - 0.5) * 58 + R() * 4 - 2,
          w,
          h: w,
          rot: Math.round(R() * 60 - 30),
          c: cols[i % cols.length],
          over: true,
        }),
      );
    }
    return o;
  };
  const P3D = (m) => ({ k: 'set', m }),
    T3D = (t) => ({ k: 'text', t, f: 1 }),
    nextYear = () => {
      const d = new Date();
      return String(d.getFullYear() + (d.getMonth() > 5 ? 1 : 0));
    },
    metal2 = (t, o = {}) => ({ ...mat0(), t, ...o });
  const BACKL = [-0.62, -0.82],
    BACKR = [0.62, -0.82],
    FRL = [-0.66, 0.62],
    FRR = [0.66, 0.62],
    treesAll = (o, b = {}) => ({ 4: { ...o, ...b }, 11: { ...o }, 17: { ...o, ...b } });
  const THEMES = {
    // name, colours, object on the button, paint, objects [what, turret or hull, left-right, back-front, more], trees, card
    carnival: [
      'Carnival',
      '#ff7a00',
      '#7a1fa8',
      'mask',
      () => ({
        col: '#ff9a1f',
        L: scatter(
          ['shape:star5', 'shape:circle', 'shape:diamond', 'shape:burst'],
          ['#ff2f7e', '#19c37d', '#7a1fa8', '#ffe14a', '#1466d8'],
          16,
          11,
        ),
        fr: { m: metal2('polished-gold') },
      }),
      [
        [P3D('feathers'), 't', 0, -0.55, { sc: 120 }],
        [P3D('mask'), 'h', 0, 0.72, { sc: 78, rx: -14 }],
        [P3D('drum'), 'h', ...BACKL, { sc: 82 }],
        [P3D('maraca'), 'h', ...BACKR, { sc: 88, rz: -18 }],
        [P3D('confetti'), 'h', 0, -0.8, { sc: 100 }],
      ],
      treesAll({ dots: 45, dotc: '#ff3d9a', lights: 30 }),
      { can: 'label', wood: '#7a1fa8' },
    ],
    halloween: [
      'Halloween',
      '#2a1a3d',
      '#f07a13',
      'pumpkin',
      () => ({
        col: '#26163a',
        L: [...scatter(['shape:star4', 'shape:triangle'], ['#f07a13', '#6b2fa0', '#f07a13'], 12, 10, 'h')],
        fr: { m: metal2('shipwreck', { col: '#f07a13', tint: 30 }) },
        fit: { wear: 34 },
      }),
      [
        [P3D('witch-hat'), 't', 0, -0.2, { sc: 92, ry: 20 }],
        [P3D('pumpkin'), 'h', ...FRL, { sc: 72, ry: -12 }],
        [P3D('pumpkin'), 'h', ...BACKR, { sc: 92, ry: 150 }],
        [P3D('grave'), 'h', ...BACKL, { sc: 74, ry: 170 }],
        [P3D('ghost'), 'h', ...FRR, { sc: 58, ry: 12 }],
        [P3D('bat'), 't', 0.75, 0.1, { sc: 62, up: 46, ry: 30 }],
      ],
      treesAll({ col: '#6a4a86', tint: 72, b: -20, lights: 0 }, { col: '#c2621a', tint: 60 }),
      { m: metal2('shipwreck'), wood: '#2a1a3d' },
    ],
    christmas: [
      'Christmas',
      '#b3131f',
      '#1f7a3a',
      'santa-hat',
      () => ({
        col: '#b3131f',
        L: scatter(
          ['icon:snow', 'shape:star5', 'shape:circle'].filter((q) => q !== 'icon:snow' || ICON.snow),
          ['#ffffff', '#ffd23c', '#ffffff'],
          14,
          8,
          'x',
        ),
        fr: { m: metal2('silver') },
      }),
      [
        [P3D('santa-hat'), 't', 0, -0.15, { sc: 112 }],
        [P3D('xmas-tree'), 'h', ...BACKL, { sc: 82 }],
        [P3D('present'), 'h', ...BACKR, { sc: 86, ry: 15 }],
        [P3D('present'), 'h', ...FRL, { sc: 58, ry: -20, c: { 0: '#1f7a3a' } }],
        [P3D('candy-cane'), 'h', ...FRR, { sc: 66, ry: 200, rz: -8 }],
        [P3D('lights'), 'h', 0, 0.86, { sc: 72 }],
      ],
      treesAll({ snow: 75, lights: 45 }, { lights: 0 }),
      { m: metal2('silver'), wood: '#1f7a3a' },
    ],
    newyear: [
      'New Year',
      '#101c4a',
      '#ffd23c',
      'disco-ball',
      () => ({
        col: '#101c4a',
        L: scatter(['shape:star4', 'shape:star5', 'shape:circle'], ['#ffd23c', '#ffffff', '#4fd2ff'], 16, 8, 'n'),
        fr: { m: metal2('polished-gold') },
        me: { m: 'new', k: 85, m2: metal2('polished-gold') },
      }),
      [
        [T3D(nextYear()), 't', 0, -0.3, { sc: 105, d: 10 }],
        [P3D('champagne'), 'h', ...BACKL, { sc: 72 }],
        [P3D('disco-ball'), 'h', ...BACKR, { sc: 82 }],
        [P3D('rocket'), 'h', ...FRR, { sc: 55 }],
        [P3D('burst'), 'h', ...FRL, { sc: 60 }],
      ],
      treesAll({ lights: 80, b: -10 }),
      { m: metal2('polished-gold'), wood: '#101c4a' },
    ],
    love: [
      'Valentine’s Day',
      '#ff5f8f',
      '#c8102e',
      'heart',
      () => ({
        col: '#ff7fa6',
        L: scatter(['shape:heart'], ['#c8102e', '#ffffff', '#ff2f6e'], 14, 12, 'v'),
        fr: { m: metal2('rose-gold') },
      }),
      [
        [P3D('heart'), 't', 0, -0.2, { sc: 105 }],
        [P3D('rose'), 'h', ...BACKL, { sc: 90 }],
        [P3D('rose'), 'h', -0.3, -0.85, { sc: 76, ry: 60, c: { 0: '#ff7fb0' } }],
        [P3D('present'), 'h', ...BACKR, { sc: 76, c: { 0: '#ff5f8f', 1: '#ffffff' } }],
        [P3D('heart'), 'h', ...FRL, { sc: 52, rz: 12, c: { 0: '#ff7fb0' } }],
        [P3D('heart'), 'h', ...FRR, { sc: 52, rz: -12, c: { 0: '#ff7fb0' } }],
      ],
      treesAll({ dots: 75, dotc: '#ff8fc3', col: '#8fb85a', tint: 30 }),
      { m: metal2('rose-gold'), wood: '#c8102e' },
    ],
    easter: [
      'Easter',
      '#8fd6ff',
      '#ff9fd0',
      'egg',
      () => ({
        col: '#a9e3ff',
        L: scatter(['shape:circle', 'shape:star4', 'shape:circle'], ['#ff9fd0', '#fff07a', '#a8f08a'], 16, 9, 'e'),
        fr: { m: metal2('silver') },
      }),
      [
        [P3D('bunny-ears'), 't', 0, -0.1, { sc: 96 }],
        [P3D('egg'), 'h', ...BACKL, { sc: 84 }],
        [P3D('egg'), 'h', ...BACKR, { sc: 84, c: { 0: '#8fd6ff' } }],
        [P3D('egg'), 'h', ...FRL, { sc: 58, rz: 14, c: { 0: '#c9a2ff' } }],
        [P3D('flower'), 'h', ...FRR, { sc: 74 }],
      ],
      treesAll({ dots: 60, dotc: '#fff2a0', b: 10 }),
      { wood: '#ff9fd0' },
    ],
    junina: [
      'Festa Junina',
      '#c8102e',
      '#ffd23c',
      'campfire',
      () => ({
        col: '#c8102e',
        L: [
          [-16, -16],
          [16, 16],
        ].map(([x, y]) => newLayer('shape', { name: 'Square', sh2: 'square', x, y, w: 32, h: 32, c: '#ffd23c', over: true })),
        sc: 45,
        fr: { m: metal2('walnut') },
      }),
      [
        [P3D('straw-hat'), 't', 0, -0.1, { sc: 96 }],
        [P3D('campfire'), 'h', ...BACKL, { sc: 78 }],
        [P3D('balloons'), 'h', ...BACKR, { sc: 74 }],
        [P3D('bunting'), 'h', 0, 0.8, { sc: 68 }],
      ],
      treesAll({ dots: 40, dotc: '#ffd23c', lights: 40 }),
      { m: metal2('walnut'), wood: '#e3bd62' },
    ],
    birthday: [
      'Birthday',
      '#2f7bff',
      '#ff4f8b',
      'cake',
      () => ({
        col: '#2f7bff',
        L: scatter(['shape:circle', 'shape:star5', 'shape:rounded'], ['#ffd23c', '#ff4f8b', '#ffffff', '#19c37d'], 16, 9, 'b'),
        fr: { m: metal2('silver') },
      }),
      [
        [P3D('cake'), 't', 0, -0.15, { sc: 84 }],
        [P3D('balloons'), 'h', ...BACKL, { sc: 82 }],
        [P3D('balloons'), 'h', ...BACKR, { sc: 82, ry: 120 }],
        [P3D('present'), 'h', ...FRL, { sc: 56 }],
        [P3D('party-hat'), 'h', ...FRR, { sc: 62 }],
      ],
      treesAll({ lights: 60, dots: 20, dotc: '#ffd23c' }),
      { can: 'label', wood: '#ff4f8b' },
    ],
    football: [
      'Football',
      '#f7d21a',
      '#1a8f3c',
      'football',
      () => ({
        col: '#f7d21a',
        L: [newLayer('shape', { name: 'Square', sh2: 'square', x: -16, y: 0, w: 32, h: 64, c: '#1a8f3c', over: true })],
        sc: 60,
        fr: { m: metal2('plate') },
      }),
      [
        [P3D('trophy'), 't', 0, -0.15, { sc: 92 }],
        [P3D('football'), 'h', ...FRL, { sc: 56 }],
        [P3D('football'), 'h', ...BACKR, { sc: 78 }],
        [P3D('horns'), 'h', ...BACKL, { sc: 70, c: { 0: '#1466d8' } }],
      ],
      treesAll({ dots: 35, dotc: '#f7d21a' }),
      { wood: '#1a8f3c' },
    ],
    summer: [
      'Summer',
      '#19b8d8',
      '#ffd23c',
      'palm',
      () => ({
        col: '#19b8d8',
        L: scatter(['shape:circle', 'shape:burst', 'shape:half'], ['#ffd23c', '#ffffff', '#ff7a4a'], 12, 12, 's'),
        fr: { m: metal2('brushed-steel') },
      }),
      [
        [P3D('sunglasses'), 't', 0, 0.25, { sc: 100 }],
        [P3D('palm'), 'h', ...BACKL, { sc: 104 }],
        [P3D('flower'), 'h', ...BACKR, { sc: 84 }],
        [P3D('cactus'), 'h', ...FRR, { sc: 54 }],
      ],
      treesAll({ b: 14, s: 150 }),
      { wood: '#ffd23c' },
    ],
    autumn: [
      'Autumn',
      '#a8551c',
      '#e8a02a',
      'straw-hat',
      () => ({
        col: '#a8551c',
        L: scatter(['shape:hexa', 'shape:diamond'], ['#e8a02a', '#7a2f14', '#d8701f'], 14, 12, 'o'),
        fr: { m: metal2('hammered-copper') },
        fit: { wear: 28 },
      }),
      [
        [P3D('straw-hat'), 't', 0, -0.1, { sc: 92 }],
        [P3D('pumpkin'), 'h', ...BACKL, { sc: 80, c: { 2: '#c65d0c' } }],
        [P3D('campfire'), 'h', ...BACKR, { sc: 66 }],
      ],
      treesAll({ col: '#d8701f', tint: 78 }, { col: '#b8341a', tint: 70 }),
      { wood: '#7a2f14' },
    ],
    army: [
      'Army',
      '#55613a',
      '#22281a',
      'sandbags',
      () => ({ base: 'tex', tx: 'orchard', fr: { w: 6, m: metal2('plate') }, fit: { wear: 45, grain: 30 } }),
      [
        [P3D('antenna'), 't', -0.55, -0.5, { sc: 100 }],
        [P3D('siren'), 't', 0.5, -0.4, { sc: 62 }],
        [P3D('sandbags'), 'h', 0, -0.86, { sc: 92, ry: 180 }],
        [P3D('ammo-box'), 'h', ...FRR, { sc: 56 }],
        [P3D('spikes'), 'h', 0, 0.92, { sc: 74, rx: 60 }],
      ],
      treesAll({ b: -12 }),
      { m: metal2('tread-plate') },
    ],
  };
  const themeDesign = (k) => {
    const [name, , , , f, D, TR, card] = THEMES[k];
    return tidyMine({
      ...f(),
      name,
      D: D.map(([s, on, x, z, o = {}]) => {
        const { up = 0, ...q } = o,
          t = thing(s, on, x, z, q);
        t.sc = Math.round(t.sc * (on === 'h' && Math.abs(x) > 0.1 ? 1.5 : 1.15));
        t.y += up;
        return t;
      }),
      TR,
      card,
    });
  };
  const useParts = (from, W) =>
    mSet((p) => {
      const n = copy(from);
      if (W.paint)
        for (const k of ['base', 'col', 'img', 'tx', 'lie', 'mir', 'sc', 'rot', 'ox', 'oy', 'b', 's', 'c', 'L', 'fr', 'me', 'fit'])
          p[k] = n[k];
      if (W.obj) p.D = n.D.map((o) => ({ ...o, id: nid() }));
      if (W.trees) p.TR = n.TR;
      if (W.card) p.card = n.card;
      MKS.obj = MKS.layer = null;
    });
  const freeSpot = () => {
    const S = [
        ['t', 0, -0.1],
        ['h', -0.62, 0.6],
        ['h', 0.62, 0.6],
        ['h', -0.62, -0.75],
        ['h', 0.62, -0.75],
        ['h', 0, 0.75],
        ['h', 0, -0.8],
        ['h', -0.7, 0],
        ['h', 0.7, 0],
        ['t', 0, -0.7],
      ],
      D = objectsOn(MKS.draft),
      free = S.find(([on, x, z]) => {
        const a = spotAt(on, x, z);
        return !D.some((o) => o.on === on && Math.hypot(o.x - a.x, o.z - a.z) < 45);
      });
    return free ?? S[0];
  };
  const addObj = (o) => {
      mSet((p) => {
        p.D.push(o);
      }, false);
      MKS.obj = o.id;
      MKS.tab = 'obj';
      drawMaker();
      draw3();
    },
    objNow = () => MKS.draft?.D.find((o) => o.id === MKS.obj),
    twinObj = (side) => {
      const o = objNow();
      if (!o) return;
      settle(o);
      const n = { ...copy(o), id: nid(), lock: false };
      if (side) {
        n.x = -o.x;
        n.ry = -o.ry;
        n.rz = -o.rz;
        n.sx = -o.sx;
      } else n.x += 18;
      addObj(n);
    },
    dropObj = () => {
      const o = objNow();
      if (!o) return;
      MKS.obj = null;
      mSet((p) => {
        p.D = p.D.filter((q) => q !== o);
      });
      draw3();
    };
  function objKey(e, k) {
    if (MKS.tab !== 'obj') return;
    const o = objNow();
    if (!o) return;
    if (k === 'escape') {
      MKS.obj = null;
      drawMaker();
      return draw3();
    }
    if (o.lock) return;
    if (k === 'delete' || k === 'backspace') {
      e.preventDefault();
      return dropObj();
    }
    const s = e.shiftKey ? 10 : 2,
      d = { arrowleft: ['x', s], arrowright: ['x', -s], arrowup: ['z', s], arrowdown: ['z', -s], pageup: ['y', s], pagedown: ['y', -s] }[k];
    if (!d) return;
    e.preventDefault();
    settle(o);
    o[d[0]] = r1(o[d[0]] + d[1]);
    touchLite();
    clearTimeout(objKey.t);
    objKey.t = setTimeout(drawMaker, 400);
  }
  function touchLite() {
    paint3();
    cardSoon();
    clearTimeout(mTimer);
    mTimer = setTimeout(mSnap, 350);
  }
  /* files: a picture and the files the game uses */
  const solid = (c, bg) => {
    const o = mk(c.width, c.height),
      x = o.getContext('2d', { willReadFrequently: true }),
      d = c.getContext('2d').getImageData(0, 0, c.width, c.height),
      a = new ImageData(c.width, c.height);
    for (let i = 0; i < d.data.length; i += 4) {
      const v = d.data[i + 3];
      a.data.set(bg === 'alpha' ? [v, v, v, 255] : [d.data[i], d.data[i + 1], d.data[i + 2], 255], i);
    }
    x.putImageData(a, 0, 0);
    return o;
  };
  async function itemFiles(id, dir) {
    await needRoom(id);
    const size = +E('gSize').value;
    if (!size && id[0] === 'b' && !changed(id)) {
      const f = await lookFiles(LOOK[id.split('/')[1]]);
      return [
        [`${dir}${within(id, fileName)}.png`, await bytes(f.png)],
        [`${dir}game/box.jpg`, await bytes(f.jpg)],
      ];
    }
    const [name, pics] = within(id, () => {
      const at = buildAtlas(),
        fit = (c, w, h, r) => {
          const o = mk(w, h),
            x = o.getContext('2d');
          x.imageSmoothingQuality = 'high';
          r ? x.drawImage(c, ...r.map((q) => q * 4), 0, 0, w, h) : x.drawImage(c, 0, 0, w, h);
          return o;
        };
      if (M.flat) {
        const k = size ? size / Math.max(M.W, M.H) : 1,
          c = fit(at, Math.round(M.W * k), Math.round(M.H * k), M.rect);
        return [
          fileName(),
          M.flat === 'para'
            ? { png: c, jpg: [[id === 'x/para' ? 'para.jpg' : 'para_in.jpg', c]] }
            : {
                png: c,
                jpg: [
                  ['image.jpg', solid(c)],
                  ['alpha.jpg', solid(c, 'alpha')],
                ],
              },
        ];
      }
      if (M.whole) {
        const n = size || M.px,
          c = fit(at, n, n);
        return [fileName(), { png: c, jpg: [[M.whole === 'b' ? 'box.jpg' : 'image.jpg', c]] }];
      }
      const d = mk(1024),
        x = d.getContext('2d');
      x.drawImage(M.det, 0, 0);
      for (const p of PARTS)
        if (!cleanPart(p)) {
          const m = maskOf(p),
            t = mk(m.c.width, m.c.height),
            y = t.getContext('2d');
          y.drawImage(at, -m.x0 * 4, -m.y0 * 4);
          y.globalCompositeOperation = 'destination-in';
          y.drawImage(m.c, 0, 0);
          x.drawImage(t, m.x0 * 4, m.y0 * 4);
        }
      if (mineOf(B0.paint)) {
        const n = size || 1024,
          full = fit(at, n, n),
          one = (v) => {
            const o = mk(n),
              y = o.getContext('2d');
            y.fillStyle = v;
            y.fillRect(0, 0, n, n);
            return o;
          };
        return [
          fileName(),
          {
            png: full,
            jpg: [
              ['details.jpg', full],
              ['details_alpha.jpg', one('#fff')],
              ['lightmap.jpg', one('#808080')],
              ['paint.jpg', TX[B0.paint].pic],
            ],
          },
        ];
      } // your own paint is complete with its metal, so the details picture covers everything
      const n = size || M.px,
        q = fit(d, n, n);
      return [
        fileName(),
        {
          png: fit(at, n, n),
          jpg: [
            ['details.jpg', solid(q)],
            ['details_alpha.jpg', solid(q, 'alpha')],
            ['lightmap.jpg', fit(M.lm, n, n)],
            ...(TX[B0.paint]?.pic ? [['paint.jpg', TX[B0.paint].pic]] : []),
          ],
        },
      ];
    });
    const out = [[`${dir}${name}.png`, await bytes(await blobOf(pics.png, 'image/png'))]];
    for (const [n, c] of pics.jpg) out.push([`${dir}game/${n}`, await bytes(await blobOf(c, 'image/jpeg'))]);
    return out;
  }
  E('gAll').onclick = async () => {
    const b = E('gAll');
    b.disabled = true;
    try {
      gMsg('Making the files…');
      await tick();
      const l = others().filter(changed),
        out = [],
        f = await boxFiles('gold');
      if (edited() || !l.length) out.push(['gold-box/gold.png', await bytes(f.png)], ['gold-box/box.jpg', await bytes(f.jpg)]);
      for (const id of l) {
        await needRoom(id);
        out.push(...(await itemFiles(id, within(id, fileName) + '/')));
      }
      save(zip(out), 'my-items.zip');
      gMsg(`Saved my-items.zip with ${l.length + (edited() || !l.length ? 1 : 0)} items.`);
    } catch (e) {
      console.error(e);
      gMsg('The download did not work. Try again.', 1);
    } finally {
      b.disabled = false;
    }
  };
  studio.look = (id) => {
    const r = `b/${id}/0`;
    return id && (r === room || ROOMS.has(r)) && changed(r) ? within(r, buildAtlas) : null;
  }; // a box from the game with your changes on it
  studio.unlook = (id) => {
    const r = `b/${id}/0`;
    if (studio.look(id))
      within(r, () => {
        B0 = freshBox();
        layer = null;
        step2();
      });
  };
  studio.shape = shapeOf;
  studio.edit = (key) => {
    const l = lookOf(key);
    page = 'boxes';
    return openRoom(key === 'gold' ? goldRoom() : `b/${l.id}/0`);
  };
  studio.world = {
    deco: async () => {
      const p = mineOf(garage.paint);
      if (!p) return null;
      await treesReady();
      let D = [];
      for (let i = 0; i < 60; i++) {
        D = objectsOn(p).map((o) => [o, bakeObj(o, p)]);
        if (D.every((q) => q[1])) break;
        await new Promise((r) => setTimeout(r, 100));
      }
      const by = new Map();
      for (const [o, b] of D)
        for (const q of b ?? []) {
          const k = [o.on, noPic(q.pic), q.e, q.cut].join();
          let g = by.get(k);
          if (!g) by.set(k, (g = { on: o.on, pic: q.pic, no: noPic(q.pic), e: q.e, cut: q.cut, wall: q.wall, v: [] }));
          g.v.push(q.v);
        }
      return {
        list: [...by.values()],
        stamp: D.flatMap((q) => (q[1] ?? []).map((z) => z.no)).join(),
        trees: Object.fromEntries(
          Object.keys(TREES)
            .filter((i) => !treeSame(p.TR[i]))
            .map((i) => [i, p.TR[i].m === 'none' ? null : { c: treePic(i, p.TR[i]), s: p.TR[i].sz / 100 }]),
        ),
      };
    },
    get maker() {
      return MKS;
    },
    openMaker,
    paintStamp: () => MKS.list.map((p) => p.id + p.name).join() + (garage.paint === DRAFT),
    boxShape: (key) => shapeOf(hashOf(key)),
    hashOf,
    go,
    garage,
    tankId,
    wearPaint,
    allPaints,
    pictureOf,
    gameImg,
    ROOMS,
    boxMesh,
    crateMesh,
    FLAT,
    zoneOf: (id) => (id === room ? B0 : ROOMS.get(id)?.B0)?.z,
    get page() {
      return page;
    },
    get boxNow() {
      return B0;
    },
    get kindNow() {
      return { s: 'side', e: 'edge', c: 'corner' }[kind()];
    },
    async keepSafe() {
      for (const id of ['gold', ...ZONES]) await needRoom(id);
      return {
        rooms: Object.fromEntries([...new Set([...ROOMS.keys(), room])].map((id) => [id, JSON.stringify(roomBox(id))])),
        paint: garage.paint,
        designs: { ...designs },
        cur,
      };
    }, // the guide lets people try things on their own designs and puts them back
    async putBack(w) {
      if (garage.paint !== w.paint) await wearPaint(w.paint);
      for (const [id, j] of Object.entries(w.rooms))
        if (JSON.stringify(roomBox(id)) !== j)
          within(id, () => {
            B0 = JSON.parse(j);
            layer = null;
            step2();
          });
      applyAll = false;
      if (gOpen) {
        E('gxParts').of = '';
        gUI();
        paint3();
      }
      if (cur !== w.cur || Object.keys({ ...designs, ...w.designs }).some((k) => designs[k] !== w.designs[k])) {
        designs = w.designs;
        cur = w.cur;
        sel.clear();
        syncAll();
        refresh();
        commit();
      }
      studio.keep();
    },
    get room() {
      return room;
    },
  };
  markPage();
  /* ---------- autosave: everything is kept in this browser (IndexedDB) and opened again next time ---------- */
  const autoDb = () =>
    new Promise((ok, no) => {
      const q = indexedDB.open('event-box-maker', 1);
      q.onupgradeneeded = () => {
        q.result.createObjectStore('state');
        q.result.createObjectStore('pics');
      };
      q.onsuccess = () => ok(q.result);
      q.onerror = () => no(q.error);
    });
  const asked = (q) =>
    new Promise((ok, no) => {
      q.onsuccess = () => ok(q.result);
      q.onerror = () => no(q.error);
    });
  const autoNote = (t, tip = 'Your work is kept in this browser and opens again next time.') =>
    document.querySelectorAll('.auto').forEach((n) => {
      n.textContent = t;
      n.title = tip;
      n.hidden = !t;
    });
  const picIds = new WeakMap(),
    picData = new WeakMap(),
    isPic = (v) => v instanceof HTMLCanvasElement,
    isBig = (v) => isPic(v) || ArrayBuffer.isView(v);
  const picId = (v) => {
    if (!picIds.has(v)) picIds.set(v, 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9));
    return picIds.get(v);
  };
  const picBlob = (v) => {
    if (!isPic(v)) return v;
    if (!picData.has(v)) picData.set(v, new Promise((ok, no) => v.toBlob((b) => (b ? ok(b) : no(new Error('picture'))), 'image/png')));
    return picData.get(v);
  }; // PNG, so a picture never loses quality
  let autoOn = false,
    autoTimer = 0,
    autoBusy = false,
    autoMore = false;
  async function autoWrite() {
    clearTimeout(autoTimer);
    autoTimer = 0;
    if (!autoOn) return;
    if (autoBusy) {
      autoMore = true;
      return;
    }
    autoBusy = true;
    try {
      const use = new Map(),
        goldNow = JSON.stringify(roomBox('gold')),
        rooms = Object.fromEntries(
          others()
            .filter(changed)
            .map((k) => [k, KEPT[k] ?? JSON.stringify(roomBox(k))]),
        ),
        box = goldNow + JSON.stringify(suit) + Object.values(rooms).join('') + JSON.stringify(mineState()),
        saved = snap(); // big things go in a store of their own and are written once
      for (const d of Object.values(saved))
        if (d)
          for (const k in d)
            if (d[k] && isBig(d[k])) {
              const v = d[k],
                id = picId(v);
              use.set(id, v);
              d[k] = { pic: id };
            }
      for (const [k, c] of Object.entries(PIX)) if (box.includes(`"${k}"`)) use.set('gold:' + k, c);
      for (const [k, a] of Object.entries(MESH)) if (box.includes(`"${k}"`)) use.set('mesh:' + k, a);
      const state = {
          v: 1,
          cur,
          designs: saved,
          gold: goldNow === BLANK ? null : goldNow,
          rooms,
          suit,
          garage: { ...garage },
          mine: copy(mineState()),
        },
        ready = new Map();
      for (const [id, v] of use) ready.set(id, await picBlob(v));
      const db = await autoDb();
      try {
        const t = db.transaction(['state', 'pics'], 'readwrite'),
          P = t.objectStore('pics'),
          done = new Promise((ok, no) => {
            t.oncomplete = ok;
            t.onabort = t.onerror = () => no(t.error);
          });
        done.catch(() => {});
        t.objectStore('state').put(state, 'last');
        const have = new Set(await asked(P.getAllKeys()));
        for (const [id, b] of ready) if (!have.has(id)) P.put(b, id);
        for (const id of have) if (!ready.has(id)) P.delete(id);
        await done;
      } finally {
        db.close();
      }
      if (!autoTimer && !autoMore) autoNote('Saved automatically');
    } catch (e) {
      console.warn('Autosave failed', e);
      autoNote(
        'Autosave is not working',
        'This browser is blocking storage or is full. Use “Save to a file” under Designs to keep a Gold Box.',
      );
    }
    autoBusy = false;
    if (autoMore) {
      autoMore = false;
      autoWrite();
    }
  }
  studio.keep = () => {
    if (!autoOn) return;
    autoNote('Saving…');
    clearTimeout(autoTimer);
    autoTimer = setTimeout(autoWrite, 80);
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && autoTimer) autoWrite();
  });
  addEventListener('pagehide', () => {
    if (autoTimer) autoWrite();
  });
  studio.restore = async () => {
    // true when an earlier design was opened
    let some = false;
    try {
      const db = await autoDb();
      let s, pics;
      try {
        const t = db.transaction(['state', 'pics']),
          P = t.objectStore('pics'),
          a = asked(t.objectStore('state').get('last')),
          k = asked(P.getAllKeys()),
          v = asked(P.getAll());
        s = await a;
        const ks = await k,
          vs = await v;
        pics = new Map(ks.map((q, i) => [q, vs[i]]));
      } finally {
        db.close();
      }
      if (s?.v === 1) {
        const open = async (id) => {
            const b = pics.get(id);
            if (!(b instanceof Blob)) return b;
            const u = URL.createObjectURL(b);
            try {
              const i = await load(u),
                c = mk(i.width, i.height);
              c.getContext('2d').drawImage(i, 0, 0);
              picData.set(c, Promise.resolve(b));
              return c;
            } finally {
              URL.revokeObjectURL(u);
            }
          },
          made = new Map();
        for (const id of pics.keys())
          try {
            const v = await open(id);
            if (id.startsWith('gold:')) PIX[id.slice(5)] = v;
            else if (id.startsWith('mesh:')) MESH[id.slice(5)] = v;
            else {
              made.set(id, v);
              picIds.set(v, id);
            }
          } catch (e) {
            console.warn(e);
          }
        const old = {};
        for (const [k, d] of Object.entries(s.designs)) {
          if (k !== 'all' && !KEYS.includes(k)) continue;
          if (d) {
            let whole = true;
            for (const q in d)
              if (d[q]?.pic) {
                d[q] = made.get(d[q].pic);
                whole &&= !!d[q];
              }
            if (!whole || (d.skin && !LOOK[d.skin])) continue;
            d.canvas = null;
            for (const q of [...d.shapes, ...d.gen]) nextId = Math.max(nextId, q.id + 1);
            if (!d.full) d.canvas = renderPaint(d);
          }
          old[k] = d;
        }
        designs = old;
        if (s.cur === 'all' || KEYS.includes(s.cur)) cur = s.cur;
        last = snap();
        undoS.length = redoS.length = 0;
        some = Object.keys(old).length > 0;
        await mineBack(s.mine);
        some ||= MKS.list.length > 0 || MKS.open;
        for (const [k, v] of Object.entries(s.rooms ?? {})) {
          const [a, n, i] = k.split('/');
          if (FLAT[k] || GAME[a]?.[n]?.[i]) KEPT[k] = v;
        }
        some ||= Object.keys(KEPT).length > 0;
        for (const k in s.garage) if (typeof s.garage[k] === typeof garage[k]) garage[k] = s.garage[k];
        if (!GAME.i[garage.i]?.[garage.iv]) {
          garage.i = 'Mine 1';
          garage.iv = 0;
        }
        for (const k of ['t', 'h'])
          if (!GAME[k][garage[k]]?.[garage[k + 'v']]) {
            garage[k] = k === 't' ? 'Railgun' : 'Viking';
            garage[k + 'v'] = 3;
          }
        if (!TX[garage.paint]) garage.paint = 'g-green';
        if (s.suit?.p) {
          suit = s.suit;
          some = true;
        }
        await ready([...usedIn(s.gold ?? ''), garage.paint, ...usedIn(JSON.stringify(suit) ?? '')]);
        for (const k of Object.keys(KEPT)) if (k[0] === 'b') await needRoom(k); // the boxes on the first page need these at once
        if (s.gold) {
          B0 = tidy(JSON.parse(s.gold));
          try {
            buildAtlas();
            some = true;
          } catch (e) {
            console.warn(e);
            B0 = freshBox();
          }
          gWas = JSON.stringify(B0);
          gU.length = gR.length = 0;
        }
      }
    } catch (e) {
      console.warn('Autosave could not be read', e);
    }
    autoOn = true;
    if (some) autoNote('Saved automatically');
    return some;
  };
})();

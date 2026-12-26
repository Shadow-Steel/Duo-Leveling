// All the hand-drawn looking art: trails, the streak fighter, auras, impacts and the beam struggle.
//
// This file runs in the browser. On the web it draws straight onto a <canvas>; on Android the same code runs
// inside a transparent web view (scripts/postinstall.mjs copies it into source.generated.ts, so run
// `npm run fx` after editing). It must therefore not import anything.
//
// Shapes are re-rolled 12 times a second, like frames drawn by hand.

/** Power-up forms of the streak fighter. `n` is the duo streak that unlocks each one. */
export const FORMS = [
  { n: 1, name: 'Base', h: ['#0d1430', '#26345f', '#5b74b8'], a: ['#dfe9ff', '#8fa9e0'], e: '#26345f', up: 0.62 },
  { n: 7, name: 'Gold', h: ['#c97a00', '#ffc928', '#fff3a6'], a: ['#ffb300', '#ffe773'], e: '#0f9d8a', up: 1 },
  {
    n: 14,
    name: 'Gold Storm',
    h: ['#c97a00', '#ffd43b', '#fffbd0'],
    a: ['#ff9d00', '#fff08a'],
    e: '#0f9d8a',
    up: 1.16,
    z: '#8fe3ff',
  },
  {
    n: 30,
    name: 'Gold Mane',
    h: ['#b86a00', '#ffbf1f', '#ffef9a'],
    a: ['#ff8c00', '#ffe04d'],
    e: '#0f9d8a',
    up: 1.12,
    z: '#8fe3ff',
    mane: 1,
  },
  { n: 60, name: 'Crimson', h: ['#7d0a24', '#e0214a', '#ff8a9a'], a: ['#ff3b1f', '#ffb05c'], e: '#d11238', up: 0.92 },
  { n: 100, name: 'Azure', h: ['#0a4fc4', '#2fb4ff', '#c9f4ff'], a: ['#1677ff', '#7fe6ff'], e: '#0b6fe0', up: 1.06 },
  {
    n: 200,
    name: 'Silver',
    h: ['#7583a3', '#d5deef', '#ffffff'],
    a: ['#a58bff', '#f4f0ff'],
    e: '#8d9dc4',
    up: 1.1,
    z: '#d8c8ff',
  },
];

const SFX_FONT =
  'data:font/woff2;base64,d09GMgABAAAAAATcAA8AAAAACcwAAASJAAEBRwAAAAAAAAAAAAAAAAAAAAAAAAAAGyAcMAZgAGQRCAqFIIQ5ATYCJAMgCxIABCAFiAoHIBckGBIbTggoHoNte+kJWzplqykmPOWJePh37Hfftm+ISMMjWbUEcuJ0miZCsSSaAv7/f6fdyaTgTCqm8jQVU/Ils1CgYiYstYC+9uwX6NZrfskExNh8XBMlcN28c0SvNEoRm+W0leJty/P//2rajUa881oswAg3kT/T9jvLSstqjQ59bVsMAsxm1ZYNPOCyNIGOB5K4tDdU9XaEtGpm9klu/DcLNBnhAxtslCGwVOD/H4DIMyca/jinbau+AXx2EiMDPgpwzqHrsQLMSCfONGB30o0FQSASUBGyYfLtAJZnpRWQza/+Gdf+LwDlgPGBgFQLTgETcCRk9MAFenAdAR1IOCbru6iD1BHqGvWC+vz/P/3a/6/v0XDFcNlw2rD/sCNgWi2E2qEJ1EEHpH8GogFA0WRzdSehGjW3tnJIEYOTU8whacdtbxK1iFt6xXal1CqKvAW07Q9IfAcTQRA9zR7jhW0xY6L+cUq8/Y7vpOjtVM7iO/Sdm18jjCYm0MRTpJqast6O9fpPrl2/t09JObZ33jA7eHgmEis5XbIIq+2i0ImJBcvcuueIfqqA9nO/dycGuU+633m4Jz5zJyb323vQBmBkpYHPFNbahNmkO/8/9iLRiQON3vMYUshnh66V85wI3ZCAYRfSkYSEt14oKOQiG163+LzH4m+H7ELRz0DKo7IzLs7ZH3LhR84dOBiw0P5Wtyrhm+fq3GOScGbjiS8UnVQpoM+Qqw4afZCj67GBN4ZqVbFz5U0HP6HI8SCvoUIQm9fMPTc0wxVSH00Bamd0q9g5KdPDfCen8occ7ieS232BLSoifwpVugUWO1UeTXUoDy6rdAup4JVAXE9UeXNPSkFeiTC9Nk7v623y6HoZdDpkRzdJnp5nFfMa+lPTz6G3V1x2p3kFuVA/Pe3ogPXtUesj5nt8lLSoOv0vCeVhwNvb5pZT3vaOF676KrHhnmzMNqoInP++/y0ABCJQeM3ols4l0v8sbfC3gPf5BAJ8hA6k/R3+99TCmtsF1CQQlAPXBeh8kUh/Lw//oGo99JYnAolCuEIHWmsdSOADk0o+RXNYCAkD892PgSLQ6gQuwlbAKSAojNlNSZsbypbcp2Ih4EEVQ4EiqpoJSKmuI7AktEHNpgJbqMVe4CK1BvyD5GVtFkMCuVharfQ0VNSM+AQoVONDNBSBeRQaSC4vxDJS05Dhq6LHqqMgY8QnZJKoLD0DZENt7Yy0DFLFiKGikd1sIhVNhtUohkEriXombRQYMfYOlvXCjgmsxFCoaaiY0rvrxYpGoSRII4SUqpBmnrBYEgWTbFzGh4aY4uWbNFgM/gnT2qugrNENhsA0jJo9CzNS0A8V/47TWTRlDBUFuzKM+GqxlIyaSegp8GXZBp1iuJuBghyfCUNOQY/P+IOYRaNYmXvQLjL2i2U2iBzppowSP3L09tRJNYkmlNW8qyHVwCdczKolSmoIVROMQepQ9z4TBjJ6GlpGBtEMNBpEY+mpxKhUoExbxbWY/2cExMjDfv9s8beX5u/TPz/uCmZB5MFbWqT5/wW5Xp8sIwc='; // Dela Gothic One (OFL), only the letters used

export function createFx(canvas, { calm = false, fps = 12 } = {}) {
  const ctx = canvas.getContext('2d');
  let width = 0,
    height = 0,
    scene = null,
    eased = {},
    effects = [],
    raf = 0,
    timer = 0,
    lastFrame = -1,
    lastStep = -1,
    newStep = false,
    stopped = false;
  const W = () => width,
    H = () => height;
  /** The art was designed on a phone 384 wide. */
  const unit = () => Math.max(0.85, Math.min(1.3, width / 384));
  const rnd = (s) => {
    const x = Math.sin(s * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  /** layer 'b' sits behind the trail and the fighter, 'f' in front */
  function fx(l, d, draw) {
    if (!calm) effects.push({ l, d, draw, t: performance.now() });
  }
  const poly = (c, p) => {
    c.beginPath();
    p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
  };
  function flash(col) {
    fx('f', 300, (c, k) => {
      c.globalAlpha = 0.85 * (1 - k);
      c.fillStyle = col;
      c.fillRect(0, 0, W(), H());
    });
  }
  function lines(d, x, y, r, col) {
    fx('f', d, (c, k, a, s) => {
      c.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
      c.fillStyle = col;
      for (let i = 0; i < 64; i++) {
        const q = ((i + rnd(s * 70 + i) * 0.9) / 64) * 6.283,
          w = 0.006 + rnd(s * 31 + i) * 0.02,
          o = r + 60 + rnd(s * 17 + i) * 130;
        poly(c, [
          [x + Math.cos(q) * o, y + Math.sin(q) * o],
          [x + Math.cos(q - w) * 760, y + Math.sin(q - w) * 760],
          [x + Math.cos(q + w) * 760, y + Math.sin(q + w) * 760],
        ]);
        c.fill();
      }
    });
  }
  function flameShape(c, x, y, p, s, o) {
    const N = 26,
      P = [];
    for (let i = 0; i <= N; i++) {
      const q = Math.PI * (1.22 - (1.44 * i) / N),
        tip = i % 2,
        up = Math.max(0, Math.sin(q)),
        R = (tip ? 1.14 + rnd(s * 13 + i + o) * 0.34 : 0.88) * p,
        h = 1 + up * (0.5 + (tip ? rnd(s * 7 + i + o) * 0.55 : 0));
      P.push([x + Math.cos(q) * 150 * R * (1 - 0.22 * up), y + 70 * p - Math.sin(q) * 170 * R * h]);
    }
    c.beginPath();
    c.moveTo(...P[0]);
    for (let i = 1; i < P.length; i++) {
      const [a, b] = P[i - 1],
        [e, f] = P[i];
      c.quadraticCurveTo((a + e) / 2 + (x - (a + e) / 2) * 0.1, (b + f) / 2 + 8, e, f);
    }
    c.quadraticCurveTo(x, y + 190 * p, ...P[0]);
    c.fill();
  }
  /** Flickering spiked aura with sparks. */
  function drawAura(c, X, Y, p, [o, m], al, a, s) {
    c.globalAlpha = al;
    c.fillStyle = o;
    flameShape(c, X, Y, p, s, 0);
    c.globalAlpha = al * 0.75;
    c.fillStyle = m;
    flameShape(c, X, Y + 12, p * 0.84, s, 40);
    c.globalAlpha = 0.86;
    c.fillStyle = '#071126';
    flameShape(c, X, Y + 20, p * 0.7, s, 80);
    c.globalAlpha = al;
    c.fillStyle = m;
    for (let i = 0; i < 14; i++) {
      const z = (a / 900 + rnd(i)) % 1,
        w = 2 + rnd(i + 9) * 4;
      c.fillRect(X + (rnd(i + 3) - 0.5) * 330 * p, Y + 150 * p - z * 430 * p, w * (1 - z), w * 5 * (1 - z));
    }
    c.globalAlpha = 1;
  }
  function bolts(d, x, y, r) {
    fx('f', d, (c, k, a, s) => {
      for (let b = 0; b < 4; b++) {
        const q = rnd(s * 3 + b) * 6.283,
          P = [[x + Math.cos(q) * r * 0.7, y + Math.sin(q) * r * 0.7]];
        for (let i = 1; i < 12; i++) {
          const t = q + (rnd(s * 11 + b * 17 + i) - 0.5) * 0.62,
            m = r * (0.7 + i * 0.085);
          P.push([x + Math.cos(t) * m, y + Math.sin(t) * m]);
        }
        c.lineJoin = 'miter';
        for (const [w, z] of [
          [9, '#4fc3ff66'],
          [3, '#fff'],
        ]) {
          c.lineWidth = w;
          c.strokeStyle = z;
          c.beginPath();
          P.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
          c.stroke();
        }
      }
    });
  }
  function cracks(d, x, y) {
    fx('b', d, (c, k, a) => {
      const g = Math.min(1, a / 260);
      c.lineCap = 'round';
      for (const [w, z] of [
        [11, '#8b0f1f'],
        [6, '#000'],
        [1.6, '#ff6b78'],
      ])
        for (let b = 0; b < 11; b++) {
          let q = (b / 11) * 6.283 + rnd(b) * 0.4,
            X = x + Math.cos(q) * 24,
            Y = y + Math.sin(q) * 24;
          for (let i = 0; i < 9 * g; i++) {
            const t = q + (rnd(b * 20 + i) - 0.5) * 1.3,
              l = 34 + rnd(b * 9 + i) * 24,
              nx = X + Math.cos(t) * l,
              ny = Y + Math.sin(t) * l;
            c.lineWidth = Math.max(1, w * (1 - i / 10));
            c.strokeStyle = z;
            c.beginPath();
            c.moveTo(X, Y);
            c.lineTo(nx, ny);
            c.stroke();
            if (i % 3 === 1) {
              const u = t + (rnd(b + i) > 0.5 ? 0.9 : -0.9);
              c.beginPath();
              c.moveTo(nx, ny);
              c.lineTo(nx + Math.cos(u) * 32, ny + Math.sin(u) * 32);
              c.stroke();
            }
            X = nx;
            Y = ny;
          }
        }
    });
  }
  function star(d, x, y, col, z = 1) {
    fx('f', d, (c, k, a, s) => {
      const g = Math.min(1, a / 130) * z,
        f = k > 0.75 ? (1 - k) / 0.25 : 1;
      c.globalAlpha = f;
      for (const [m, q] of [
        [1.12, '#05070d'],
        [1, col],
        [0.72, '#ffd166'],
      ]) {
        const P = [];
        for (let i = 0; i < 36; i++) {
          const r = (i % 2 ? 0.58 : 0.9 + rnd(i + (s % 3)) * 0.38) * 178 * g * m,
            t = (i / 36) * 6.283;
          P.push([x + Math.cos(t) * r * 1.02, y + Math.sin(t) * r * 0.86]);
        }
        c.fillStyle = q;
        poly(c, P);
        c.fill();
      }
      c.fillStyle = '#05070d30';
      for (let i = -9; i < 10; i++)
        for (let j = -8; j < 9; j++) {
          const r = Math.hypot(i, j);
          if (r < 9 * g) {
            c.beginPath();
            c.arc(x + i * 11 * g + (j % 2) * 5, y + j * 10 * g, r * 0.4 * g, 0, 7);
            c.fill();
          }
        }
    });
  }
  function burst(x, y, col, m) {
    const P = Array.from({ length: m }, (_, i) => {
      const q = Math.random() * 6.283,
        s = 90 + Math.random() * 420;
      return [Math.cos(q) * s, Math.sin(q) * s, 3 + Math.random() * 7, q];
    });
    fx('f', 900, (c, k) => {
      c.fillStyle = col;
      c.globalAlpha = 1 - k;
      const e = 1 - (1 - k) ** 3;
      for (const [a, b, z, q] of P) {
        c.save();
        c.translate(x + a * e * 0.6, y + b * e * 0.6 + 90 * k * k);
        c.rotate(q + k * 7);
        poly(c, [
          [-z, z * 0.5],
          [0, -z],
          [z, z * 0.6],
        ]);
        c.fill();
        c.restore();
      }
    });
  }
  function rocks(d) {
    fx('b', d, (c, k, a) => {
      for (let i = 0; i < 20; i++) {
        const z = ((a / 1700) * (0.5 + rnd(i)) + rnd(i + 50)) % 1,
          x = rnd(i + 7) * W(),
          y = H() + 20 - z * (H() + 60),
          r = 5 + rnd(i + 2) * 15;
        c.save();
        c.translate(x, y);
        c.rotate(rnd(i) * 6 + (a / 900) * (rnd(i + 4) - 0.5) * 4);
        c.globalAlpha = Math.min(1, k * 6);
        const P = [0, 1, 2, 3, 4, 5].map((j) => {
          const q = (j / 6) * 6.283,
            m = r * (0.7 + rnd(i * 9 + j) * 0.5);
          return [Math.cos(q) * m, Math.sin(q) * m];
        });
        c.fillStyle = '#3b4a68';
        poly(c, P);
        c.fill();
        c.fillStyle = '#ffcf6b';
        poly(c, [P[2], P[3], P[4], [0, 0]]);
        c.globalAlpha *= 0.55;
        c.fill();
        c.restore();
      }
    });
  }
  function shadows(d) {
    fx('b', d, (c, k, a, s) => {
      const F = [
        [52, 1],
        [332, 1],
        [122, 0.8],
        [262, 0.8],
        [192, 0.66],
      ];
      F.reverse().forEach(([x, z], i) => {
        const g = Math.min(1, Math.max(0, (a - i * 140) / 700)),
          e = 1 - (1 - g) ** 3,
          y = H() - 250 * z * e + 18,
          X = (x * W()) / 384;
        c.fillStyle = i < 1 ? '#1a1140' : i < 3 ? '#120b30' : '#0a061f';
        c.strokeStyle = '#7d55ff';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(X - 88 * z, H() + 9);
        c.lineTo(X - 86 * z, y + 118 * z);
        c.quadraticCurveTo(X - 80 * z, y + 84 * z, X - 36 * z, y + 72 * z);
        c.lineTo(X - 34 * z, y + 30 * z);
        c.quadraticCurveTo(X - 24 * z, y - 8 * z, X, y - 26 * z);
        c.quadraticCurveTo(X + 24 * z, y - 8 * z, X + 34 * z, y + 30 * z);
        c.lineTo(X + 36 * z, y + 72 * z);
        c.quadraticCurveTo(X + 80 * z, y + 84 * z, X + 86 * z, y + 118 * z);
        c.lineTo(X + 88 * z, H() + 9);
        c.fill();
        c.stroke();
        if (g > 0.7) {
          c.fillStyle = '#d9c7ff';
          for (const m of [-1, 1]) {
            poly(c, [
              [X + m * 5 * z, y + 36 * z],
              [X + m * 20 * z, y + 27 * z],
              [X + m * 17 * z, y + 38 * z],
            ]);
            c.fill();
          }
        }
      });
      for (let i = 0; i < 20; i++) {
        const z = (a / 2300 + rnd(i)) % 1;
        c.globalAlpha = 0.3 * (1 - z);
        c.fillStyle = '#5a35d6';
        c.beginPath();
        c.arc(rnd(i + 8) * W() + Math.sin(a / 500 + i) * 12, H() - z * 330, 8 + 26 * z, 0, 7);
        c.fill();
      }
    });
  }
  function slash(d) {
    fx('f', d, (c, k) => {
      const g = Math.min(1, k * 3.2),
        w = 26 * (1 - k) ** 1.5,
        x0 = W() + 30,
        y0 = 110,
        x1 = x0 + (-60 - W()) * g,
        y1 = y0 + 520 * g;
      c.fillStyle = '#4fc3ff';
      poly(c, [
        [x0, y0],
        [(x0 + x1) / 2 - w, (y0 + y1) / 2 - w],
        [x1, y1],
        [(x0 + x1) / 2 + w, (y0 + y1) / 2 + w],
      ]);
      c.fill();
      c.fillStyle = '#fff';
      poly(c, [
        [x0, y0],
        [(x0 + x1) / 2 - w * 0.5, (y0 + y1) / 2 - w * 0.5],
        [x1, y1],
        [(x0 + x1) / 2 + w * 0.5, (y0 + y1) / 2 + w * 0.5],
      ]);
      c.fill();
    });
  }

  /** Manga sound word. `up` stacks the letters and makes them rumble. */
  function word(t, x, y, size, up = false, ms = 1150) {
    fx('f', ms, (c, k, a, s) => {
      const z = up ? 1 : k < 0.16 ? 3.4 - 2.4 * (k / 0.16) : k > 0.8 ? 1 + (k - 0.8) * 1.25 : 1;
      c.globalAlpha = up ? 1 : k < 0.16 ? k / 0.16 : k > 0.8 ? (1 - k) / 0.2 : 1;
      c.translate(x + (up ? (s % 2 ? 2 : -2) : 0), y + (up ? (s % 2 ? -2 : 1) : 0));
      c.rotate(up ? 0.105 + (s % 2 ? 0.017 : -0.017) : -0.21);
      c.scale(z, z);
      c.font = `${size}px SfxWords, "Hiragino Kaku Gothic Std", "Noto Sans CJK JP", sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.lineWidth = size * 0.12;
      c.strokeStyle = '#05070d';
      c.fillStyle = '#fff';
      const L = up ? [...t] : [t];
      for (const pass of [0, 1])
        L.forEach((ch, i) => {
          const yy = up ? (i - (L.length - 1) / 2) * size * 1.04 : 0;
          pass ? c.fillText(ch, 0, yy) : c.strokeText(ch, 0, yy);
        });
    });
  }
  /** Two auras rush together. */
  function fuse(d, x, y) {
    fx('b', d, (c, k, a, s) => {
      const o = 118 * (1 - k ** 4);
      drawAura(c, x - o, y, 0.55, ['#1f7dff', '#8fdcff'], 0.8, a, s);
      drawAura(c, x + o, y, 0.55, ['#6a3fe0', '#c7a6ff'], 0.8, a, s);
    });
  }
  /* Water, flame and wind trails: ink outline, flat colour bands, curling edges. */
  const INK = '#050a18',
    K = {
      water: ['#0d3f9a', '#1f7fdc', '#7fd0ff', '#ffffff'],
      flame: ['#a3160f', '#f0521a', '#ffa928', '#fff0a8'],
      wind: ['#0a5a48', '#17a07a', '#7af0c4', '#f2fff9'],
    };
  /* a path is f(k) for k from 0 to 1, giving [x, y, outward angle] */
  const mk = (g, n = 90) => {
    const T = [];
    let len = 0;
    for (let i = 0; i <= n; i++) {
      const k = i / n,
        [x, y] = g(k),
        [u, w] = g(k + 0.002),
        [a, b] = g(k - 0.002);
      T.push([x, y, Math.atan2(w - b, u - a) - Math.PI / 2]);
      if (i) len += Math.hypot(x - T[i - 1][0], y - T[i - 1][1]);
    }
    const f = (k) => {
      const z = Math.max(0, Math.min(0.9999, k)) * n,
        i = Math.floor(z),
        h = z - i,
        A = T[i],
        B = T[i + 1];
      let d = B[2] - A[2];
      d -= Math.round(d / 6.28319) * 6.28319;
      return [A[0] + (B[0] - A[0]) * h, A[1] + (B[1] - A[1]) * h, A[2] + d * h];
    };
    f.len = len;
    return f;
  };
  const off = ([x, y, q], o) => [x + Math.cos(q) * o, y + Math.sin(q) * o];
  /* a closed band along the path up to v; w0 and w1 are its edges as shares of the full width */
  function band(c, f, v, wd, w0, w1, col, wob, k0 = 0) {
    const N = Math.max(6, Math.ceil((f.len * v) / 7)),
      P = [],
      Q = [];
    for (let i = 0; i <= N; i++) {
      const k = i / N,
        m = f(k0 + (v - k0) * k),
        t = wd * Math.min(1, k * 1.5 + 0.06) * (k > 0.95 ? 1 - (k - 0.95) * 6 : 1),
        z = Math.sin((k * v * f.len) / 19 - wob) * wd * 0.09;
      P.push(off(m, t * w1 + z));
      Q.unshift(off(m, t * w0 + z));
    }
    c.fillStyle = col;
    poly(c, P.concat(Q));
    c.fill();
  }
  /* one curling wave claw, or one flame tongue, leaning along the trail */
  function curl(c, x, y, q, z, kind, grow) {
    const [ca, sa] = [Math.cos(q), Math.sin(q)],
      p = (u, o) => [x + (-sa * u + ca * o) * z, y + (ca * u + sa * o) * z];
    const path = (g) => {
      c.beginPath();
      if (kind === 'flame') {
        c.moveTo(...p(-0.62 * g, -0.3));
        c.bezierCurveTo(...p(-0.7 * g, 0.5 * g), ...p(0.1, 0.75 * g), ...p(-0.42, 1.75 * g * grow));
        c.bezierCurveTo(...p(0.55 * g, 1.25 * g), ...p(0.85 * g, 0.45 * g), ...p(0.6 * g, -0.3));
      } else {
        c.moveTo(...p(-0.95 * g, -0.3));
        c.bezierCurveTo(...p(-0.7 * g, 0.75 * g), ...p(0.2 * g, 1.35 * g * grow), ...p(0.95 * g, 0.62 * g));
        c.bezierCurveTo(...p(1.12 * g, 0.3 * g), ...p(0.86 * g, 0.06), ...p(0.64 * g, 0.26 * g));
        c.bezierCurveTo(...p(0.7 * g, 0.6 * g), ...p(0.1 * g, 0.62 * g), ...p(0.1 * g, -0.3));
      }
      c.closePath();
    };
    return { path, p };
  }
  function trail(c, f, wd, v, kind, t, s) {
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const col = K[kind];
    /* dry-brush guide */
    for (let i = 0; i < 6; i++) {
      c.strokeStyle = `rgba(127,160,215,${0.09 + 0.05 * (i % 2)})`;
      c.lineWidth = wd * (0.1 + 0.1 * rnd(i));
      c.beginPath();
      const a = rnd(i) * 0.12,
        b = 1 - rnd(i + 4) * 0.12;
      for (let j = 0; j <= 40; j++) {
        const m = off(f(a + ((b - a) * j) / 40), (i - 2.5) * wd * 0.2 * Math.min(1, j / 18 + 0.1));
        j ? c.lineTo(...m) : c.moveTo(...m);
      }
      c.stroke();
    }
    if (v <= 0.004) return;
    v = Math.min(1, v);
    const cr = [];
    for (let d = f.len * v - wd * 0.5, i = 0; d > wd * 0.7; i++) {
      const k = d / f.len,
        m = f(k),
        big = [1.55, 0.7, 1.05, 0.8][(i + 1) % 4],
        z = wd * (kind === 'wind' ? 0.4 : 0.56) * big * Math.min(1, (k / v) * 1.7 + 0.15),
        g = 1 + 0.14 * Math.sin(t / 190 + i * 1.9) + (kind === 'flame' ? rnd(s + i * 3) * 0.32 : 0);
      cr.push([curl(c, ...off(m, wd * 0.4 * Math.min(1, (k / v) * 1.5 + 0.06)), m[2], z, kind, g), z, big]);
      d -= z * (kind === 'flame' ? 1.25 : 1.75) + wd * 0.12;
    }
    cr.reverse();
    c.strokeStyle = INK;
    c.lineWidth = wd * 0.2;
    for (const [u] of cr) {
      u.path(1);
      c.stroke();
    }
    band(c, f, v, wd, -0.64, 0.64, INK, t / 260);
    for (const [u, z, big] of cr) {
      c.fillStyle = col[1];
      u.path(1);
      c.fill();
      if (kind === 'flame') {
        c.fillStyle = col[2];
        u.path(0.62);
        c.fill();
        if (big > 1) {
          c.fillStyle = col[3];
          u.path(0.32);
          c.fill();
        }
      } else {
        c.fillStyle = col[2];
        u.path(0.6);
        c.fill();
        const p = u.p;
        c.lineWidth = z * 0.24;
        c.strokeStyle = col[3];
        c.beginPath();
        c.moveTo(...p(-0.55, 0.32));
        c.bezierCurveTo(...p(-0.2, 0.95), ...p(0.45, 1.02), ...p(0.84, 0.52));
        c.stroke();
        c.fillStyle = col[3];
        if (kind === 'water')
          for (const [m, o, d] of [
            [1.1, 0.95, 0.16],
            [1.42, 0.5, 0.11],
            [0.55, 1.4, 0.1],
            [1.5, 1.15, 0.07],
          ].slice(0, big > 1 ? 4 : 2)) {
            c.beginPath();
            c.arc(...p(m, o + 0.14 * Math.sin(t / 200 + m * 9)), z * d, 0, 7);
            c.fill();
          }
      }
    }
    band(c, f, v, wd, -0.52, 0.48, col[0], t / 260);
    band(c, f, v, wd, -0.34, 0.44, col[1], t / 260, v * 0.03);
    band(c, f, v, wd, kind === 'flame' ? -0.1 : 0.04, 0.3, col[2], t / 260, v * 0.07);
    /* flowing brush lines */
    for (let i = 0; i < 4; i++) {
      const o = [-0.4, -0.16, 0.38, 0.12][i],
        n = Math.max(1, Math.round((f.len * v) / 70));
      c.strokeStyle = i === 1 ? INK + 'aa' : col[3];
      c.lineWidth = wd * [0.05, 0.05, 0.07, 0.035][i];
      for (let j = 0; j < n; j++) {
        const a = (((j + rnd(i * 9 + j) * 0.6) / n + t / 4200) % 1) * v,
          b = Math.min(v * 0.97, a + 30 / f.len);
        if (a > v * 0.15 && b > a) {
          c.beginPath();
          for (let h = 0; h <= 6; h++) {
            const k = a + ((b - a) * h) / 6,
              m = off(f(k), wd * o * Math.min(1, (k / v) * 1.5 + 0.06));
            h ? c.lineTo(...m) : c.moveTo(...m);
          }
          c.stroke();
        }
      }
    }
    /* leading crest */
    const m = f(v);
    for (const [z, o, g] of [
      [1.25, -0.1, 1.15],
      [0.8, -0.5, 1],
    ]) {
      const h = curl(
        c,
        ...off(m, wd * o),
        m[2] + (o < -0.3 ? 0.5 : 0.12),
        wd * z * Math.min(1, v * 9),
        kind,
        g + 0.08 * Math.sin(t / 150),
      );
      c.strokeStyle = INK;
      c.lineWidth = wd * 0.2;
      h.path(1);
      c.stroke();
      c.fillStyle = col[o < -0.3 ? 1 : 2];
      h.path(1);
      c.fill();
      c.fillStyle = col[3];
      h.path(0.55);
      c.fill();
    }
  }
  /* streak fighter: hair, eyes and aura change with each power-up form. Asleep until both players clear */
  const SLEEP = { h: ['#141d38', '#2b3a60', '#40527f'], up: 0.55 };
  function fighter(c, x, y, r, tier, on, t, s) {
    const F = on ? FORMS[tier] : SLEEP,
      [h0, h1, h2] = F.h,
      E = (a, b) => [x + a * r, y + b * r],
      sw = (i, a) =>
        on ? Math.sin(t / 140 + i * 1.7) * a + (rnd(s + i * 5) - 0.5) * a * 0.7 : Math.sin(t / 900 + i) * a * 0.4;
    const open = (P) => {
        c.beginPath();
        P.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p)));
      },
      fill = (P, f, o) => {
        poly(c, P);
        c.closePath();
        if (o) {
          c.strokeStyle = INK;
          c.lineWidth = r * o;
          c.stroke();
        }
        if (f) {
          c.fillStyle = f;
          c.fill();
        }
      };
    c.save();
    c.lineJoin = 'round';
    c.lineCap = 'round';
    /* aura */
    if (on)
      for (const [z, col, al] of [
        [1, F.a[0], tier ? 0.95 : 0.35],
        [0.8, F.a[1], tier ? 0.8 : 0.25],
      ]) {
        const P = [],
          N = 20;
        for (let i = 0; i <= N; i++) {
          const q = Math.PI * (1.32 - (1.64 * i) / N),
            k = i % 2,
            u = Math.max(0, Math.sin(q)),
            R = (k ? 1.62 + rnd(s * 3 + i) * 0.4 : 1.25) * z * (F.z ? 1.1 : 1) * (tier ? 1 : 0.86);
          P.push(E(Math.cos(q) * R * 1.05 * (1 - 0.25 * u), 0.2 - Math.sin(q) * R * (1 + u * (k ? 0.6 : 0.38))));
        }
        c.globalAlpha = al;
        if (z === 1) {
          c.shadowColor = F.a[0];
          c.shadowBlur = r * 0.6;
        }
        fill(P, col);
        c.shadowBlur = 0;
      }
    c.globalAlpha = 1;
    /* hair behind the head */
    const up = F.up,
      tips = [
        [-1.18, -0.12],
        [-1.22, -0.82],
        [-0.82, -1.5],
        [-0.2, -2.02],
        [0.46, -1.92],
        [1.0, -1.32],
        [1.26, -0.66],
        [1.14, -0.02],
      ],
      val = [
        [-0.86, -0.38],
        [-0.7, -0.82],
        [-0.42, -1.12],
        [0.1, -1.22],
        [0.55, -1.08],
        [0.76, -0.72],
        [0.86, -0.3],
      ];
    const hair = (z, dx) => {
      const T = tips.map(([a, b], i) =>
          E(
            a * z * (up < 0.7 ? 1.06 : 1) + dx + sw(i, 0.045),
            (b < -0.3 ? -0.3 + (b + 0.3) * up : b + (up < 0.7 ? 0.22 : 0)) * z - (1 - z) * 0.5 + sw(i + 4, 0.05),
          ),
        ),
        V = val.map(([a, b]) =>
          E(a * z + dx, (b < -0.4 ? -0.4 + (b + 0.4) * (0.6 + 0.4 * up) : b) * z - (1 - z) * 0.5),
        );
      c.beginPath();
      c.moveTo(...E(-0.6 * z + dx, 0.25));
      c.lineTo(...T[0]);
      for (let i = 0; i < 7; i++) {
        const v = V[i],
          b = T[i + 1],
          a = T[i];
        c.quadraticCurveTo((a[0] + v[0]) / 2 + (x - a[0]) * 0.06, (a[1] + v[1]) / 2 - r * 0.02, ...v);
        c.quadraticCurveTo((v[0] + b[0]) / 2 - r * 0.1 * Math.sign(b[0] - x), (v[1] + b[1]) / 2, ...b);
      }
      c.lineTo(...E(0.6 * z + dx, 0.25));
      c.closePath();
    };
    if (F.mane)
      for (const m of [-1, 1])
        fill(
          [
            [0.4, -0.6],
            [1.5, -0.1],
            [1.3, 0.2],
            [1.85, 0.7],
            [1.45, 0.74],
            [1.8, 1.5],
            [1.2, 1.22],
            [1.0, 1.66],
            [0.4, 0.9],
          ].map(([a, b], i) => E(m * a + sw(i, 0.03), b + sw(i + 2, 0.03))),
          h0,
          0.2,
        );
    if (F.mane)
      for (const m of [-1, 1])
        fill(
          [
            [0.4, -0.5],
            [1.36, 0],
            [1.16, 0.24],
            [1.6, 0.66],
            [1.28, 0.76],
            [1.55, 1.3],
            [1.1, 1.06],
            [0.94, 1.4],
            [0.4, 0.8],
          ].map(([a, b], i) => E(m * a + sw(i, 0.03), b + sw(i + 2, 0.03))),
          h1,
        );
    hair(1, 0);
    c.strokeStyle = INK;
    c.lineWidth = r * 0.22;
    c.stroke();
    c.fillStyle = h0;
    c.fill();
    hair(0.86, 0.02);
    c.fillStyle = h1;
    c.fill();
    for (const [a, b, w, l] of [
      [-0.5, -0.75, 0.11, 0.42],
      [-0.08, -0.92, 0.13, 0.62],
      [0.42, -0.85, 0.11, 0.5],
    ])
      fill([E(a - w, b), E(a - w * 0.2, b - l * up), E(a + w, b)], h2);
    /* face */
    const skin = on ? '#ffd3ad' : '#6d7694',
      shade = on ? '#e79a72' : '#555e7e';
    fill(
      [
        [-0.66, -0.5],
        [-0.66, 0.12],
        [-0.4, 0.62],
        [0, 0.9],
        [0.4, 0.62],
        [0.66, 0.12],
        [0.66, -0.5],
      ].map((p) => E(...p)),
      skin,
      0.17,
    );
    fill(
      [
        [0.66, -0.4],
        [0.66, 0.12],
        [0.4, 0.62],
        [0, 0.9],
        [0.3, 0.3],
        [0.42, -0.4],
      ].map((p) => E(...p)),
      shade,
    );
    /* eyes and brows */
    const blink = on && t % 3400 < 130;
    for (const m of [-1, 1]) {
      const e = (a, b) => E(m * a, b);
      if (!on || blink) {
        c.strokeStyle = INK;
        c.lineWidth = r * 0.09;
        c.beginPath();
        c.moveTo(...e(0.16, 0.1));
        c.quadraticCurveTo(...e(0.34, 0.2), ...e(0.54, 0.06));
        c.stroke();
        continue;
      }
      fill([e(0.12, 0.1), e(0.58, -0.12), e(0.54, 0.14), e(0.24, 0.2)], '#fff', 0.07);
      fill([e(0.27, 0.02), e(0.44, -0.06), e(0.42, 0.17), e(0.29, 0.18)], F.e);
      c.strokeStyle = tier ? h0 : INK;
      c.lineWidth = r * 0.15;
      c.beginPath();
      c.moveTo(...e(0.07, 0.03));
      c.lineTo(...e(0.62, -0.25));
      c.stroke();
    }
    /* scarf over the mouth, with a loose end */
    const sc = on ? ['#5a1fc4', '#8b5cff'] : ['#262f52', '#39466f'];
    fill(
      [
        [0.45, 0.75],
        [1.15, 0.62 + sw(1, 0.06)],
        [1.75, 0.86 + sw(2, 0.12)],
        [1.5, 1.0],
        [1.8, 1.22 + sw(3, 0.12)],
        [1.05, 1.12],
        [0.4, 1.1],
      ].map((p) => E(...p)),
      sc[0],
      0.14,
    );
    fill(
      [
        [-0.68, 0.34],
        [0, 0.5],
        [0.68, 0.34],
        [0.78, 0.98],
        [0, 1.3],
        [-0.78, 0.98],
      ].map((p) => E(...p)),
      sc[0],
      0.17,
    );
    fill(
      [
        [-0.62, 0.42],
        [0, 0.58],
        [0.62, 0.42],
        [0.4, 0.74],
        [-0.1, 0.82],
        [-0.66, 0.68],
      ].map((p) => E(...p)),
      sc[1],
    );
    /* fringe */
    const B =
      up < 0.7
        ? [
            [-0.8, -0.62],
            [-0.78, 0.1],
            [-0.58, -0.38],
            [-0.4, -0.16],
            [-0.2, -0.44],
            [0, -0.02],
            [0.16, -0.42],
            [0.42, -0.18],
            [0.56, -0.4],
            [0.78, 0.1],
            [0.8, -0.62],
            [0, -1],
          ]
        : [
            [-0.8, -0.62],
            [-0.78, 0.12],
            [-0.56, -0.36],
            [-0.34, -0.5],
            [-0.12, -0.14],
            [-0.02, -0.5],
            [0.2, -0.3],
            [0.3, -0.54],
            [0.56, -0.36],
            [0.78, 0.12],
            [0.8, -0.62],
            [0, -1],
          ];
    fill(
      B.map((p) => E(...p)),
      h1,
    );
    c.strokeStyle = INK;
    c.lineWidth = r * 0.09;
    open(B.slice(1, 10).map((p) => E(...p)));
    c.stroke();
    /* lightning and rising sparks */
    if (on && F.z)
      for (let i = 0; i < 3; i++)
        if (rnd(Math.floor(s / 2) * 3 + i) > 0.35) {
          const m = i % 2 ? 1 : -1,
            P = [];
          let a = m * (1 + rnd(s + i) * 0.5),
            b = -1.5 + rnd(s * 2 + i) * 1.6;
          for (let k = 0; k < 5; k++) {
            P.push(E(a, b));
            a += (k % 2 ? 0.3 : -0.22) * m;
            b += 0.22;
          }
          open(P);
          c.strokeStyle = INK;
          c.lineWidth = r * 0.17;
          c.stroke();
          c.strokeStyle = F.z;
          c.lineWidth = r * 0.08;
          c.stroke();
        }
    if (on && tier) {
      c.fillStyle = F.a[1];
      for (let i = 0; i < 7; i++) {
        const z = (t / 900 + rnd(i + 2)) % 1,
          h = r * 0.09 * (1 - z);
        c.fillRect(x + (i % 2 ? 1 : -1) * (1.15 + rnd(i + 7) * 0.5) * r, y + (1.1 - z * 3) * r, h, h * 3.5);
      }
    }
    c.restore();
  }
  /* sword guard in the middle */
  function guard(c, x, y, r, on, t) {
    c.save();
    c.translate(x, y);
    if (on) {
      c.fillStyle = '#ff8a2a55';
      for (let i = 0; i < 16; i++) {
        c.rotate(Math.PI / 8);
        poly(c, [
          [-r * 0.13, -r * 0.9],
          [0, -r * (1.28 + 0.12 * Math.sin(t / 180 + i * 2))],
          [r * 0.13, -r * 0.9],
        ]);
        c.fill();
      }
    }
    const P = (m, f) => {
      c.beginPath();
      for (let i = 0; i <= 80; i++) {
        const q = (i / 80) * 6.283,
          d = r * m * (1 + 0.085 * Math.cos(q * 5 + Math.PI));
        i ? c.lineTo(Math.cos(q) * d, Math.sin(q) * d) : c.moveTo(d, 0);
      }
      c.closePath();
      c.fillStyle = f;
      c.fill();
    };
    P(1.1, INK);
    P(1, on ? '#e0962e' : '#33466c');
    P(0.86, on ? '#7a3410' : '#131f3a');
    for (let i = 0; i < 5; i++) {
      c.save();
      c.rotate((i / 5) * 6.283 - 0.314);
      c.fillStyle = on ? '#ffd166' : '#4a628f';
      c.beginPath();
      c.moveTo(0, -r * 0.3);
      c.bezierCurveTo(r * 0.3, -r * 0.42, r * 0.2, -r * 0.76, -r * 0.12, -r * 0.76);
      c.bezierCurveTo(r * 0.03, -r * 0.6, -r * 0.06, -r * 0.46, 0, -r * 0.3);
      c.fill();
      c.restore();
    }
    c.fillStyle = INK;
    poly(c, [
      [0, -r * 0.3],
      [r * 0.13, 0],
      [0, r * 0.3],
      [-r * 0.13, 0],
    ]);
    c.fill();
    c.strokeStyle = on ? '#fff0a8' : '#6d86b5';
    c.lineWidth = r * 0.05;
    c.stroke();
    c.restore();
  }

  /** Two beams pushing against each other; `share` is how much of the width is ours. */
  function drawBeams(c, share, a, s) {
    const w = width,
      y = height / 2,
      m = w * (share + 0.012 * Math.sin(a / 130) + 0.008 * Math.sin(a / 47));
    const beam = (from, to, o, i, sd) => {
      for (const [h, col] of [
        [30, o],
        [19, i],
        [8, '#fff'],
      ]) {
        const P = [],
          B = [];
        for (let j = 0; j <= 12; j++) {
          const X = from + ((to - from) * j) / 12,
            e = h * (0.62 + (0.38 * j) / 12) + (rnd(s * 5 + j + sd + h) - 0.5) * h * 0.45;
          P.push([X, y - e]);
          B.unshift([X, y + e]);
        }
        c.fillStyle = col;
        poly(c, P.concat(B));
        c.fill();
      }
    };
    beam(-4, m, '#1f7dff', '#8fdcff', 1);
    beam(w + 4, m, '#6a3fe0', '#c7a6ff', 60);
    for (const [R, col] of [
      [58, '#ffe9a8'],
      [42, '#fff'],
    ]) {
      const P = [];
      for (let j = 0; j < 22; j++) {
        const t = (j / 22) * 6.283,
          d = R * (j % 2 ? 0.5 : 0.8 + rnd(s * 3 + j) * 0.4);
        P.push([m + Math.cos(t) * d, y + Math.sin(t) * d]);
      }
      c.fillStyle = col;
      poly(c, P);
      c.fill();
    }
    c.strokeStyle = '#fff';
    c.lineWidth = 2;
    for (let j = 0; j < 9; j++) {
      const t = rnd(s * 9 + j) * 6.283,
        d = 30 + rnd(s + j) * 40;
      c.beginPath();
      c.moveTo(m + Math.cos(t) * d, y + Math.sin(t) * d);
      c.lineTo(m + Math.cos(t) * (d + 16), y + Math.sin(t) * (d + 16));
      c.stroke();
    }
  }

  /** Six player stats spreading towards the corners. Designed on 340 x 312, centred on 170, 150. */
  function drawRadar(c, q, t, s) {
    const k = width / 340,
      R = 104,
      at = (i, v) => {
        const a = -Math.PI / 2 + (i * Math.PI) / 3;
        return [170 + (R * v * Math.cos(a)) / 100, 150 + (R * v * Math.sin(a)) / 100];
      },
      six = [0, 1, 2, 3, 4, 5],
      mine = six.map((i) => ease(`v${i}`, q.values[i], 0.16)),
      ink = (col, w) => {
        c.strokeStyle = col;
        c.lineWidth = w;
        c.stroke();
      };
    c.scale(k, k);
    c.lineJoin = 'round';
    [100, 80, 60, 40, 20].forEach((v, j) => {
      poly(c, six.map((i) => at(i, v)));
      c.fillStyle = j % 2 ? '#0a1730' : '#0e2044';
      c.fill();
      ink('#2b5796', j ? 1 : 2);
    });
    for (const i of six) {
      c.beginPath();
      c.moveTo(170, 150);
      c.lineTo(...at(i, 100));
      ink('#2b5796', 1);
    }
    if (q.compare) {
      poly(c, six.map((i) => at(i, ease(`c${i}`, q.compare[i], 0.16))));
      c.fillStyle = '#a07bff33';
      c.fill();
      c.setLineDash([5, 4]);
      ink('#a07bff', 2);
      c.setLineDash([]);
    }
    // The aura licks past the edge, so the shape looks alive.
    const rough = [];
    for (const i of six) {
      const [x, y] = at(i, mine[i]),
        [a, b] = at((i + 1) % 6, mine[(i + 1) % 6]);
      for (let j = 0; j < 6; j++) {
        const u = j / 6,
          X = x + (a - x) * u,
          Y = y + (b - y) * u,
          out = j ? 1 + (4 + rnd(s * 3 + i * 7 + j) * 7) / Math.max(30, Math.hypot(X - 170, Y - 150)) : 1.03;
        rough.push([170 + (X - 170) * out, 150 + (Y - 150) * out]);
      }
    }
    poly(c, rough);
    c.fillStyle = '#4fc3ff3d';
    c.fill();
    const g = c.createRadialGradient(170, 150, 0, 170, 150, R);
    g.addColorStop(0, '#1b6fd67a');
    g.addColorStop(1, '#7fe0ffe0');
    poly(c, six.map((i) => at(i, mine[i])));
    c.fillStyle = g;
    c.fill();
    ink('#c9f1ff', 2.5);
    for (const i of six) {
      const [x, y] = at(i, mine[i]),
        on = i === q.pick;
      c.beginPath();
      c.arc(x, y, on ? 6 + Math.sin(t / 220) : 4, 0, 6.283);
      c.fillStyle = on ? '#ffd166' : '#fff';
      c.fill();
    }
  }

  /** The coach's mask and voice. Designed on 340 x 128. */
  function drawCoach(c, q, t, s) {
    const loud = ease('loud', q.talking ? 1 : 0, 0.3);
    c.translate(width / 2, height / 2);
    c.scale(height / 128, height / 128);
    c.translate(-170, -64);
    for (let i = -11; i <= 11; i++) {
      const d = Math.abs(i);
      if (d < 3) continue;
      const calmWave = 8 + 34 * Math.abs(Math.sin((i + 11) * 1.7)) * (1 - d / 15),
        h = calmWave * (0.55 + 0.1 * Math.sin(t / 500 + i) + loud * (0.2 + 1.3 * rnd(s * 5 + i)));
      c.fillStyle = loud > 0.5 ? '#4fc3ff' : '#2f6fb8';
      c.beginPath();
      c.roundRect(170 + i * 14 - 2.5, 64 - h / 2, 5, h, 2.5);
      c.fill();
    }
    const shape = (p, fill, edge, w) => {
      poly(c, p);
      c.fillStyle = fill;
      c.fill();
      if (edge) {
        c.strokeStyle = edge;
        c.lineWidth = w;
        c.stroke();
      }
    };
    c.lineJoin = 'round';
    const both = (p, fill) => [1, -1].forEach((m) => shape(p.map(([x, y]) => [170 + m * x, y]), fill));
    both([[44, 34], [57, 12], [50, 46]], '#1c4f94');
    shape([[170, 8], [214, 34], [214, 94], [170, 120], [126, 94], [126, 34]], '#081327', '#4fc3ff', 3);
    shape([[170, 24], [200, 42], [200, 86], [170, 104], [140, 86], [140, 42]], '#12305f');
    const eye = c.createLinearGradient(0, 54, 0, 72),
      blink = !loud && Math.floor(t / 160) % 26 === 0;
    eye.addColorStop(0, '#e2f9ff');
    eye.addColorStop(1, '#2a9fff');
    both(blink ? [[25, 60], [5, 67], [6, 69], [24, 63]] : [[25, 53], [4, 63], [7, 71], [24, 65]], eye);
    shape([[170, 24], [179, 46], [170, 56], [161, 46]], '#7fdcff');
    const open = 4 + loud * 9 * rnd(s * 9);
    shape([[156, 86], [170, 90], [184, 86], [170, 90 + open]], '#7fdcff');
  }

  const FIGURE =
    'M62 40h16l2 9 22 7q9 4 10 16l5 50 5 36-10 2-9-37-9-34-2 34q2 14 3 27l-1 58-3 52H76l-3-52-3-42-3 42-3 52H49l-3-52-1-58q1-13 3-27l-2-34-9 34-9 37-10-2 5-36 5-50q1-12 10-16l22-7z';
  /** Front and back of a body with the sore spot lit, or every spot in its own colour. Designed on 310 x 270. */
  function drawBody(c, q, t) {
    const k = width / 310;
    c.scale(k, k);
    for (const x of [6, 164]) {
      c.save();
      c.translate(x, 0);
      c.fillStyle = '#12284f';
      c.strokeStyle = '#2f5a99';
      c.lineWidth = 1.2;
      for (const p of [new Path2D('M87 24a17 17 0 1 1-34 0a17 17 0 1 1 34 0z'), new Path2D(FIGURE)]) {
        c.fill(p);
        c.stroke(p);
      }
      c.restore();
    }
    for (const [x, y, rx, ry, on, picked] of q.spots) {
      if (typeof on === 'string') {
        c.beginPath();
        c.ellipse(x, y, rx, ry, 0, 0, 6.283);
        c.globalAlpha = picked ? 1 : 0.72;
        c.fillStyle = on;
        c.fill();
        c.globalAlpha = 1;
        c.strokeStyle = picked ? '#fff' : '#0a1120';
        c.lineWidth = 1.5;
        c.stroke();
        continue;
      }
      if (on) {
        c.fillStyle = '#ff54704d';
        c.beginPath();
        c.ellipse(x, y, rx + 5 + 3 * Math.sin(t / 260), ry + 5 + 3 * Math.sin(t / 260), 0, 0, 6.283);
        c.fill();
      }
      c.beginPath();
      c.ellipse(x, y, rx, ry, 0, 0, 6.283);
      c.fillStyle = on ? '#ff5470' : '#1d3f75';
      c.fill();
      c.strokeStyle = on ? '#ffd0d8' : '#4f86cc';
      c.lineWidth = 1.3;
      c.stroke();
    }
  }

  // The weekly bosses share one body. Each has its own colours, crown and glow.
  const BOSSES = [
    {
      rock: ['#6c86b8', '#22355f'],
      side: '#1d2f57',
      head: ['#8ea6d2', '#33497c'],
      eyes: '#ffd166',
      core: ['#ff9db0', '#ff3d62', '#ff5c7c', '#ffd0d8'],
      crown: ['M130 34l-22-28 36 14h16v46l-34-16z', 'M190 34l22-28-36 14h-16v46l34-16z'],
    },
    {
      rock: ['#a8584a', '#3b1826'],
      side: '#33131f',
      head: ['#d07a5c', '#6e2c35'],
      eyes: '#fff0a8',
      core: ['#ffd9a0', '#ff7a1f', '#ff9a3c', '#fff0c8'],
      crown: ['M130 36l-14-14 4-20 10 13 8-15 8 15 14-3v54l-34-16z', 'M190 36l14-14-4-20-10 13-8-15-8 15-14-3v54l34-16z'],
    },
    {
      rock: ['#9ed3ee', '#2b5b86'],
      side: '#214a72',
      head: ['#d6f1ff', '#5b93bf'],
      eyes: '#ffffff',
      core: ['#c8f6ff', '#2fc3ff', '#6fdcff', '#ffffff'],
      crown: ['M132 38l-26-6 22-6-14-22 26 14 8-18 12 20v46l-34-16z', 'M188 38l26-6-22-6 14-22-26 14-8-18-12 20v46l34-16z'],
    },
    {
      rock: ['#8f7cc8', '#2c2358'],
      side: '#251d4c',
      head: ['#b7a6ee', '#4d4088'],
      eyes: '#7fe9ff',
      core: ['#e6d8ff', '#8a5cff', '#b08cff', '#ffffff'],
      crown: ['M128 40l-8-22 6-16 8 15 26-15v62l-34-16z', 'M192 40l8-22-6-16-8 15-26-15v62l34-16z'],
    },
  ];
  const CRACKS = ['M146 112l-16-8-4-18', 'M174 112l18 10 6 20', 'M160 132l-6 18 8 22', 'M84 72l6 26-14 20', 'M232 78l-4 24 14 20'];
  let hitAt = -1e9;
  /** The boss of this week's raid, with a crack for every fifth of its strength that is gone. Designed on 320 x 190. */
  function drawBoss(c, q, t) {
    const look = BOSSES[q.look % BOSSES.length],
      hurt = ease('hurt', q.hurt, 0.12),
      beaten = q.hurt >= 1,
      k = Math.min(width / 320, height / 190),
      hit = Math.max(0, 1 - (t - hitAt) / 1000),
      put = (d, fill, alpha = 1) => {
        c.globalAlpha = alpha * (beaten ? 0.6 : 1);
        c.fillStyle = fill;
        c.fill(new Path2D(d));
        c.globalAlpha = 1;
      };
    c.translate(width / 2, height);
    c.scale(k, k);
    c.translate(-160, -190);
    c.fillStyle = '#0c1a36';
    c.fill(new Path2D('M-60 190V120l30 20 30-12 38-30 30 22 34-46 40 40 36-58 44 52 34-30 30 32 34-20 30 26 30-16v90z'));
    c.fillStyle = '#050a15';
    c.beginPath();
    c.ellipse(160, 182, 112, 9, 0, 0, 6.283);
    c.fill();
    c.translate(hit * 9 * Math.sin((t - hitAt) / 40), beaten ? 14 : -2 - 2 * Math.sin(t / 640));
    const rock = c.createLinearGradient(60, 40, 220, 180);
    rock.addColorStop(0, look.rock[0]);
    rock.addColorStop(1, look.rock[1]);
    put('M66 74l34-24 22 20-6 42-18 52-34 4-14-44z', rock);
    put('M254 74l-34-24-22 20 6 42 18 52 34 4 14-44z', look.side);
    put('M108 58l52-20 52 20 8 54-28 68h-64l-28-68z', rock);
    put('M160 38l52 20 8 54-28 68h-32z', '#0b1730', 0.45);
    put(look.crown[0], look.head[0]);
    put(look.crown[1], look.head[1]);
    if (beaten) put('M137 42l16 3-1 3-15-3zM183 42l-16 3 1 3 15-3z', '#0a1226');
    else put('M136 38l18 7-3 7-14-4zM184 38l-18 7 3 7 14-4z', look.eyes);
    put('M144 60l6-4 5 5 5-5 5 5 5-5 6 4-16 8z', '#0a1226');
    if (!beaten) {
      const beat = 34 + 2.5 * Math.sin(t / 420) + hit * 14,
        glow = c.createRadialGradient(160, 112, 0, 160, 112, beat);
      glow.addColorStop(0, '#fff');
      glow.addColorStop(0.4, look.core[0]);
      glow.addColorStop(1, `${look.core[1]}00`);
      c.globalAlpha = 0.9;
      c.fillStyle = glow;
      c.fillRect(110, 62, 100, 100);
      c.globalAlpha = 1;
    }
    const stone = new Path2D('M160 92l14 20-14 20-14-20z');
    c.fillStyle = beaten ? '#26324d' : look.core[2];
    c.fill(stone);
    c.strokeStyle = beaten ? '#3b4a6b' : look.core[3];
    c.lineWidth = 2;
    c.stroke(stone);
    c.strokeStyle = beaten ? '#0a1226' : look.core[0];
    c.lineWidth = 3;
    c.lineJoin = 'round';
    for (const d of CRACKS.slice(0, Math.round(hurt * CRACKS.length))) c.stroke(new Path2D(d));
  }

  const paths = {};
  function pathsFor(kind) {
    const key = `${kind}|${width}|${height}`;
    if (paths.key !== key) {
      const x = width / 2,
        y = height / 2;
      paths.key = key;
      paths.quest = [0, Math.PI].map((z) =>
        mk((u) => {
          const q = 2.75 + z + u * 4.35,
            R = (1.18 - 0.68 * u) * Math.min(1.2, width / 352);
          return [x + Math.cos(q) * 118 * R, y + 4 + Math.sin(q) * 82 * Math.min(R, 1.18)];
        }),
      );
    }
    return paths.quest;
  }
  function ringPath(x, y, r) {
    const key = `${x}|${y}|${r}`;
    if (paths.ringKey !== key) {
      paths.ringKey = key;
      paths.ring = mk((u) => {
        const q = -1.5 + u * 6.1,
          R = r * (1.03 - 0.07 * u);
        return [x + Math.cos(q) * R, y + Math.sin(q) * R];
      });
    }
    return paths.ring;
  }

  /** Moves a drawn value towards its target a little every frame. */
  function ease(name, to, share = 0.24) {
    const from = eased[name];
    if (from === undefined || calm) return (eased[name] = to);
    if (!newStep) return from;
    return (eased[name] = Math.abs(to - from) < 0.004 ? to : from + (to - from) * share);
  }

  function drawScene(c, t, s) {
    const q = scene;
    if (q.type === 'quest') {
      const [water, flame] = pathsFor('quest'),
        p = ease('p', q.push),
        a = ease('a', q.abs);
      trail(c, water, 21, p, 'water', t, s);
      trail(c, flame, 21, a, 'flame', t, s);
      guard(c, width / 2, height / 2 + 4, 24, p >= 1 && a >= 1, t);
    } else if (q.type === 'fighter') {
      const r = width * 0.215;
      fighter(c, width / 2, height - r * 1.75, r, q.form, q.awake, t, s);
    } else if (q.type === 'beams') {
      drawBeams(c, ease('share', q.share, 0.1), t, s);
    } else if (q.type === 'radar') {
      drawRadar(c, q, t, s);
    } else if (q.type === 'coach') {
      drawCoach(c, q, t, s);
    } else if (q.type === 'body') {
      drawBody(c, q, t);
    } else if (q.type === 'boss') {
      c.save();
      drawBoss(c, q, t);
      c.restore();
      runEffects(c, 'f', t, s);
    } else if (q.type === 'stage') {
      const k = unit();
      if (q.aura)
        drawAura(
          c,
          q.aura.x * width,
          q.aura.y * height,
          ease('power', q.aura.power, q.aura.rate) * k,
          q.aura.colors,
          q.aura.alpha,
          t,
          s,
        );
      runEffects(c, 'b', t, s);
      if (q.trail)
        trail(
          c,
          ringPath(q.trail.x * width, q.trail.y * height, q.trail.r),
          q.trail.w,
          ease('trail', q.trail.v),
          q.trail.kind,
          t,
          s,
        );
      if (q.fighter) fighter(c, q.fighter.x * width, q.fighter.y * height, q.fighter.r, q.fighter.form, true, t, s);
      runEffects(c, 'f', t, s);
    }
  }

  function runEffects(c, layer, t, s) {
    for (const e of effects) {
      if (e.l !== layer) continue;
      const a = Math.max(0, t - e.t);
      if (a >= e.d) continue;
      c.save();
      e.draw(c, a / e.d, a, s);
      c.restore();
    }
  }

  function frame(force) {
    const t = performance.now(),
      s = Math.floor(t / (1000 / 12));
    newStep = s !== lastStep;
    lastStep = s;
    effects = effects.filter((e) => t - e.t < e.d);
    // Impacts need smooth motion; everything else only changes with the hand-drawn frames.
    const tick = effects.length ? t : Math.floor(t / (1000 / fps));
    if (!force && tick === lastFrame) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      ratio = Math.min(2, window.devicePixelRatio || 1);
    if (!w || !h || !scene) return;
    lastFrame = tick;
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
    }
    width = w;
    height = h;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    drawScene(ctx, calm ? 5000 : t, calm ? 60 : s);
    ctx.restore();
  }

  function loop() {
    if (stopped) return;
    frame(false);
    raf = requestAnimationFrame(loop);
  }

  if (typeof FontFace !== 'undefined')
    new FontFace('SfxWords', `url(${SFX_FONT})`)
      .load()
      .then((f) => document.fonts.add(f))
      .catch(() => {});
  if (calm)
    timer = setInterval(() => frame(true), 250); // still pictures, redrawn only to follow size and values
  else loop();

  const x = (n) => n * width,
    y = (n) => n * height;
  /** Effects by name. Positions are shares of the width and height. */
  const plays = {
    flash: ([color]) => flash(color),
    lines: ([ms, px, py, r, color]) => lines(ms, x(px), y(py), r, color),
    bolts: ([ms, px, py, r]) => bolts(ms, x(px), y(py), r * unit()),
    cracks: ([px, py]) => cracks(1e9, x(px), y(py)),
    star: ([ms, px, py, color, size]) => star(ms, x(px), y(py), color, size),
    burst: ([px, py, color, n]) => burst(x(px), y(py), color, n),
    rocks: ([ms]) => rocks(ms),
    shadows: () => shadows(1e9),
    slash: ([ms]) => slash(ms),
    fuse: ([ms, px, py]) => fuse(ms, x(px), y(py)),
    word: ([text, px, py, size, up, ms]) => word(text, x(px), y(py), size * unit(), up, ms),
    hit: ([text, color]) => {
      hitAt = performance.now();
      flash('#ffffff');
      star(420, width * 0.5, height * 0.58, color, 0.5);
      burst(width * 0.5, height * 0.58, color, 16);
      word(text, width * 0.76, height * 0.3, 30 * unit(), false, 1300);
    },
  };

  return {
    /** What to draw. Changed values glide to their new place; `reset` starts them over. */
    set(next, reset) {
      if (reset || !scene || scene.type !== next.type) eased = {};
      if (reset) effects = [];
      for (const [k, v] of Object.entries(next.from || {})) if (eased[k] === undefined) eased[k] = v;
      scene = next;
      frame(true);
    },
    play(name, args) {
      if (!calm && width) plays[name](args);
    },
    stop() {
      stopped = true;
      cancelAnimationFrame(raf);
      clearInterval(timer);
    },
  };
}

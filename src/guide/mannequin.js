// The technique guide: an original 3D mannequin, posed by keyframes and solved with two-bone IK.
// Units are metres. The figure faces +x, up is +y and its right side is +z.
// It gets three.js (r128) handed to it: the web version loads that as its own file, and on Android the figure runs in
// a web view as text (scripts/make-guide.mjs), so this file stays plain JavaScript without imports.
export function createFigure(T) {
  const V = (x, y, z = 0) => new T.Vector3(x, y, z),
    D = Math.PI / 180,
    Z = V(0, 0, 1);
  const LO = 0.22,
    UP = 0.25,
    THIGH = 0.43,
    SHIN = 0.42,
    UARM = 0.29,
    FARM = 0.26;
  const BASE = new T.Color('#9fb2d2').convertSRGBToLinear(),
    HOT = new T.Color('#ff6a1f').convertSRGBToLinear(),
    RIGHT = '#4dffb8',
    WRONG = '#ff5c7a';
  const lin = (c) => new T.Color(c).convertSRGBToLinear();
  const dir = (a) => V(Math.sin(a * D), Math.cos(a * D)); // angle from upright, leaning forward is positive

  // ---- poses ---------------------------------------------------------------------------
  // p pelvis, a angles of lower back, upper back and head, h hands, e elbow direction, f ankles, k knee direction, t foot tilt
  const both = (o) => ({
    ...o,
    h: [o.h, [o.h[0], o.h[1], -o.h[2]]],
    e: [o.e, [o.e[0], o.e[1], -o.e[2]]],
    f: [o.f, [o.f[0], o.f[1], -o.f[2]]],
    k: [o.k, [o.k[0], o.k[1], -o.k[2]]],
    t: [o.t || 0, o.t || 0],
  });
  /** A straight body on hands or elbows, shoulders at height h, hips `sag` lower than they should be. */
  const line = (h, sag, rest) => {
    const th = Math.asin((h - 0.13) / 1.3),
      c = Math.cos(th),
      s = Math.sin(th),
      x = -1.27;
    const p = [x + 0.87 * c, 0.13 + 0.87 * s - sag],
      n = [x + 1.34 * c, 0.13 + 1.34 * s];
    const a = Math.atan2(n[0] - p[0], n[1] - p[1]) / D;
    return both({
      p,
      a: [a + sag * 110, a - sag * 110, a - 4 - sag * 60],
      f: [x, 0.13, 0.09],
      k: [0, -1, 0],
      t: -72,
      ...rest,
    });
  };
  const stand = (o) =>
    both({
      p: [0, 0.94],
      a: [0, 0, 0],
      h: [0.05, 0.85, 0.24],
      e: [-1, 0, 0.3],
      f: [0, 0.08, 0.12],
      k: [1, 0, 0.12],
      ...o,
    });
  const push = { e: [-0.75, 0.1, 0.75], h: [0.02, 0.035, 0.24] },
    elbows = { e: [-0.6, -1, 0.1], h: [0.27, 0.035, 0.17] };
  const lie = (o) =>
    both({
      p: [0, 0.12],
      a: [-90, -90, -88],
      h: [0.04, 0.04, 0.32],
      e: [0, 0, 1],
      f: [0.43, 0.08, 0.12],
      k: [0, 1, 0],
      ...o,
    });
  const crossed = { hf: 'c', h: [-0.09, 0.15, -0.1], e: [0.2, 0.2, 1] },
    behind = { hf: 'h', h: [0.02, -0.1, 0.07], e: [0.4, 0.5, 1] };
  const hinge = (o) =>
    both({
      p: [-0.2, 0.86],
      a: [72, 74, 60],
      h: [0.13, 0.46, 0.17],
      e: [-1, 0, 0.3],
      f: [0, 0.08, 0.11],
      k: [1, 0, 0.05],
      ...o,
    });
  const cup = { hf: 'c', h: [-0.17, 0.2, 0.055], e: [0, -1, 0.7], f: [0, 0.08, 0.15], k: [1, 0, 0.3] },
    rack = { hf: 'c', h: [-0.07, -0.1, 0.36], e: [-0.5, -1, 0.15], f: [0, 0.08, 0.17], k: [1, 0, 0.3] };
  const flatOn = (o) => both({ p: [0, 0.54], a: [-90, -90, -88], f: [0.47, 0.08, 0.2], k: [1, 1, 0.25], ...o });
  const step = (o, r) => ({ ...stand(o), ...r });

  const FLAT = { c: [-0.5, 0.26], d: 3.05, az: 28 },
    TALL = { c: [0, 0.92], d: 3.35, az: 38 };
  const E = {
    pushup: {
      cam: FLAT,
      mat: [-0.6, 2],
      hand: 'flat',
      hot: ['chest', 'triceps', 'delts'],
      tempo: [2, 0.4, 1.2, 0.5],
      line: 1,
      right: [line(0.57, 0, push), line(0.2, 0, push)],
      wrong: [line(0.57, 0.13, push), line(0.24, 0.1, { ...push, e: [0.1, 0.25, 1] })],
    },
    situp: {
      cam: { c: [-0.05, 0.4], d: 2.2, az: 24 },
      mat: [-0.2, 1.7],
      hot: ['abs'],
      tempo: [1.6, 0.4, 2.2, 0.4],
      right: [lie(crossed), lie({ ...crossed, a: [-28, 8, 14] })],
      wrong: [lie(behind), lie({ ...behind, a: [-46, -6, 62], f: [0.4, 0.16, 0.12], t: 14 })],
    },
    squat: {
      cam: TALL,
      wcam: 88,
      hot: ['quads', 'glutes'],
      tempo: [2.2, 0.4, 1.4, 0.5],
      yaw: 12,
      right: [
        stand({ hf: 'c', h: [-0.12, 0.3, 0.03], e: [0, -1, 0.7], f: [0, 0.08, 0.15], k: [1, 0, 0.3] }),
        stand({
          p: [-0.27, 0.47],
          a: [36, 26, 8],
          hf: 'c',
          h: [-0.12, 0.3, 0.03],
          e: [0, -1, 0.7],
          f: [0, 0.08, 0.15],
          k: [1, 0, 0.3],
        }),
      ],
      wrong: [
        stand({ hf: 'c', h: [-0.12, 0.3, 0.03], e: [0, -1, 0.7], f: [0, 0.08, 0.15], k: [1, 0, 0.3] }),
        stand({
          p: [-0.25, 0.5],
          a: [46, 58, 40],
          hf: 'c',
          h: [-0.12, 0.3, 0.03],
          e: [0, -1, 0.7],
          f: [0, 0.08, 0.15],
          k: [1, 0, -0.16],
        }),
      ],
    },
    lunge: {
      cam: { c: [0.2, 0.86], d: 3.3, az: 26 },
      hot: ['quads', 'glutes'],
      tempo: [1.8, 0.4, 1.4, 0.5],
      lift: 0.09,
      right: [
        step({ h: [0.02, 0.98, 0.25], e: [-1, 0, 1] }),
        step(
          { p: [0.36, 0.55], h: [0.36, 0.6, 0.25], e: [-1, 0, 1] },
          {
            f: [
              [0.72, 0.08, 0.1],
              [0, 0.17, -0.1],
            ],
            t: [0, -52],
          },
        ),
      ],
      wrong: [
        step({ h: [0.02, 0.98, 0.25], e: [-1, 0, 1] }),
        step(
          { p: [0.5, 0.56], a: [34, 46, 40], h: [0.86, 0.62, 0.2], e: [-1, 0, 1] },
          {
            f: [
              [0.6, 0.08, 0.1],
              [0, 0.17, -0.1],
            ],
            t: [0, -52],
          },
        ),
      ],
    },
    bridge: {
      cam: { c: [-0.05, 0.3], d: 2.2, az: 24 },
      mat: [-0.2, 1.7],
      hand: 'flat',
      hot: ['glutes', 'hams'],
      tempo: [1.4, 1, 1.8, 0.4],
      line: 1,
      right: [lie(), lie({ p: [-0.045, 0.36], a: [-121, -121, -88] })],
      wrong: [lie(), lie({ p: [-0.05, 0.42], a: [-158, -102, -84] })],
    },
    plank: {
      cam: FLAT,
      mat: [-0.6, 2],
      hand: 'flat',
      hot: ['abs', 'back'],
      tempo: [2, 0.2, 2, 0.2],
      line: 1,
      hold: 1,
      right: [line(0.35, 0, elbows), line(0.36, -0.006, elbows)],
      wrong: [line(0.35, 0.13, elbows), line(0.35, 0.15, elbows)],
    },
    press: {
      cam: { c: [0, 1.13], d: 3.75, az: 48 },
      wcam: 8,
      prop: 'z',
      hot: ['delts', 'triceps'],
      tempo: [1.6, 0.5, 2, 0.4],
      right: [stand({ h: [0.08, 1.43, 0.25], e: [0.35, -1, 0.5] }), stand({ h: [0, 1.9, 0.2], e: [0.35, -1, 0.7] })],
      wrong: [
        stand({ h: [0.08, 1.43, 0.25], e: [0.35, -1, 0.5] }),
        stand({ p: [0.09, 0.93], a: [2, -34, -10], h: [-0.02, 1.84, 0.2], e: [0.35, -1, 0.7] }),
      ],
    },
    deadlift: {
      cam: { c: [0, 0.93], d: 3.45, az: 20 },
      prop: 'z',
      hot: ['hams', 'glutes', 'back'],
      tempo: [2.4, 0.4, 1.4, 0.5],
      line: 2,
      right: [stand({ h: [0.13, 0.84, 0.17], e: [-1, 0, 0.3] }), hinge()],
      wrong: [
        stand({ h: [0.13, 0.84, 0.17], e: [-1, 0, 0.3] }),
        hinge({ p: [-0.12, 0.86], a: [38, 112, 128], h: [0.3, 0.5, 0.17] }),
      ],
    },
    row: {
      cam: { c: [0.02, 0.8], d: 3, az: 24 },
      prop: 'x',
      hot: ['back', 'biceps'],
      tempo: [1.2, 0.5, 2, 0.4],
      line: 2,
      right: [
        hinge({ p: [-0.2, 0.84], a: [58, 60, 48], h: [0.17, 0.55, 0.2] }),
        hinge({ p: [-0.2, 0.84], a: [58, 60, 48], h: [0.05, 0.9, 0.23], e: [-1, 0.5, 0.25] }),
      ],
      wrong: [
        hinge({ p: [-0.16, 0.86], a: [34, 88, 100], h: [0.24, 0.55, 0.2] }),
        hinge({ p: [-0.1, 0.9], a: [14, 44, 40], h: [0.12, 1.02, 0.25], e: [-1, 0.4, 0.8] }),
      ],
    },
    superman: {
      cam: { c: [-0.32, 0.22], d: 3.6, az: 28 },
      mat: [-0.35, 2.1],
      hand: 'flat',
      hot: ['back', 'glutes'],
      tempo: [1.6, 1, 1.8, 0.4],
      right: [
        both({
          p: [-0.35, 0.12],
          a: [90, 90, 88],
          h: [0.6, 0.05, 0.2],
          e: [0, 0.3, 1],
          f: [-1.2, 0.08, 0.1],
          k: [0, -1, 0],
          t: -170,
        }),
        both({
          p: [-0.35, 0.12],
          a: [82, 70, 72],
          h: [0.56, 0.34, 0.2],
          e: [0, 0.3, 1],
          f: [-1.18, 0.24, 0.1],
          k: [0, -1, 0],
          t: -164,
        }),
      ],
      wrong: [
        both({
          p: [-0.35, 0.12],
          a: [90, 90, 88],
          h: [0.6, 0.05, 0.2],
          e: [0, 0.3, 1],
          f: [-1.2, 0.08, 0.1],
          k: [0, -1, 0],
          t: -170,
        }),
        both({
          p: [-0.35, 0.12],
          a: [66, 40, 0],
          h: [0.4, 0.62, 0.2],
          e: [0, 0.3, 1],
          f: [-1.12, 0.4, 0.1],
          k: [0, -1, 0],
          t: -150,
        }),
      ],
    },
    pullup: {
      cam: { c: [0, 1.5], d: 3.9, az: 140 },
      bar: 2.16,
      hot: ['back', 'biceps'],
      tempo: [1.4, 0.4, 2.4, 0.5],
      right: [
        both({
          p: [0, 1.2],
          a: [0, 0, 0],
          h: [0.02, 2.14, 0.27],
          e: [0.3, -1, 0.6],
          f: [-0.1, 0.4, 0.07],
          k: [1, 0, 0],
          t: -40,
        }),
        both({
          p: [0.03, 1.66],
          a: [-10, -14, -8],
          h: [0.02, 2.14, 0.27],
          e: [0, -1, 0.5],
          f: [-0.12, 0.88, 0.07],
          k: [1, 0, 0],
          t: -40,
        }),
      ],
      wrong: [
        both({
          p: [0, 1.26],
          a: [0, 6, 20],
          h: [0.02, 2.14, 0.27],
          e: [0.3, -1, 0.6],
          f: [-0.1, 0.46, 0.07],
          k: [1, 0, 0],
          t: -40,
        }),
        both({
          p: [0.24, 1.52],
          a: [-34, -26, -62],
          h: [0.02, 2.14, 0.27],
          e: [0, -1, 0.9],
          f: [0.5, 0.98, 0.07],
          k: [1, 0.4, 0],
          t: 0,
        }),
      ],
    },
    goblet: {
      cam: TALL,
      hot: ['quads', 'glutes'],
      tempo: [2.4, 0.4, 1.4, 0.5],
      yaw: 12,
      kb: 'chest',
      line: 2,
      right: [stand(cup), stand({ p: [-0.25, 0.47], a: [28, 20, 6], ...cup })],
      wrong: [stand(cup), stand({ p: [-0.17, 0.52], a: [44, 78, 66], ...cup, f: [0, 0.13, 0.15], t: -24 })],
    },
    swing: {
      cam: { c: [0.12, 0.9], d: 3.55, az: 18 },
      hot: ['glutes', 'hams', 'back'],
      tempo: [0.8, 0.12, 0.95, 0.12],
      kb: 'hands',
      line: 2,
      always: 1,
      right: [
        stand({
          p: [-0.25, 0.8],
          a: [60, 62, 46],
          h: [-0.1, 0.56, 0.045],
          e: [0, -0.3, 1],
          f: [0, 0.08, 0.2],
          k: [1, 0, 0.25],
        }),
        stand({
          p: [0.02, 0.94],
          a: [0, 0, 0],
          h: [0.54, 1.27, 0.045],
          e: [0, -1, 0.4],
          f: [0, 0.08, 0.2],
          k: [1, 0, 0.25],
        }),
      ],
      wrong: [
        stand({
          p: [-0.2, 0.6],
          a: [26, 84, 92],
          h: [0.14, 0.5, 0.045],
          e: [0, -0.3, 1],
          f: [0, 0.08, 0.2],
          k: [1, 0, 0.25],
        }),
        stand({
          p: [0.09, 0.93],
          a: [-6, -30, -26],
          h: [0.3, 1.72, 0.045],
          e: [0, -1, 0.4],
          f: [0, 0.08, 0.2],
          k: [1, 0, 0.25],
        }),
      ],
    },
    bench: {
      cam: { c: [-0.12, 0.55], d: 2.75, az: 42 },
      hot: ['chest', 'triceps', 'delts'],
      tempo: [2.2, 0.4, 1.4, 0.5],
      prop: 'z',
      block: [-0.35, 0.42, 1.12, 0.3],
      right: [flatOn({ h: [-0.41, 1.06, 0.19], e: [0.5, -1, 1] }), flatOn({ h: [-0.34, 0.69, 0.4], e: [0.75, -1, 1] })],
      wrong: [
        flatOn({ h: [-0.41, 1.06, 0.19], e: [0, -1, 1] }),
        flatOn({ p: [0, 0.66], a: [-112, -94, -88], h: [-0.47, 0.7, 0.5], e: [-0.4, -0.6, 1.4] }),
      ],
    },
    curl: {
      cam: { c: [0, 0.95], d: 3.35, az: 42 },
      wcam: 10,
      hot: ['biceps'],
      tempo: [1.4, 0.4, 2.2, 0.5],
      prop: 'z',
      right: [stand({ h: [0.03, 0.83, 0.23], e: [-1, 0, 0.1] }), stand({ h: [0.15, 1.29, 0.22], e: [-0.25, -1, 0.1] })],
      wrong: [
        stand({ h: [0.03, 0.83, 0.23], e: [-1, 0, 0.1] }),
        stand({ p: [0.1, 0.93], a: [-6, -26, -16], h: [0.2, 1.5, 0.22], e: [0.8, -0.7, 0.3] }),
      ],
    },
    bandrow: {
      cam: { c: [0.3, 0.95], d: 3.4, az: 26 },
      hot: ['back', 'biceps'],
      tempo: [1.3, 0.5, 2, 0.4],
      band: [1.25, 1.12],
      line: 2,
      always: 1,
      right: [
        stand({ p: [-0.08, 0.89], a: [4, 2, 0], h: [0.5, 1.18, 0.13], e: [0, -1, 0.5], k: [1, 0, 0.12] }),
        stand({ p: [-0.08, 0.89], a: [4, 0, 0], h: [0.1, 1.12, 0.23], e: [-1, -0.25, 0.2], k: [1, 0, 0.12] }),
      ],
      wrong: [
        stand({ p: [-0.06, 0.88], a: [10, 26, 30], h: [0.6, 1.16, 0.13], e: [0, -1, 0.5], k: [1, 0, 0.12] }),
        stand({ p: [0.02, 0.88], a: [-16, -30, -12], h: [-0.02, 1.18, 0.27], e: [-1, 0.1, 0.7], k: [1, 0, 0.12] }),
      ],
    },
    stepup: {
      cam: { c: [0.2, 1.12], d: 4.2, az: 30 },
      hot: ['quads', 'glutes'],
      tempo: [1.7, 0.5, 1.9, 0.4],
      lift: 0.16,
      li: 1,
      block: [0.44, 0.34, 0.42, 0.56],
      right: [
        step(
          { p: [0.06, 0.9], a: [14, 12, 4], h: [0.08, 0.96, 0.25], e: [-1, 0, 1] },
          {
            f: [
              [0.4, 0.42, 0.1],
              [-0.02, 0.08, -0.1],
            ],
            t: [0, 0],
          },
        ),
        step(
          { p: [0.36, 1.28], a: [2, 0, 0], h: [0.37, 1.32, 0.25], e: [-1, 0, 1] },
          {
            f: [
              [0.4, 0.42, 0.1],
              [0.38, 0.42, -0.1],
            ],
            t: [0, 0],
          },
        ),
      ],
      wrong: [
        step(
          { p: [0.02, 0.88], a: [40, 52, 44], h: [0.44, 0.8, 0.2], e: [-1, 0, 1] },
          {
            f: [
              [0.32, 0.42, 0.1],
              [-0.02, 0.12, -0.1],
            ],
            t: [0, -30],
          },
        ),
        step(
          { p: [0.3, 1.2], a: [30, 42, 34], h: [0.6, 1.06, 0.2], e: [-1, 0, 1] },
          {
            f: [
              [0.32, 0.42, 0.1],
              [0.3, 0.42, -0.1],
            ],
            k: [
              [1, 0, -0.5],
              [1, 0, -0.12],
            ],
            t: [0, 0],
          },
        ),
      ],
    },
    backsquat: {
      cam: { c: [0, 0.95], d: 3.9, az: 32 },
      wcam: 84,
      hot: ['quads', 'glutes'],
      tempo: [2.4, 0.4, 1.6, 0.5],
      yaw: 12,
      long: 1,
      right: [stand(rack), stand({ p: [-0.27, 0.48], a: [38, 32, 12], ...rack })],
      wrong: [stand(rack), stand({ p: [-0.25, 0.5], a: [46, 62, 44], ...rack, k: [1, 0, -0.16] })],
    },
  };

  // ---- body parts ------------------------------------------------------------------------
  const ss = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const band = (x, a, b, e = 0.06) => ss(a - e, a + e, x) * (1 - ss(b - e, b + e, x));
  const at = (table, s) => {
    let i = 1;
    while (i < table.length - 1 && table[i][0] < s) i++;
    const [a, b] = [table[i - 1], table[i]],
      t = ss(0, 1, (s - a[0]) / (b[0] - a[0]));
    return a.slice(1).map((v, j) => v + (b[j + 1] - v) * t);
  };
  const SEG = 28;
  function tube(rings) {
    const g = new T.BufferGeometry(),
      n = rings * (SEG + 1),
      idx = [];
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3), 3));
    for (let r = 0; r < rings - 1; r++)
      for (let i = 0; i < SEG; i++) {
        const a = r * (SEG + 1) + i,
          b = a + SEG + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    g.setIndex(idx);
    return g;
  }
  // half width, front and back depth from the hips (0) to the neck (1)
  const TORSO = [
    [0, 0.03, 0.03, 0.03],
    [0.05, 0.12, 0.075, 0.085],
    [0.14, 0.165, 0.092, 0.122],
    [0.26, 0.158, 0.09, 0.104],
    [0.4, 0.133, 0.088, 0.082],
    [0.54, 0.146, 0.1, 0.092],
    [0.7, 0.17, 0.126, 0.106],
    [0.82, 0.172, 0.112, 0.104],
    [0.91, 0.128, 0.082, 0.088],
    [0.97, 0.07, 0.056, 0.064],
    [1, 0.054, 0.05, 0.056],
  ];
  const TR = 34;
  const torsoHeat = {
    chest: (s, f, w) => band(s, 0.62, 0.84) * ss(0.15, 0.5, f) * (1 - 0.35 * band(Math.abs(w), -0.1, 0.05, 0.05)),
    abs: (s, f, w) => band(s, 0.24, 0.6) * ss(0.4, 0.7, f),
    back: (s, f) => band(s, 0.34, 0.86) * ss(0.15, 0.5, -f),
    glutes: (s, f) => band(s, 0.05, 0.25) * ss(0, 0.4, -f),
  };
  // radius along the bone, bulge towards the front and the back of the limb
  const LIMB = {
    thigh: {
      n: THIGH,
      r: [
        [0, 0.084],
        [0.25, 0.086],
        [0.6, 0.072],
        [1, 0.054],
      ],
      b: (t, f) => (f > 0 ? 0.012 * band(t, 0.2, 0.8, 0.2) * f : -0.01 * band(t, 0.2, 0.7, 0.2) * f),
      heat: { quads: (f) => ss(0, 0.5, f), hams: (f) => ss(0.05, 0.5, -f) },
    },
    shin: {
      n: SHIN,
      r: [
        [0, 0.053],
        [0.25, 0.055],
        [0.6, 0.043],
        [1, 0.034],
      ],
      b: (t, f) => (f < 0 ? -0.018 * band(t, 0.12, 0.45, 0.12) * f : 0),
      heat: { calves: (f) => ss(0, 0.5, -f) },
    },
    uarm: {
      n: UARM,
      r: [
        [0, 0.05],
        [0.4, 0.048],
        [1, 0.038],
      ],
      b: (t, f) => 0.009 * band(t, 0.25, 0.7, 0.2) * Math.abs(f),
      heat: { triceps: (f) => ss(-0.1, 0.4, f), biceps: (f) => ss(-0.1, 0.4, -f) },
    },
    farm: {
      n: FARM,
      r: [
        [0, 0.04],
        [0.25, 0.042],
        [1, 0.026],
      ],
      b: () => 0,
      heat: {},
    },
  };
  function limb(kind) {
    const L = LIMB[kind],
      R = 16,
      g = tube(R),
      P = g.attributes.position;
    for (let r = 0; r < R; r++)
      for (let i = 0; i <= SEG; i++) {
        const t = r / (R - 1),
          q = (i / SEG) * 2 * Math.PI,
          f = Math.cos(q),
          rad = at(L.r, t)[0] + L.b(t, f);
        P.setXYZ(r * (SEG + 1) + i, f * rad, t * L.n, -Math.sin(q) * rad);
      }
    g.computeVertexNormals();
    weld(g, R);
    return g;
  }
  /** The first and last point of each ring are the same place, so they share a normal. */
  function weld(g, R) {
    const N = g.attributes.normal;
    for (let r = 0; r < R; r++) {
      const a = r * (SEG + 1),
        b = a + SEG,
        v = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
      N.setXYZ(a, v.x, v.y, v.z);
      N.setXYZ(b, v.x, v.y, v.z);
    }
  }
  const tint = (g, i, h) => {
    const c = BASE.clone().lerp(HOT, h);
    g.attributes.color.setXYZ(i, c.r, c.g, c.b);
  };

  // ---- scene ---------------------------------------------------------------------------
  let gl = null,
    scene,
    cam,
    M = {},
    box = null,
    raf = 0,
    last = 0,
    ro;
  const S = { id: 'pushup', wrong: false, t: 0, speed: 1, play: true, az: 24, el: 10, zoom: 1, phase: -1, on: null };
  function init() {
    if (gl) return true;
    try {
      gl = new T.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return false;
    }
    gl.outputEncoding = T.sRGBEncoding;
    gl.toneMapping = T.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.0;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = T.PCFSoftShadowMap;
    gl.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab';
    gl.domElement.setAttribute('role', 'img');
    scene = new T.Scene();
    cam = new T.PerspectiveCamera(30, 1, 0.1, 30);
    scene.add(new T.HemisphereLight('#cfe2ff', '#1b2c50', 0.62));
    const key = new T.DirectionalLight('#fff6ea', 1.35);
    key.position.set(1.6, 3.4, 2.6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 5;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.025;
    Object.assign(key.shadow.camera, { left: -1.9, right: 1.9, top: 2.3, bottom: -1.6, near: 0.5, far: 9 });
    const rim = new T.DirectionalLight('#4fa8ff', 1.7);
    rim.position.set(-2.4, 1.8, -2.6);
    scene.add(key, rim);
    const ground = new T.Mesh(new T.CircleGeometry(4, 48), new T.ShadowMaterial({ opacity: 0.5 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    const ring = new T.Mesh(
      new T.RingGeometry(1.42, 1.435, 96),
      new T.MeshBasicMaterial({ color: '#3f86d8', transparent: true, opacity: 0.35 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.002;
    scene.add(ground, ring);
    const skin = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.08 });
    const plain = new T.MeshStandardMaterial({ color: BASE, roughness: 0.58, metalness: 0.08 });
    const shoe = new T.MeshStandardMaterial({ color: lin('#24508f'), roughness: 0.5 }),
      steel = new T.MeshStandardMaterial({ color: lin('#33425f'), roughness: 0.35, metalness: 0.6 }),
      glow = new T.MeshBasicMaterial({ color: '#8fe0ff' });
    const add = (g, m) => {
      const o = new T.Mesh(g, m);
      o.castShadow = o.receiveShadow = true;
      scene.add(o);
      return o;
    };
    const ball = (r, m = skin) => {
      const g = new T.SphereGeometry(r, 24, 18);
      g.setAttribute('color', new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
      return add(g, m);
    };
    M.torso = add(tube(TR), skin);
    M.torso.frustumCulled = false;
    M.neck = add(new T.CylinderGeometry(0.05, 0.054, 0.12, 24), plain);
    const hg = new T.SphereGeometry(1, 36, 28),
      hp = hg.attributes.position;
    for (let i = 0; i < hp.count; i++) {
      let [x, y, z] = [hp.getX(i), hp.getY(i), hp.getZ(i)];
      const low = Math.max(0, -y);
      z *= 1 - 0.28 * low;
      x = x * (1 - 0.12 * low) + 0.16 * low;
      if (x < 0 && y > -0.2) x *= 1.06;
      hp.setXYZ(i, x * 0.094, y * 0.12, z * 0.078);
    }
    hg.computeVertexNormals();
    M.head = add(hg, plain);
    const vis = new T.Mesh(new T.TorusGeometry(0.0785, 0.0055, 8, 32, 1.7), glow);
    vis.rotation.set(Math.PI / 2, 0, -0.85);
    vis.scale.set(1.17, 1, 1);
    vis.position.set(0.004, 0.014, 0);
    M.head.add(vis);
    M.side = [0, 1].map(() => ({
      thigh: add(limb('thigh'), skin),
      shin: add(limb('shin'), skin),
      uarm: add(limb('uarm'), skin),
      farm: add(limb('farm'), skin),
      delt: ball(0.064),
      knee: ball(0.0545),
      elbow: ball(0.0395),
      hip: ball(0.083),
      hand: ball(0.05, plain),
      foot: ball(0.05, shoe),
      ankle: ball(0.036),
      bell: dumbbell(steel),
    }));
    for (const s of M.side) {
      s.hand.scale.set(1.5, 0.5, 0.85);
      const g = new T.SphereGeometry(1, 28, 18),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i);
        p.setXYZ(
          i,
          x * 0.135 + 0.055,
          Math.max(-0.032, y * (0.062 - 0.024 * x)) - 0.04,
          p.getZ(i) * (0.046 + 0.006 * x),
        );
      }
      g.computeVertexNormals();
      s.foot.geometry = g;
    }
    M.mat = add(
      new T.BoxGeometry(1, 0.016, 0.72),
      new T.MeshStandardMaterial({ color: lin('#1c4683'), roughness: 0.9 }),
    );
    M.mat.position.y = -0.0085;
    M.mat.castShadow = false;
    M.bar = add(new T.CylinderGeometry(0.017, 0.017, 1.5, 20), steel);
    M.bar.rotation.x = Math.PI / 2;
    // Equipment: a kettlebell, a loaded barbell, a bench or box, and a resistance band.
    const paintOn = (c, o = {}) => new T.MeshStandardMaterial({ color: lin(c), roughness: 0.5, ...o }),
      group = (...l) => {
        const g = new T.Group();
        for (const o of l) {
          o.castShadow = true;
          g.add(o);
        }
        scene.add(g);
        return g;
      },
      rod = (r, l, m) => {
        const o = new T.Mesh(new T.CylinderGeometry(r, r, l, 28), m);
        o.rotation.x = Math.PI / 2;
        return o;
      };
    const orb = new T.Mesh(new T.SphereGeometry(0.088, 28, 20), steel),
      grip = new T.Mesh(new T.TorusGeometry(0.052, 0.013, 12, 28), steel);
    grip.position.y = 0.105;
    grip.rotation.y = Math.PI / 2;
    M.kb = group(orb, grip);
    const plates = [-1, 1].flatMap((z) =>
      [
        [0.2, 0.05, 0.74, '#2b62ad'],
        [0.14, 0.04, 0.79, '#33425f'],
      ].map(([r, l, at0, c]) => {
        const o = rod(r, l, paintOn(c));
        o.position.z = z * at0;
        return o;
      }),
    );
    M.long = group(rod(0.014, 1.8, steel), ...plates);
    M.block = add(new T.BoxGeometry(1, 1, 1), paintOn('#1c4683', { roughness: 0.85 }));
    M.band = [0, 1].map(() => {
      const o = new T.Mesh(new T.CylinderGeometry(0.009, 0.009, 1, 10), paintOn('#ffb84d'));
      o.castShadow = true;
      scene.add(o);
      return o;
    });
    M.post = add(new T.CylinderGeometry(0.022, 0.022, 1.7, 16), steel);
    M.guide = [0, 1, 2].map(() => {
      const o = new T.Mesh(
        new T.CylinderGeometry(0.008, 0.008, 1, 10),
        new T.MeshBasicMaterial({
          color: RIGHT,
          depthTest: false,
          transparent: true,
          opacity: 0.95,
          toneMapped: false,
        }),
      );
      o.renderOrder = 9;
      scene.add(o);
      return o;
    });
    let px = null;
    const c = gl.domElement;
    c.addEventListener('pointerdown', (e) => {
      px = e.clientX;
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', (e) => {
      if (px !== null) {
        S.az -= (e.clientX - px) * 0.6;
        px = e.clientX;
        S.goal = null;
      }
    });
    for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, () => (px = null));
    return true;
  }
  function dumbbell(m) {
    const g = new T.Group(),
      part = (r, l, x) => {
        const o = new T.Mesh(new T.CylinderGeometry(r, r, l, r > 0.03 ? 6 : 16), m);
        o.rotation.z = Math.PI / 2;
        o.position.x = x;
        o.castShadow = true;
        g.add(o);
      };
    part(0.014, 0.2, 0);
    part(0.052, 0.07, 0.1);
    part(0.052, 0.07, -0.1);
    scene.add(g);
    return g;
  }
  const bone = (o, a, d, front) => {
    const y = d.clone().normalize(),
      x = front.clone().addScaledVector(y, -front.dot(y));
    if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
    x.normalize();
    o.position.copy(a);
    o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y)));
  };
  function ik(root, target, l1, l2, pole) {
    const v = target.clone().sub(root),
      d = Math.min(l1 + l2 - 0.002, Math.max(Math.abs(l1 - l2) + 0.02, v.length())),
      u = v.normalize(),
      a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    const n = pole.clone().addScaledVector(u, -pole.dot(u)).normalize();
    return {
      mid: root
        .clone()
        .addScaledVector(u, a)
        .addScaledVector(n, Math.sqrt(Math.max(0, l1 * l1 - a * a))),
      end: root.clone().addScaledVector(u, d),
      n,
    };
  }
  const mix = (a, b, k) =>
    typeof a === 'number' ? a + (b - a) * k : Array.isArray(a) ? a.map((v, i) => mix(v, b[i], k)) : b;

  function paint(ex) {
    const hot = new Set(ex.hot),
      heat = (o, f) => Object.entries(o).reduce((m, [k, fn]) => (hot.has(k) ? Math.max(m, fn(...f)) : m), 0) * 0.92;
    const g = M.torso.geometry;
    for (let r = 0; r < TR; r++)
      for (let i = 0; i <= SEG; i++) {
        const q = (i / SEG) * 2 * Math.PI;
        tint(g, r * (SEG + 1) + i, heat(torsoHeat, [r / (TR - 1), Math.sin(q), Math.cos(q)]));
      }
    g.attributes.color.needsUpdate = true;
    for (const s of M.side) {
      for (const k of Object.keys(LIMB)) {
        const o = s[k].geometry;
        for (let r = 0; r < 16; r++)
          for (let i = 0; i <= SEG; i++) {
            const t = r / 15;
            tint(
              o,
              r * (SEG + 1) + i,
              heat(LIMB[k].heat, [Math.cos((i / SEG) * 2 * Math.PI)]) * band(t, 0.12, 0.88, 0.12),
            );
          }
        o.attributes.color.needsUpdate = true;
      }
      for (const [k, on] of [
        ['delt', hot.has('delts')],
        ['knee', 0],
        ['elbow', 0],
        ['hip', 0],
        ['ankle', 0],
      ]) {
        const o = s[k].geometry;
        for (let i = 0; i < o.attributes.position.count; i++) tint(o, i, on ? 0.92 : 0);
        o.attributes.color.needsUpdate = true;
      }
    }
    M.mat.visible = !!ex.mat;
    if (ex.mat) {
      M.mat.position.x = ex.mat[0];
      M.mat.scale.x = ex.mat[1];
    }
    M.bar.visible = !!ex.bar;
    M.bar.position.set(0.02, ex.bar || 0, 0);
    for (const s of M.side) s.bell.visible = !!ex.prop;
    M.kb.visible = !!ex.kb;
    M.long.visible = !!ex.long;
    M.post.visible = !!ex.band;
    for (const o of M.band) o.visible = !!ex.band;
    M.block.visible = !!ex.block;
    if (ex.block) {
      const [x, hh, w, d] = ex.block;
      M.block.scale.set(w, hh, d);
      M.block.position.set(x, hh / 2, 0);
    }
    if (ex.band) M.post.position.set(ex.band[0] + 0.02, 0.85, 0);
  }

  function pose(ex, wrong, k) {
    const [A, B] = wrong ? ex.wrong : ex.right,
      m = (key) => mix(A[key], B[key], k);
    const p = m('p'),
      a = m('a'),
      P = V(...p),
      d0 = dir(a[0]),
      d1 = dir(a[1]),
      dh = dir(a[2]);
    const low = P.clone().addScaledVector(d0, LO),
      neck = low.clone().addScaledVector(d1, UP),
      front = (d) => V(d.y, -d.x),
      f1 = front(d1);
    const curve = new T.CatmullRomCurve3(
      [
        P.clone().addScaledVector(d0, -0.1),
        P.clone().addScaledVector(d0, 0.04),
        low,
        neck.clone().addScaledVector(d1, -0.07),
        neck.clone().addScaledVector(d1, 0.035),
      ],
      false,
      'centripetal',
    );
    const g = M.torso.geometry,
      pos = g.attributes.position;
    for (let r = 0; r < TR; r++) {
      const s = r / (TR - 1),
        c = curve.getPointAt(s),
        tan = curve.getTangentAt(s),
        n = front(tan),
        [w, ff, bb] = at(TORSO, s);
      for (let i = 0; i <= SEG; i++) {
        const q = (i / SEG) * 2 * Math.PI,
          cs = Math.cos(q),
          sn = Math.sin(q),
          pw = (v) => Math.sign(v) * Math.abs(v) ** 0.88,
          dep = pw(sn) * (sn > 0 ? ff : bb);
        pos.setXYZ(r * (SEG + 1) + i, c.x + n.x * dep, c.y + n.y * dep, pw(cs) * w);
      }
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
    weld(g, TR);
    const nb = neck.clone().addScaledVector(d1, 0.02),
      head = nb.clone().addScaledVector(dh, 0.165);
    const nd = head.clone().addScaledVector(dh, -0.06).sub(nb);
    M.neck.position.copy(nb).addScaledVector(nd, 0.5);
    M.neck.quaternion.setFromUnitVectors(V(0, 1), nd.normalize());
    bone(M.head, head, dh, front(dh));
    M.head.position.addScaledVector(front(dh), 0.018);
    const sh = neck.clone().addScaledVector(d1, -0.045),
      hipc = P.clone().addScaledVector(d0, -0.02),
      marks = {};
    const [h, e, f, kn, tilt] = ['h', 'e', 'f', 'k', 't'].map(m);
    M.side.forEach((s, i) => {
      const z = i ? -1 : 1,
        S0 = sh.clone().addScaledVector(Z, z * 0.178),
        H0 = hipc.clone().addScaledVector(Z, z * 0.088);
      const ht =
        B.hf === 'c'
          ? neck.clone().addScaledVector(d1, h[i][0]).addScaledVector(f1, h[i][1]).addScaledVector(Z, h[i][2])
          : B.hf === 'h'
            ? head.clone().addScaledVector(dh, h[i][0]).addScaledVector(front(dh), h[i][1]).addScaledVector(Z, h[i][2])
            : V(...h[i]);
      const flat = ex.hand === 'flat',
        wrist = flat ? ht.clone().add(V(-0.015, 0.02)) : ht;
      const arm = ik(S0, wrist, UARM, FARM, V(...e[i])),
        fd = arm.end.clone().sub(arm.mid).normalize();
      bone(s.uarm, S0, arm.mid.clone().sub(S0), arm.n);
      bone(s.farm, arm.mid, fd, arm.n);
      s.delt.position.copy(S0);
      s.elbow.position.copy(arm.mid);
      const hd = flat ? V(1, 0) : fd;
      s.hand.position.copy(arm.end).addScaledVector(hd, flat ? 0.05 : 0.04);
      if (flat) s.hand.position.y -= 0.004;
      s.hand.quaternion.setFromRotationMatrix(
        new T.Matrix4().makeBasis(hd, flat ? V(0, 1) : Z.clone().cross(hd).normalize(), flat ? Z : Z),
      );
      if (ex.prop) {
        s.bell.position.copy(s.hand.position);
        s.bell.rotation.set(0, ex.prop === 'z' ? Math.PI / 2 : 0, 0);
      }
      const ft = V(...f[i]);
      if (ex.lift && i === (ex.li || 0)) ft.y += Math.sin(Math.PI * k) * ex.lift;
      const leg = ik(H0, ft, THIGH, SHIN, V(...kn[i]));
      bone(s.thigh, H0, leg.mid.clone().sub(H0), leg.n);
      bone(s.shin, leg.mid, leg.end.clone().sub(leg.mid), leg.n);
      s.hip.position.copy(H0);
      s.knee.position.copy(leg.mid);
      s.ankle.position.copy(leg.end);
      s.foot.position.copy(leg.end);
      s.foot.rotation.set(0, -z * (ex.yaw || 4) * D, tilt[i] * D, 'YZX');
      if (!i) Object.assign(marks, { S0, H0, knee: leg.mid, ankle: leg.end });
      if (ex.band) {
        const u = s.hand.position,
          y = V(ex.band[0], ex.band[1], z * 0.03).sub(u),
          l = y.length();
        M.band[i].position.copy(u).addScaledVector(y, 0.5);
        M.band[i].quaternion.setFromUnitVectors(V(0, 1), y.normalize());
        M.band[i].scale.y = l;
      }
      if (!i) marks.fd = fd.clone().setZ(0).normalize();
    });
    if (ex.kb === 'chest') {
      M.kb.position.copy(neck).addScaledVector(d1, -0.27).addScaledVector(f1, 0.215);
      M.kb.quaternion.setFromUnitVectors(V(0, 1), d1);
    }
    if (ex.kb === 'hands') {
      const mid = M.side[0].hand.position.clone().add(M.side[1].hand.position).multiplyScalar(0.5);
      M.kb.position.copy(mid).addScaledVector(marks.fd, 0.13);
      M.kb.quaternion.setFromUnitVectors(V(0, 1), marks.fd.clone().negate());
    }
    if (ex.long) M.long.position.copy(neck).addScaledVector(d1, -0.06).addScaledVector(f1, -0.125);
    // One unbroken line that runs just behind the back.
    const spine = (p) => {
      const n = [0, 1].map((i) => front(p[i + 1].clone().sub(p[i]).setZ(0).normalize())),
        out = [n[0], n[0].clone().add(n[1]).normalize(), n[1]];
      return p.map((q, i) => q.clone().addScaledVector(out[i], -0.16));
    };
    const col = wrong ? WRONG : RIGHT,
      off = V(0, 0, 0.19),
      pts =
        ex.line === 1
          ? ex.hold || ex.hand === 'flat'
            ? [ex.mat && ex.right[0].a[0] > 0 ? marks.ankle : marks.knee, marks.H0, marks.S0]
            : []
          : ex.line === 2
            ? spine([hipc, low, neck.clone().addScaledVector(d1, 0.02)])
            : [];
    M.guide.forEach((o, i) => {
      const u = pts[i],
        v = pts[i + 1];
      o.visible = !!v && k > (ex.line === 2 && !ex.always ? 0.25 : -1);
      if (!v) return;
      const y = v.clone().sub(u),
        l = y.length(),
        base = u.clone();
      if (ex.line === 2) base.z = v.z = 0;
      else {
        base.z = off.z;
      }
      o.position.copy(base).addScaledVector(y.setZ(0), 0.5);
      o.quaternion.setFromUnitVectors(V(0, 1), y.normalize());
      o.scale.y = l + 0.02;
      o.material.color.set(col).convertSRGBToLinear();
    });
  }
  function look(ex, az, el, zoom, aspect, drop = 0) {
    const c = ex.cam,
      fit = Math.max(1, 1.25 / aspect),
      r = c.d * zoom * fit,
      A = az * D,
      L = el * D;
    cam.aspect = aspect;
    cam.updateProjectionMatrix();
    cam.position.set(c.c[0] + Math.sin(A) * Math.cos(L) * r, c.c[1] + Math.sin(L) * r, Math.cos(A) * Math.cos(L) * r);
    cam.lookAt(c.c[0], c.c[1], 0);
    if (drop) cam.setViewOffset(100 * aspect, 100, 0, drop, 100 * aspect, 100);
    else cam.clearViewOffset();
  }
  /** Where in the repetition we are: 0 to 1, and which part. */
  function moment(ex, t) {
    const T0 = ex.tempo,
      sum = T0.reduce((a, b) => a + b);
    t %= sum;
    let i = 0;
    while (t > T0[i]) t -= T0[i++];
    const u = ss(0, 1, t / T0[i]);
    return [[u, 1, 1 - u, 0][i], i];
  }
  /** A figure that stands still from the start, for people who want less motion, shows the pose that matters. */
  function rest() {
    if (!S.play && S.t < 0.5) S.t = E[S.id].tempo[0];
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!box || !box.isConnected) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (S.play) S.t += dt * S.speed;
    if (S.goal != null) {
      S.az += (S.goal - S.az) * Math.min(1, dt * 7);
      if (Math.abs(S.goal - S.az) < 0.2) S.goal = null;
    }
    draw();
  }
  function draw() {
    const ex = E[S.id],
      [k, i] = moment(ex, S.t);
    pose(ex, S.wrong, k);
    if (i !== S.phase) {
      S.phase = i;
      S.on?.(i);
    }
    const w = box.clientWidth,
      h = box.clientHeight;
    if (!w || !h) return;
    look(ex, S.az, S.el, S.zoom * 1.16, w / h, 8);
    gl.render(scene, cam);
  }
  return {
    ids: Object.keys(E),
    /** Puts the figure into an element and starts it. Returns false when the phone has no WebGL. */
    mount(el, o = {}) {
      if (!init()) return false;
      box = el;
      el.prepend(gl.domElement);
      gl.setPixelRatio(Math.min(2, devicePixelRatio || 1));
      ro?.disconnect();
      ro = new ResizeObserver(() => {
        if (box?.clientWidth) {
          gl.setSize(box.clientWidth, box.clientHeight, false);
          draw();
        }
      });
      ro.observe(el);
      gl.setSize(el.clientWidth || 300, el.clientHeight || 260, false);
      this.show(o.id || S.id, o);
      cancelAnimationFrame(raf);
      last = performance.now();
      raf = requestAnimationFrame(frame);
      return true;
    },
    unmount() {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      box = null;
      S.on = null;
    },
    show(id, o = {}) {
      if (!gl) return;
      const same = id === S.id;
      Object.assign(S, { id, wrong: !!o.wrong, phase: -1 });
      if (!same || o.restart) S.t = 0;
      if ('on' in o) S.on = o.on;
      if ('play' in o) S.play = o.play;
      rest();
      const ex = E[id];
      if (o.az != null) {
        S.az = o.az;
        S.goal = null;
      } else if (!same || o.turn) S.goal = o.wrong && ex.wcam != null ? ex.wcam : ex.cam.az;
      if (!same && o.az == null) {
        S.az = S.goal;
        S.goal = null;
      }
      paint(ex);
      gl.domElement.setAttribute('aria-label', 'Animated figure');
      if (box) draw();
    },
    turn: (az) => {
      S.goal = az;
    },
    speed: (x) => (S.speed = x),
    play(on) {
      S.play = on;
      rest();
    },
  };
}

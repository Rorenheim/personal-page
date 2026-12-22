// Every tile is a dot display. A glyph is painted as shaded vector art onto a tiny
// canvas with one pixel per dot, and each pixel becomes a dot sized by its light.
// Moving a part means painting it in a new pose, so dots never leave the lattice.
(() => {
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
  const narrow = window.matchMedia("(max-width: 900px)");
  const still = () => reduced || !fine.matches || narrow.matches;

  const spring = (stiffness, damping, value = 0) => ({ stiffness, damping, value, velocity: 0, target: value });
  function advance(s, dt) {
    s.velocity += (s.stiffness * (s.target - s.value) - s.damping * s.velocity) * dt;
    s.value += s.velocity * dt;
  }
  const settled = (s) => Math.abs(s.value - s.target) < 0.002 && Math.abs(s.velocity) < 0.01;

  // Paint helpers. Light is a grey from 0 to 1; accent paint carries no green, which
  // is how the dot pass tells red dots from white ones.
  const grey = (v) => { const n = Math.round(v * 255); return `rgb(${n},${n},${n})`; };
  const red = (v) => `rgb(${Math.round(v * 255)},0,0)`;
  function light(c, x0, y0, x1, y1, from, to, tone = grey) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, tone(from));
    g.addColorStop(1, tone(to));
    return g;
  }
  function box(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }
  function line(c, points, width, style) {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.lineWidth = width;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.strokeStyle = style;
    c.stroke();
  }
  function pixels(c, rows, unit, pick) {
    const w = Math.max(...rows.map((row) => row.length));
    rows.forEach((row, y) => [...row].forEach((cell, x) => {
      const style = pick(cell, x, y);
      if (!style) return;
      c.fillStyle = style;
      c.fillRect((x - w / 2) * unit, (y - rows.length / 2) * unit, unit, unit);
    }));
  }

  const INVADER = [
    "...##...##.",
    "..########.",
    ".##e####e##",
    "###########",
    "#.##.##.##.",
    "###########",
    "ba.#...#.ab",
    ".ba.....ab.",
  ];

  const written = (x) => 32 + 6.5 * Math.sin((x + 46) * 0.27);

  // The night behind the rocket: x, y, light, speed. Same sky every visit.
  const STARS = Array.from({ length: 120 }, (_, i) => {
    const pick = (n) => { const v = Math.sin((i + 1) * n) * 43758.5453; return v - Math.floor(v); };
    return [pick(12.9898) * 160 - 80, pick(78.233) * 100, 0.12 + 0.75 * pick(37.719) ** 2, 0.5 + pick(93.989)];
  });
  // Puffs of the launch cloud, back to front: x, y, radius.
  const PUFFS = [
    [1, 31, 4.5], [-5, 34, 5.5], [6, 34.5, 5], [-13, 37.5, 5.5], [13, 37, 6], [0, 38, 7], [-22, 41, 5.5], [23, 40.5, 6.5],
    [-9, 42, 7.5], [10, 42, 7], [-32, 44.5, 5.5], [33, 44, 6], [-42, 47, 6], [42, 46.5, 6.5], [-18, 46, 8], [19, 46, 8], [0, 47, 9],
    [-30, 49.5, 8], [31, 49.5, 8.5], [-54, 50, 8], [54, 50, 8], [-43, 53, 8], [44, 53, 9], [-68, 53, 10], [68, 53, 10], [-10, 54, 10], [12, 55, 10],
  ];
  const ramp = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };

  // Art lives in a box from -50 to 50. `size` is that box's share of the tile's
  // height. `s` has: hover (0 to 1), nx/ny (pointer, -1 to 1), t, a and b (springs),
  // and tone, which is red while the tile is active.
  const ART = {
    about: {
      size: 0.66, springs: [[60, 5], [40, 8]],
      enter(s) { s.a.velocity -= 3; },
      aim(s) {
        s.a.target = s.on ? Math.sin(s.t * 9) * 0.2 + s.nx * 0.12 : 0;
        s.b.target = s.on ? 1 : 0;
      },
      paint(c, s) {
        c.save();
        c.translate(2, 46);
        c.rotate(s.a.value);
        c.translate(-2, -46);
        const skin = light(c, -30, -44, 30, 48, 1, 0.3);
        [[-13.5, -8, -16, -34], [-2, -10, -2, -43], [9.5, -8, 11, -38], [20, -2, 24, -25]].forEach(([x0, y0, x1, y1]) => {
          line(c, [[x0, y0], [x1, y1]], 8.4, skin);
        });
        line(c, [[-14, 22], [-31, 3]], 9, skin);
        c.fillStyle = skin;
        box(c, -18, -8, 42.5, 46, [6, 6, 20, 20]);
        c.fill();
        c.restore();
        const push = s.b.value * 4;
        [-1, 1].forEach((side) => [0, 1].forEach((ring) => {
          const mid = side < 0 ? Math.PI * 1.13 : -Math.PI * 0.13;
          c.beginPath();
          c.arc(2, 0, 47 + ring * 11 + push, mid - 0.24, mid + 0.24);
          c.lineWidth = 3;
          c.strokeStyle = s.tone(ring ? 0.35 : 0.8);
          c.stroke();
        }));
      },
    },

    work: {
      size: 0.62, springs: [[70, 7], [70, 9]],
      enter(s) { s.a.velocity -= 1; },
      aim(s) { s.a.target = s.on ? -0.16 - 0.08 * s.nx : 0; s.b.target = s.on ? 1 : 0; },
      paint(c, s) {
        c.fillStyle = light(c, -60, 0, 60, 46, 0.95, 0.28);
        box(c, -62, 4, 124, 42, [2, 2, 11, 11]);
        c.fill();
        c.save();
        c.translate(-60, 0);
        c.rotate(s.a.value);
        c.translate(60, 0);
        c.lineWidth = 6;
        c.strokeStyle = light(c, -20, -46, 20, -26, 1, 0.6);
        box(c, -21, -44, 42, 26, 8);
        c.stroke();
        c.fillStyle = light(c, -60, -28, 60, 0, 1, 0.45);
        box(c, -62, -26, 124, 26, [11, 11, 2, 2]);
        c.fill();
        c.restore();
        c.globalCompositeOperation = "destination-out";
        box(c, -11, -7, 22, 22, 5);
        c.fill();
        c.globalCompositeOperation = "source-over";
        c.fillStyle = s.tone(1);
        box(c, -7, -3, 14, 14, 3);
        c.fill();
      },
    },

    // Scrolling the tile through the window flies the rocket; pointing at it burns harder.
    projects: {
      size: 1, scroll: true, springs: [[26, 7], [90, 19]],
      aim(s) { s.a.target = s.on ? 1 : 0; s.b.target = s.k; },
      paint(c, s) {
        const boost = s.a.value;
        const climb = ramp(0.3, 0.78, s.b.value);
        const y = 13 - climb * 20 - boost * 3;
        const x = s.on ? Math.sin(s.t * 1.7) * 0.9 + s.nx * 1.5 * boost : 0;

        // Stars fall one cell at a time and stretch while he burns.
        const m = c.getTransform();
        const fall = s.b.value * 46 + s.far;
        c.save();
        c.setTransform(1, 0, 0, 1, 0, 0);
        STARS.forEach(([sx, sy, v, speed]) => {
          const at = ((sy + fall * speed) % 100) - 46;
          const px = Math.floor(m.e + sx * m.a);
          const py = Math.floor(m.f + at * m.a);
          const tail = boost > 0.4 && speed > 1 ? 3 : 1;
          for (let i = 0; i < tail; i += 1) {
            c.fillStyle = grey(v * (1 - i / 3.4));
            c.fillRect(px, py - i, 1, 1);
          }
        });
        c.restore();

        c.save();
        c.translate(x, y);
        c.scale(0.8, 0.8);
        c.globalCompositeOperation = "destination-out";
        c.beginPath();
        c.ellipse(0, 2, 17, 31, 0, 0, TAU);
        c.fill();
        c.globalCompositeOperation = "source-over";

        const flicker = s.on ? Math.sin(s.t * 31) * 1.4 + Math.sin(s.t * 47) : 0;
        const flame = 12 + climb * 20 + boost * 9 + flicker;
        const tongue = (w, h, style) => {
          c.fillStyle = style;
          c.beginPath();
          c.moveTo(-w, 24);
          c.bezierCurveTo(-w * 1.5, 24 + h * 0.4, -w * 0.4, 24 + h * 0.7, 0, 24 + h);
          c.bezierCurveTo(w * 0.4, 24 + h * 0.7, w * 1.5, 24 + h * 0.4, w, 24);
          c.fill();
        };
        tongue(5, flame, light(c, 0, 24, 0, 24 + flame, 0.95, 0.25, s.tone));
        tongue(2.4, flame * 0.5, light(c, 0, 24, 0, 24 + flame * 0.5, 1, 0.7));

        const fin = (side, from, to) => {
          c.fillStyle = light(c, side * 8, 0, side * 18, 0, from, to);
          c.beginPath();
          c.moveTo(side * 9.4, 5);
          c.quadraticCurveTo(side * 17, 10, side * 17.5, 25);
          c.quadraticCurveTo(side * 13, 20, side * 9.4, 19.5);
          c.fill();
        };
        fin(-1, 0.75, 0.95);
        fin(1, 0.2, 0.4);
        c.fillStyle = light(c, -6, 0, 6, 0, 0.7, 0.2);
        box(c, -5.5, 20.5, 11, 3.2, 1);
        c.fill();

        const hull = c.createLinearGradient(-9.5, 0, 9.5, 0);
        [[0, 0.8], [0.22, 1], [0.55, 0.55], [0.85, 0.16], [1, 0.36]].forEach(([at, v]) => hull.addColorStop(at, grey(v)));
        c.fillStyle = hull;
        c.beginPath();
        c.moveTo(0, -31);
        c.bezierCurveTo(7, -24, 9.5, -16, 9.5, -8);
        c.lineTo(9.5, 10);
        c.quadraticCurveTo(9.2, 16, 7.4, 20);
        c.lineTo(-7.4, 20);
        c.quadraticCurveTo(-9.2, 16, -9.5, 10);
        c.lineTo(-9.5, -8);
        c.bezierCurveTo(-9.5, -16, -7, -24, 0, -31);
        c.fill();
        c.fillStyle = "#000";
        c.fillRect(-10, -14.6, 20, 1.1);
        c.fillRect(-10, 12, 20, 1.1);
        c.beginPath();
        c.arc(0, -5, 5.6, 0, TAU);
        c.fill();
        c.lineWidth = 1.7;
        c.strokeStyle = grey(1);
        c.beginPath();
        c.arc(0, -5, 4.7, 0, TAU);
        c.stroke();
        c.fillStyle = grey(0.7);
        c.beginPath();
        c.arc(-1.4, -6.4, 1, 0, TAU);
        c.fill();
        c.restore();

        // The cloud falls behind as he climbs, and swells under a harder burn.
        PUFFS.forEach(([px, py, r], i) => {
          const size = r * (1 + boost * 0.07 * (1 + Math.sin(s.t * 2.2 + i)));
          const cx = px * (1 + climb * 0.1);
          const cy = py + climb * 6;
          const g = c.createRadialGradient(cx - size * 0.45, cy - size * 0.55, 0, cx, cy, size);
          g.addColorStop(0, grey(0.92));
          g.addColorStop(0.5, grey(0.5));
          g.addColorStop(1, grey(0.13));
          c.fillStyle = g;
          c.beginPath();
          c.arc(cx, cy, size, 0, TAU);
          c.fill();
        });
        // Quiet ground for the title.
        c.globalCompositeOperation = "destination-out";
        const ground = c.createLinearGradient(0, 40, 0, 50);
        ground.addColorStop(0, "rgba(0,0,0,0)");
        ground.addColorStop(1, "#000");
        c.fillStyle = ground;
        c.fillRect(-120, 40, 240, 30);
        c.globalCompositeOperation = "source-over";
      },
    },

    blog: {
      size: 0.64, springs: [[38, 9], [30, 7]],
      enter(s) { s.a.velocity -= 2; },
      aim(s) { s.a.target = s.on ? (s.nx - 1) / 2 : 0; s.b.target = clamp(-s.a.velocity * 0.12, -0.25, 0.25); },
      paint(c, s) {
        const x = 34 + clamp(s.a.value, -1.05, 0.1) * 84;
        const ink = [];
        for (let i = -62; i <= x; i += 2) ink.push([i, written(i)]);
        if (ink.length > 1) line(c, ink, 3.4, light(c, -62, 0, x, 0, 0.35, 1, s.tone));
        c.save();
        c.translate(x, written(x) - 1);
        c.rotate(0.5 + s.b.value);
        c.fillStyle = grey(1);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(-8.5, -17);
        c.lineTo(8.5, -17);
        c.fill();
        [[-8.5, 1], [-2.8, 0.7], [2.9, 0.38]].forEach(([left, v]) => {
          c.fillStyle = grey(v);
          c.fillRect(left, -68, 5.7, 48);
        });
        c.fillStyle = grey(0.85);
        box(c, -8.5, -84, 17, 12, [6, 6, 0, 0]);
        c.fill();
        c.restore();
      },
    },

    principles: {
      size: 0.7, springs: [[46, 3.2], [40, 8]],
      enter(s) { s.a.velocity += (s.nx < 0 ? -1 : 1) * 7; },
      aim(s) { s.a.target = s.on ? s.nx * 0.5 : 0; },
      paint(c, s) {
        c.lineWidth = 4;
        c.strokeStyle = light(c, -40, -40, 40, 40, 1, 0.25);
        c.beginPath();
        c.arc(0, 0, 46, 0, TAU);
        c.stroke();
        for (let i = 0; i < 12; i += 1) {
          const a = (i / 12) * TAU;
          const inner = i % 3 ? 37 : 33;
          line(c, [[Math.sin(a) * inner, -Math.cos(a) * inner], [Math.sin(a) * 38, -Math.cos(a) * 38]], 2.6, grey(i % 3 ? 0.3 : 0.75));
        }
        c.save();
        c.rotate(0.42 + s.a.value);
        [[-1, s.tone, 1, 0.7], [1, grey, 0.42, 0.2]].forEach(([dir, tone, near, far]) => {
          [[-1, near], [1, far]].forEach(([side, v]) => {
            c.fillStyle = tone(v);
            c.beginPath();
            c.moveTo(0, dir * 31);
            c.lineTo(side * 8.5, 0);
            c.lineTo(0, 0);
            c.fill();
          });
        });
        c.restore();
      },
    },

    books: {
      size: 0.62, springs: [[55, 5], [40, 5]],
      enter(s) { s.a.velocity -= 3; },
      aim(s) { s.a.target = s.on ? -1 : 0; s.b.target = s.on ? s.nx : 0; },
      paint(c, s) {
        const lift = s.a.value * 15;
        c.save();
        c.translate(9, 0);
        c.rotate(s.b.value * 0.09);
        c.fillStyle = s.tone(1);
        c.beginPath();
        c.moveTo(-5.5, -38 + lift);
        c.lineTo(0, -33 + lift);
        c.lineTo(5.5, -38 + lift);
        c.lineTo(5.5, 10);
        c.lineTo(-5.5, 10);
        c.fill();
        c.restore();
        [-1, 1].forEach((side) => {
          const page = () => {
            c.beginPath();
            c.moveTo(side * 2, -18);
            c.bezierCurveTo(side * 16, -32, side * 40, -30, side * 60, -24);
            c.lineTo(side * 60, 32);
            c.bezierCurveTo(side * 40, 26, side * 16, 25, side * 2, 40);
            c.closePath();
          };
          c.save();
          page();
          c.globalCompositeOperation = "destination-out";
          c.fill();
          c.globalCompositeOperation = "source-over";
          c.fillStyle = side < 0 ? light(c, -60, 0, -2, 0, 1, 0.35) : light(c, 2, 0, 60, 0, 0.8, 0.3);
          c.fill();
          c.restore();
          c.globalCompositeOperation = "destination-out";
          [-9, 1, 11].forEach((y) => line(c, [[side * 17, y - 3], [side * (y > 5 ? 36 : 48), y - 1]], 3.2, "#000"));
          c.globalCompositeOperation = "source-over";
        });
      },
    },

    invader: {
      size: 0.6, springs: [[30, 6.5], [40, 8]],
      aim(s) { s.a.target = s.on ? s.nx : 0; },
      paint(c, s) {
        const step = s.on && Math.floor(s.t * 2.5) % 2;
        c.translate(s.a.value * 34, 0);
        pixels(c, INVADER, 10.5, (cell, x, y) => {
          if (cell === ".") return null;
          if (cell === "e") return s.on ? red(1) : null;
          if (cell === "a") return step ? null : grey(0.6);
          if (cell === "b") return step ? grey(0.6) : null;
          return grey(1 - y * 0.075);
        });
      },
    },

    linkedin: {
      size: 0.86, bare: true, springs: [[140, 7], [40, 8]],
      enter(s) { s.a.velocity -= 6; },
      paint(c, s) {
        c.fillStyle = s.tone(1);
        box(c, -40, -40 + s.a.value * 22, 17, 17, 8.5);
        c.fill();
        c.fillStyle = light(c, -40, -14, 40, 42, 1, 0.5);
        c.fillRect(-40, -13, 17, 55);
        c.fillRect(-11, -13, 17, 55);
        c.beginPath();
        c.moveTo(-3, 6);
        c.bezierCurveTo(0, -20, 42, -22, 42, 12);
        c.lineTo(42, 42);
        c.lineTo(25, 42);
        c.lineTo(25, 14);
        c.bezierCurveTo(25, -4, 6, -2, 6, 14);
        c.fill();
      },
    },

    github: {
      size: 0.9, bare: true, springs: [[160, 8], [40, 8]],
      aim(s) { s.a.target = s.on ? Math.sin(s.t * 12) * 0.45 : 0; },
      paint(c, s) {
        c.save();
        c.translate(-6, 34);
        c.rotate(s.a.value);
        line(c, [[0, 0], [-17, 6], [-26, -3], [-34, -4]], 7, s.tone(0.85));
        c.restore();
        c.fillStyle = light(c, -36, -40, 36, 44, 1, 0.45);
        c.beginPath();
        c.moveTo(-36, -44);
        c.lineTo(-13, -31);
        c.lineTo(13, -31);
        c.lineTo(36, -44);
        c.bezierCurveTo(46, -14, 46, 18, 12, 24);
        c.lineTo(15, 46);
        c.lineTo(-15, 46);
        c.lineTo(-12, 24);
        c.bezierCurveTo(-46, 18, -46, -14, -36, -44);
        c.fill();
      },
    },

    mail: {
      size: 0.86, bare: true, springs: [[80, 10, 1], [40, 8]],
      aim(s) { s.a.target = s.on ? -0.8 : 1; },
      paint(c, s) {
        c.lineWidth = 7;
        c.strokeStyle = light(c, -44, -28, 44, 32, 1, 0.5);
        box(c, -44, -28, 88, 62, 7);
        c.stroke();
        line(c, [[-41, -25], [0, -25 + s.a.value * 31], [41, -25]], 7, s.tone(1));
      },
    },
  };

  const LEVELS = 10;
  const all = {};

  function Glyph(host) {
    const art = ART[host.dataset.glyph];
    const canvas = document.createElement("canvas");
    host.append(canvas);
    const ctx = canvas.getContext("2d");
    const tiny = document.createElement("canvas");
    const pen = tiny.getContext("2d", { willReadFrequently: true });
    const trigger = host.closest(".card-links a") || host.closest(".card");
    const s = {
      on: false, nx: 0, ny: 0, t: 0, k: 0.45, far: 0, px: 0, py: 0,
      a: spring(...art.springs[0]), b: spring(...art.springs[1]), hover: spring(60, 14), tone: grey,
    };
    let width = 0;
    let height = 0;
    let pitch = 7;
    let cols = 0;
    let rows = 0;
    let left = 0;
    let top = 0;
    let shown = true;
    let born = 0; // Set while the glyph resolves out of the lattice.
    let raf = 0;
    let last = 0;

    function measure() {
      const w = host.clientWidth;
      const h = host.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (!w || !h) return;
      width = w;
      height = h;
      pitch = art.bare ? w / 27 : narrow.matches ? 6 : 7;
      cols = Math.floor(w / pitch);
      rows = Math.floor(h / pitch);
      left = (w - (cols - 1) * pitch) / 2;
      top = (h - (rows - 1) * pitch) / 2;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      tiny.width = cols;
      tiny.height = rows;
      draw();
    }

    function sample() {
      const unit = (rows * art.size) / 100;
      const middle = art.bare ? rows / 2 : rows * 0.44;
      pen.setTransform(1, 0, 0, 1, 0, 0);
      pen.clearRect(0, 0, cols, rows);
      pen.setTransform(unit, 0, 0, unit, cols / 2, middle);
      s.tone = s.on ? red : grey;
      art.paint(pen, s);
      return pen.getImageData(0, 0, cols, rows).data;
    }

    function each(visit) {
      const data = sample();
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          const i = (y * cols + x) * 4;
          const v = (data[i] * data[i + 3]) / 65025;
          visit(left + x * pitch, top + y * pitch, v, data[i + 1] < data[i] * 0.5);
        }
      }
    }

    const sizeOf = (v) => pitch * 0.47 * Math.sqrt(v);
    const alphaOf = (v) => 0.42 + 0.58 * v;

    function draw() {
      if (!cols) return;
      const white = Array.from({ length: LEVELS }, () => []);
      const hot = [];
      const base = [[], [], []];
      const reveal = born ? (performance.now() - born) / 1000 : 9;
      const glow = s.hover.value;
      each((x, y, light0, accent) => {
        const near = glow > 0.01 ? glow * Math.exp(-((x - s.px) ** 2 + (y - s.py) ** 2) / (art.bare ? 500 : 3600)) : 0;
        const front = reveal > 2 ? 1 : clamp((reveal * 900 - Math.hypot(x - width / 2, y - height * 0.44)) / 90);
        const v = shown ? light0 * front : 0;
        if (v > 0.05) {
          const r = Math.min(pitch * 0.5, sizeOf(v) * (1 + near * 0.18));
          if (accent) hot.push([x, y, r]);
          else white[Math.min(LEVELS - 1, Math.floor(clamp(v) * LEVELS))].push([x, y, r]);
        } else if (!art.bare) {
          // Empty cells stay blank; dots only surface around the pointer or a reveal.
          const fade = clamp((height - 34 - y) / 50);
          if (fade <= 0) return;
          if (near < 0.04 && (front <= 0 || front >= 1)) return;
          const swell = near * 1.5 + (front > 0 && front < 1 ? 1.1 : 0);
          base[near > 0.45 ? 2 : near > 0.15 ? 1 : 0].push([x, y, (Math.min(0.75, near * 4 + (front < 1 ? 0.75 : 0)) + swell) * fade]);
        }
      });
      ctx.clearRect(0, 0, width, height);
      const fill = (list, alpha) => {
        if (!list.length) return;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        list.forEach(([x, y, r]) => { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); });
        ctx.fill();
      };
      ctx.fillStyle = "#fff";
      base.forEach((list, i) => fill(list, 0.16 + i * 0.13));
      white.forEach((list, i) => fill(list, alphaOf((i + 0.5) / LEVELS)));
      ctx.fillStyle = "#f43325";
      fill(hot, 1);
    }

    function step(now) {
      const dt = Math.min(0.032, (now - last) / 1000 || 0.016);
      last = now;
      s.t += dt;
      if (art.scroll) s.far += dt * 26 * s.a.value;
      art.aim?.(s);
      s.hover.target = s.on ? 1 : 0;
      const springs = [s.a, s.b, s.hover];
      springs.forEach((one) => advance(one, dt));
      const resolving = born && now - born < 1500;
      if (born && !resolving) born = 0;
      const done = !s.on && !resolving && springs.every(settled);
      if (done) springs.forEach((one) => { one.value = one.target; one.velocity = 0; });
      draw();
      raf = done ? 0 : requestAnimationFrame(step);
    }

    function wake() {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(step);
    }

    function point(event) {
      const area = host.getBoundingClientRect();
      s.px = event.clientX - area.left;
      s.py = event.clientY - area.top;
      s.nx = clamp((s.px / area.width) * 2 - 1, -1, 1);
      s.ny = clamp((s.py / area.height) * 2 - 1, -1, 1);
    }

    function setActive(on, event) {
      if (on && still()) return;
      if (on === s.on) return;
      s.on = on;
      if (on) {
        if (event) point(event);
        else { s.px = width / 2; s.py = height / 2; s.nx = 0; s.ny = 0; }
        art.enter?.(s);
      }
      wake();
    }

    trigger.addEventListener("pointerenter", (event) => { if (event.pointerType !== "touch") setActive(true, event); });
    trigger.addEventListener("pointermove", (event) => { if (s.on) point(event); }, { passive: true });
    trigger.addEventListener("pointerleave", () => setActive(false));
    trigger.addEventListener("focusin", (event) => { if (event.target.matches(":focus-visible")) setActive(true); });
    trigger.addEventListener("focusout", () => setActive(false));
    document.addEventListener("visibilitychange", () => setActive(false));

    new ResizeObserver(measure).observe(host);

    // How far the tile has travelled up the window, 0 entering to 1 gone.
    if (art.scroll && !reduced) {
      const track = () => {
        const area = trigger.getBoundingClientRect();
        const k = clamp((window.innerHeight - area.top) / (window.innerHeight + area.height));
        if (k === s.k) return;
        s.k = k;
        if (area.bottom > 0 && area.top < window.innerHeight) wake();
      };
      window.addEventListener("scroll", track, { passive: true });
      track();
    }
    s.b.value = art.scroll ? s.k : 0;
    measure();

    return {
      host,
      // Dots of the still glyph in page coordinates: the landing spots for the portrait.
      dots() {
        const area = host.getBoundingClientRect();
        const list = [];
        each((x, y, v) => {
          if (v > 0.05) list.push([area.left + window.scrollX + x, area.top + window.scrollY + y, sizeOf(v), alphaOf(v)]);
        });
        return list;
      },
      show(next) {
        if (shown === next) return;
        shown = next;
        draw();
      },
      resolve() {
        shown = true;
        born = performance.now();
        wake();
      },
    };
  }

  document.querySelectorAll("[data-glyph]").forEach((host) => {
    if (!ART[host.dataset.glyph]) return;
    all[host.dataset.glyph] = Glyph(host);
  });

  // On desktop, tiles below the first row resolve out of their lattice once, as they
  // scroll in. The first row is built by the portrait instead (js/stage.js).
  if (!still() && "IntersectionObserver" in window) {
    const seen = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      seen.unobserve(entry.target);
      all[entry.target.dataset.glyph].resolve();
    }), { threshold: 0.35 });
    Object.entries(all).forEach(([name, glyph]) => {
      if (name === "about" || name === "work") return;
      glyph.show(false);
      seen.observe(glyph.host);
    });
  }

  window.Glyphs = all;
})();

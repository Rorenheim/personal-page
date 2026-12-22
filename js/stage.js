// The hero. One clip of Paul, lit two ways. In the dark only the rim light on his hair
// and shoulders shows while he turns his head; as he turns back the key light comes up
// and he is looking at you. It is the same footage throughout, so nothing has to match.
// On scroll the picture grains into dots, which land as the first row of tiles.
(() => {
  const canvas = document.getElementById("stage");
  const hero = document.querySelector(".hero");
  if (!canvas || !hero) return;

  const root = document.documentElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const narrow = window.matchMedia("(max-width: 900px)");
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  const intro = root.classList.contains("is-intro") && !reduced;

  // The rim light is always on. The key light is a dimmer over the whole picture, so the
  // face comes up evenly instead of highlights first, which reads as a skull.
  const LIGHT = `
    uniform float uLight;
    float lit(float l) {
      l = clamp((l - 0.03) * 1.06, 0.0, 1.0);
      return max(clamp((l - 0.86) / 0.14, 0.0, 1.0), l * uLight);
    }`;
  const PHOTO_VERTEX = `
    attribute vec2 aCorner;
    uniform vec2 uSize;
    varying vec2 vAt;
    void main() {
      vAt = aCorner * uSize;
      gl_Position = vec4(aCorner * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
    }`;
  const PHOTO_FRAGMENT = `
    precision highp float;
    varying vec2 vAt;
    uniform sampler2D uClip;
    uniform vec4 uFrame;
    uniform vec2 uSize;
    uniform float uDrift, uPhoto, uStrike;
    ${LIGHT}
    float clip(vec2 uv) {
      vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
      return texture2D(uClip, uv).r * inside.x * inside.y;
    }
    void main() {
      vec2 at = vAt + vec2(0.0, uDrift);
      vec2 uv = (at - uFrame.xy) / uFrame.zw;
      float v = lit(clip(uv));
      // Halation: the rim light glows into the dark around it.
      // Each pixel samples at its own angle and reach, so the glow has no rings in it.
      float grit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      float glow = 0.0;
      for (int i = 0; i < 12; i++) {
        float turn = (float(i) + grit) * 0.5236;
        vec2 dir = vec2(cos(turn), sin(turn)) * (0.55 + 0.9 * fract(grit * 7.0 + float(i) * 0.618)) * uSize.y / uFrame.zw;
        glow += lit(clip(uv + dir * 0.006)) * 0.5 + lit(clip(uv + dir * 0.016)) * 0.3 + lit(clip(uv + dir * 0.034)) * 0.2;
      }
      v = v * mix(1.25, 1.0, uLight) + glow / 12.0 * mix(0.85, 0.06, uLight);
      v *= smoothstep(1.0, 0.68, at.y / uSize.y);
      // The first light spreads from the opening dot.
      float far = distance(at, uSize * vec2(0.5, 0.46)) / uSize.y;
      v *= smoothstep(0.0, 0.35, uStrike * 1.5 - far);
      gl_FragColor = vec4(clamp(v, 0.0, 1.0) * uPhoto);
    }`;
  const VERTEX = `
    attribute vec2 aHome;
    attribute vec4 aLand;      // page x, page y, radius, alpha (radius 0: no landing spot)
    attribute vec2 aSeed;
    uniform sampler2D uClip;
    uniform vec4 uFrame;       // where the clip sits: x, y, width, height
    uniform vec2 uSize;
    uniform float uRatio, uCell, uScroll, uDrift, uFlight, uGrain;
    varying float vAlpha;
    varying float vRadius;
    ${LIGHT}
    void main() {
      float light = lit(texture2D(uClip, clamp((aHome - uFrame.xy) / uFrame.zw, 0.0, 1.0)).r);
      light *= smoothstep(1.0, 0.68, aHome.y / uSize.y);
      vec2 at = aHome - vec2(0.0, uDrift);
      float radius = light < 0.02 ? 0.0 : uCell * 0.5 * pow(light, 0.62);
      float alpha = 0.4 + 0.6 * light;
      // He pours out from the shoulders up, so the face is the last thing to go.
      float height = clamp(aHome.y / (uSize.y * 0.8), 0.0, 1.0);
      float wait = (1.0 - height) * 0.62 + aSeed.x * 0.2;
      float q = clamp(uFlight * 1.82 - wait, 0.0, 1.0);
      if (aLand.z > 0.0) {
        // Dots find their column first and then drop, which draws them into streams.
        float across = 1.0 - pow(1.0 - q, 2.4);
        float down = q * q * (3.0 - 2.0 * q);
        vec2 land = aLand.xy - vec2(0.0, uScroll);
        at = vec2(mix(at.x, land.x, across), mix(at.y, land.y, down));
        at.x += (aSeed.y - 0.5) * sin(q * 3.14159) * 34.0;
        radius = mix(radius, aLand.z, down);
        alpha = mix(alpha, aLand.w, down);
      } else {
        // The rest dim where they are, like embers.
        float out_ = smoothstep(0.0, 0.5, q);
        at.y += out_ * out_ * 26.0;
        radius *= 1.0 - out_;
        alpha *= 1.0 - out_;
      }
      vAlpha = alpha * uGrain;
      vRadius = radius * uRatio;
      bool seen = vRadius > 0.12 && uGrain > 0.0;
      gl_PointSize = seen ? vRadius * 2.0 + 2.0 : 0.0;
      gl_Position = seen ? vec4(at / uSize * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0) : vec4(2.0, 2.0, 0.0, 1.0);
    }`;
  const FRAGMENT = `
    precision mediump float;
    varying float vAlpha;
    varying float vRadius;
    void main() {
      float d = length(gl_PointCoord - 0.5) * (vRadius * 2.0 + 2.0);
      gl_FragColor = vec4(vAlpha * clamp(vRadius + 0.5 - d, 0.0, 1.0));
    }`;

  // The light comes up once per visit and stays up. Only a refresh plays it again.
  const again = performance.getEntriesByType("navigation")[0]?.type === "reload";
  let met = false;
  try { met = !again && sessionStorage.getItem("paul-lit") === "1"; } catch {}

  // The clip starts and ends on the same pose, so it can wait on either.
  const still = new Image();
  still.src = "assets/portrait-settle.jpg";
  const video = document.createElement("video");
  Object.assign(video, { muted: true, defaultMuted: true, playsInline: true, preload: "auto", tabIndex: -1 });
  video.setAttribute("playsinline", "");
  video.setAttribute("aria-hidden", "true");
  video.style.cssText = "position:fixed;width:1px;height:1px;opacity:0;pointer-events:none";
  if (!reduced && !met) {
    video.src = "assets/portrait-settle.mp4";
    document.body.append(video);
  }

  // ---------- the lighting cue
  const UP = 2.55;    // Clip time when he starts turning back to the camera.
  const RISE = 1.7;
  let light = reduced || met ? 1 : 0;
  let blocked = false;
  const ease = (k) => k * k * (3 - 2 * k);

  function cue() {
    light = reduced || blocked || met ? 1 : video.seeking ? 0 : ease(clamp((video.currentTime - UP) / RISE));
  }
  function play() {
    video.play().catch((error) => { if (error.name === "NotAllowedError") blocked = true; });
  }
  video.addEventListener("ended", () => {
    met = true;
    try { sessionStorage.setItem("paul-lit", "1"); } catch {}
    wake();
  });
  video.addEventListener("error", () => { blocked = true; });

  let gl = null;
  let photo = null;
  let points = null;
  let corners = null;
  let buffer = null;
  let count = 0;
  let width = 0;
  let height = 0;
  let ratio = 1;
  let cell = 6;
  let raf = 0;
  let opened = 0;
  let announced = false;
  let shot = -1;
  let from = 0;
  let to = 1;
  let landed = null;
  let glide = window.scrollY;
  let lastFrame = 0;

  function frameBox() {
    const h = height * (narrow.matches ? 0.98 : 1.2);
    const w = (h * 16) / 9;
    return [width * 0.5 - w * 0.508, height * (narrow.matches ? 0.13 : 0.05), w, h];
  }

  // Lays out the dots and notes how bright the lit portrait is under each one.
  function samplePortrait() {
    cell = narrow.matches ? 4 : clamp(height / 160, 5, 8);
    const cols = Math.ceil(width / cell);
    const rows = Math.ceil(height / cell);
    const small = document.createElement("canvas");
    small.width = cols;
    small.height = rows;
    const c = small.getContext("2d", { willReadFrequently: true });
    const [x0, y0, w, h] = frameBox();
    c.drawImage(still, x0 / cell, y0 / cell, w / cell, h / cell);
    const data = c.getImageData(0, 0, cols, rows).data;
    const dots = [];
    for (let i = 0; i < cols * rows; i += 1) {
      const y = Math.floor(i / cols);
      dots.push([((i % cols) + 0.5) * cell, (y + 0.5) * cell, (data[i * 4] / 255) * (1 - smooth(0.68, 1, y / rows))]);
    }
    return dots;
  }

  // Where the portrait starts to break up, and where the first tiles sit once it has landed.
  function measure() {
    const tile = document.querySelector(".work .card").getBoundingClientRect();
    from = height * 0.14;
    const above = narrow.matches ? Math.max(96, (height - tile.height) * 0.42) : 20;
    to = Math.max(from + 200, tile.top + window.scrollY - above);
  }

  function landing() {
    if (reduced || !window.Glyphs) return [];
    return (narrow.matches ? ["about"] : ["about", "work"]).map((name) => window.Glyphs[name]).filter(Boolean);
  }

  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }

  function build() {
    const dots = samplePortrait();
    const glyphs = landing();
    const spots = glyphs.flatMap((glyph) => glyph.dots()).sort((a, b) => a[0] - b[0]);
    const lit = [];
    const dark = [];
    dots.forEach(([, , value], i) => (value > 0.12 ? lit : value > 0.04 ? dark : []).push(i));
    const crew = [...shuffle(lit), ...shuffle(dark)].slice(0, spots.length).sort((a, b) => dots[a][0] - dots[b][0]);
    // Matching by horizontal order keeps the streams from crossing.
    const land = new Map(crew.map((dot, i) => [dot, spots[i]]));
    const data = new Float32Array(dots.length * 8);
    dots.forEach(([x, y], i) => data.set([x, y, ...(land.get(i) || [0, 0, 0, 0]), Math.random(), Math.random()], i * 8));
    count = dots.length;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    landed = null;
  }

  function compile(vertex, fragment, uniforms) {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    const at = Object.fromEntries(uniforms.map((name) => [name, gl.getUniformLocation(program, name)]));
    return { program, at, attribute: (name) => gl.getAttribLocation(program, name) };
  }

  function setup() {
    gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true });
    if (!gl || !gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)) { gl = null; return false; }
    photo = compile(PHOTO_VERTEX, PHOTO_FRAGMENT, ["uSize", "uFrame", "uDrift", "uPhoto", "uStrike", "uLight"]);
    points = compile(VERTEX, FRAGMENT, ["uFrame", "uSize", "uRatio", "uCell", "uScroll", "uDrift", "uFlight", "uGrain", "uLight"]);
    if (!photo || !points) { gl = null; return false; }
    corners = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, corners);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    buffer = gl.createBuffer();
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]
      .forEach(([name, value]) => gl.texParameteri(gl.TEXTURE_2D, name, value));
    upload(still);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return true;
  }

  function attributes(shader, source, stride, list) {
    gl.useProgram(shader.program);
    for (let i = 0; i < 3; i += 1) gl.disableVertexAttribArray(i);
    gl.bindBuffer(gl.ARRAY_BUFFER, source);
    list.forEach(([name, size, offset]) => {
      const index = shader.attribute(name);
      gl.enableVertexAttribArray(index);
      gl.vertexAttribPointer(index, size, gl.FLOAT, false, stride, offset);
    });
  }

  function upload(source) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, source);
  }

  // Without WebGL the lit portrait is simply shown.
  function drawStill() {
    document.querySelector(".stage-still")?.remove();
    const picture = document.createElement("div");
    picture.className = "stage-still";
    const [x, y, w, h] = frameBox();
    picture.style.background = `url("${still.src}") ${x}px ${y}px / ${w}px ${h}px no-repeat`;
    hero.before(picture);
  }

  function resize() {
    if (canvas.clientWidth === width && canvas.clientHeight === height) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    ratio = Math.min(window.devicePixelRatio || 1, 2);
    measure();
    if (!gl) { drawStill(); return; }
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
    build();
    wake();
  }

  function setLanded(next) {
    if (landed === next) return;
    landed = next;
    landing().forEach((glyph) => glyph.show(next));
  }

  function frame(now) {
    raf = 0;
    if (document.hidden || !gl) return;
    const scroll = window.scrollY;
    // The picture follows the scroll with a little weight, so wheel notches never show.
    const dt = Math.min(0.05, (now - lastFrame) / 1000 || 0.016);
    lastFrame = now;
    glide += (scroll - glide) * (1 - Math.exp(-dt * 10));
    if (reduced || Math.abs(scroll - glide) < 0.4) glide = scroll;
    const flight = reduced ? 0 : clamp((glide - from) / (to - from));
    // The photograph turns into dots before they take off.
    const grain = reduced ? 0 : ease(clamp(glide / from));
    const drift = reduced ? scroll : glide * 0.4;
    const strike = reduced ? 9 : (now - opened) / 1000;
    if (!reduced) {
      setLanded(flight >= 1);
      if (flight >= 1) video.pause();
      else if (video.paused && !met && !blocked && strike > 0) play();
    }
    cue();
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (flight < 1) {
      if (!reduced && video.readyState >= 2 && !video.seeking && video.currentTime !== shot) {
        shot = video.currentTime;
        upload(video);
      }
      const box = frameBox();
      if (grain < 1) {
        attributes(photo, corners, 0, [["aCorner", 2, 0]]);
        gl.uniform2f(photo.at.uSize, width, height);
        gl.uniform4f(photo.at.uFrame, ...box);
        gl.uniform1f(photo.at.uDrift, drift);
        gl.uniform1f(photo.at.uPhoto, 1 - grain);
        gl.uniform1f(photo.at.uStrike, Math.max(0, strike));
        gl.uniform1f(photo.at.uLight, light);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      if (grain > 0) {
        attributes(points, buffer, 32, [["aHome", 2, 0], ["aLand", 4, 8], ["aSeed", 2, 24]]);
        gl.uniform4f(points.at.uFrame, ...box);
        gl.uniform2f(points.at.uSize, width, height);
        gl.uniform1f(points.at.uRatio, ratio);
        gl.uniform1f(points.at.uCell, cell);
        gl.uniform1f(points.at.uScroll, scroll);
        gl.uniform1f(points.at.uDrift, drift);
        gl.uniform1f(points.at.uFlight, flight);
        gl.uniform1f(points.at.uGrain, grain);
        gl.uniform1f(points.at.uLight, light);
        gl.drawArrays(gl.POINTS, 0, count);
      }
    }
    if (!announced) {
      announced = true;
      document.dispatchEvent(new Event("field-ready"));
    }
    // Once he is lit and the page is still, there is nothing left to draw.
    const resting = (met || blocked) && strike > 2.5 && glide === scroll && (shot < 0 || shot === video.currentTime);
    if (!reduced && !resting && (flight < 1 || glide !== scroll)) wake();
  }

  function wake() {
    if (!raf && gl) raf = requestAnimationFrame(frame);
  }

  // With a mouse or trackpad the page rests on the greeting or on the tiles, never between
  // them: one gesture plays the whole flight, in either direction.
  function passage() {
    const wide = window.matchMedia("(min-width: 901px) and (hover: hover) and (pointer: fine)");
    const FULL = 1500;
    let flying = 0; // 1 down, -1 up
    let ticket = 0;
    let held = false; // The gesture that caused the flight is still running.
    let last = 0;
    let force = 0;
    let settling = 0;

    const jump = (y) => window.scrollTo({ top: y, behavior: "instant" });
    const inside = () => window.scrollY > 2 && window.scrollY < to - 2;

    // A trackpad keeps sending events after the fingers lift. Some browsers will not let
    // those be cancelled, so the page is locked until they stop.
    function lock(on) {
      root.style.scrollbarGutter = on ? "stable" : "";
      root.style.overflowY = on ? "hidden" : "";
    }

    function release() {
      held = false;
      if (!flying) lock(false);
    }

    function fly(way) {
      const begin = window.scrollY;
      const end = way > 0 ? Math.ceil(to) : 0;
      const time = Math.max(320, FULL * Math.sqrt(Math.min(1, Math.abs(end - begin) / to)));
      const opening = performance.now();
      flying = way;
      cancelAnimationFrame(ticket);
      window.clearTimeout(settling);
      const step = (now) => {
        const k = clamp((now - opening) / time);
        jump(begin + (end - begin) * (k < 0.5 ? 4 * k * k * k : 1 - (2 - 2 * k) ** 3 / 2));
        if (k < 1) { ticket = requestAnimationFrame(step); return; }
        flying = 0;
        if (!held) lock(false);
        // The tiles take the whole screen, so the menu bar steps aside for them.
        if (way > 0) window.setTimeout(() => { if (!flying) document.querySelector(".bar")?.classList.add("is-away"); }, 80);
      };
      ticket = requestAnimationFrame(step);
    }

    let quiet = 0;
    window.addEventListener("wheel", (event) => {
      if (!wide.matches || event.ctrlKey || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      const way = Math.sign(event.deltaY);
      const pull = Math.abs(event.deltaY);
      const now = performance.now();
      const fresh = now - last > 140 || way !== Math.sign(force) || pull > Math.abs(force) * 1.6 + 6;
      last = now;
      force = event.deltaY;
      const stop = () => { if (event.cancelable) event.preventDefault(); else lock(true); };
      window.clearTimeout(quiet);
      quiet = window.setTimeout(release, 140);

      if (flying) {
        stop();
        held = true;
        if (way !== flying && fresh) fly(way);
        return;
      }
      if (held && !fresh) { stop(); return; }
      if (held) release();
      const y = window.scrollY;
      if (way > 0 && y < to - 2) {
        stop();
        held = true;
        fly(1);
      } else if (way < 0 && y > 2 && y <= to + 2) {
        stop();
        held = true;
        fly(fresh ? -1 : 1);
      } else if (way < 0 && y > to && y + event.deltaY < to) {
        // Coming back up, the tiles are a stop of their own.
        stop();
        held = true;
        fly(1);
      }
    }, { passive: false });

    window.addEventListener("keydown", (event) => {
      if (!wide.matches || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const { key, target } = event;
      if (target.closest?.("input, textarea, select, [contenteditable], dialog")) return;
      if (key === " " && target.closest?.("button, a")) return;
      const y = window.scrollY;
      const up = key === "ArrowUp" || key === "PageUp" || (key === " " && event.shiftKey);
      const down = key === "ArrowDown" || key === "PageDown" || (key === " " && !event.shiftKey);
      if (!(down && y < to - 2) && !(up && y > 2 && y <= to + 2)) return;
      event.preventDefault();
      const way = down ? 1 : -1;
      if (flying !== way) fly(way);
    });

    // The scrollbar, Tab or a restored position can still leave the page in between.
    function settle() {
      window.clearTimeout(settling);
      settling = window.setTimeout(() => {
        if (!wide.matches || flying || !inside()) return;
        const focused = document.activeElement?.matches(".work :focus-visible");
        fly(focused || window.scrollY > to / 2 ? 1 : -1);
      }, 160);
    }
    window.addEventListener("onscrollend" in window ? "scrollend" : "scroll", settle, { passive: true });
    window.addEventListener("resize", settle);
    window.addEventListener("pageshow", settle);
    settle();
  }

  async function start() {
    try {
      await still.decode();
    } catch {
      root.classList.remove("is-intro");
      document.dispatchEvent(new Event("field-ready"));
      return;
    }
    if (document.fonts) await document.fonts.ready;
    const live = setup();
    // The lone dot gets a beat to itself before it opens.
    opened = performance.now() + (intro ? 650 : 0);
    glide = window.scrollY;
    resize();
    if (!reduced) passage();
    if (!live) document.dispatchEvent(new Event("field-ready"));
    window.setTimeout(() => root.classList.add("is-open"), intro ? 650 : 0);
    window.setTimeout(() => root.classList.remove("is-intro"), intro ? 2600 : 0);
    window.addEventListener("resize", resize);
    window.addEventListener("scroll", wake, { passive: true });
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("pageshow", wake);
    canvas.addEventListener("webglcontextlost", (event) => {
      event.preventDefault();
      setLanded(true);
      gl = null;
      canvas.hidden = true;
      drawStill();
    });
  }

  start();
})();

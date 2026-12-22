// Projects: one at a time, on a stage of its own. A camcorder viewfinder follows the
// pointer over the screenshots and zooms in; naming a detail sends it there. The film
// uses the same row for its chapters.
(() => {
  const main = document.querySelector(".projects");
  if (!main) return;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const narrow = window.matchMedia("(max-width: 1060px)");
  const links = [...main.querySelectorAll(".index a")];
  const index = main.querySelector(".index");
  const HOST = "https://www.youtube-nocookie.com";
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  main.classList.add("is-live");

  function stage(article) {
    const view = article.querySelector(".view");
    const board = view.querySelector(".board");
    const start = view.querySelector("[data-youtube]");
    const list = article.querySelector(".details");
    const buttons = [...list.querySelectorAll("button")];
    const figures = [...view.querySelectorAll("figure")];

    let current = -1;
    const mark = (next) => {
      if (next === current) return;
      current = next;
      buttons.forEach((button, i) => {
        if (i === next) button.setAttribute("aria-current", "true");
        else button.removeAttribute("aria-current");
      });
      const on = buttons[next];
      if (on && list.scrollWidth > list.clientWidth) list.scrollTo({ left: on.offsetLeft - list.offsetLeft - 60, behavior: reduced ? "auto" : "smooth" });
    };

    if (start) {
      const times = buttons.map((button) => Number(button.dataset.time));
      let player = null;
      const send = (message) => player?.contentWindow?.postMessage(JSON.stringify(message), HOST);
      const command = (func, ...args) => send({ event: "command", func, args });
      // Nothing is asked of YouTube until someone presses play.
      const play = (time = 0) => {
        if (player) {
          command("seekTo", time, true);
          command("playVideo");
          return;
        }
        player = document.createElement("iframe");
        player.title = "Rory launch film";
        player.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
        player.referrerPolicy = "strict-origin-when-cross-origin";
        player.src = `${HOST}/embed/${start.dataset.youtube}?autoplay=1&playsinline=1&rel=0&enablejsapi=1&origin=${encodeURIComponent(location.origin)}&start=${Math.floor(time)}`;
        player.addEventListener("load", () => send({ event: "listening", id: "rory" }));
        start.replaceWith(player);
        player.focus();
      };
      window.addEventListener("message", (event) => {
        if (event.origin !== HOST || event.source !== player?.contentWindow) return;
        let time;
        try { time = JSON.parse(event.data).info?.currentTime; } catch { return; }
        if (typeof time === "number") mark(times.findLastIndex((from) => time >= from - 1));
      });
      const pick = (i) => {
        mark(i);
        play(times[i]);
      };
      start.addEventListener("click", (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        play();
      });
      buttons.forEach((button, i) => button.addEventListener("click", () => pick(i)));
      return { count: buttons.length, at: () => current, pick, leave: () => command("pauseVideo"), home() {}, warm() {} };
    }

    // The picture inside is the same board again, larger.
    const finder = document.createElement("div");
    finder.className = "finder";
    finder.setAttribute("aria-hidden", "true");
    const copy = board.cloneNode(true);
    copy.querySelectorAll("img").forEach((img) => { img.alt = ""; });
    finder.innerHTML = `<div class="finder-picture"><span class="finder-corners"></span></div>
      <div class="finder-row finder-top"><span class="finder-rec">REC</span><span class="finder-time"></span></div>
      <div class="finder-row finder-bottom"><span class="finder-zoom"></span><span class="finder-scale"><i></i></span></div>`;
    finder.firstElementChild.prepend(copy);
    view.append(finder);
    const time = finder.querySelector(".finder-time");
    const zoom = finder.querySelector(".finder-zoom");
    const needle = finder.querySelector(".finder-scale i");

    // Where it looks (x, y), how large it is (w, h) and how close (z).
    const BODY = 80; // The two black strips, as in the stylesheet.
    let aim = null;
    let now = null;
    let raf = 0;
    let last = 0;
    let began = 0;
    let pinned = false;
    const two = (n) => String(Math.floor(n)).padStart(2, "0");

    function paint(clock) {
      const W = view.clientWidth;
      const H = view.clientHeight;
      const left = clamp(now.x - now.w / 2, 10, Math.max(10, W - now.w - 10));
      const top = clamp(now.y - (now.h + BODY) / 2, 10, Math.max(10, H - now.h - BODY - 10));
      finder.style.width = `${now.w}px`;
      finder.style.height = `${now.h + BODY}px`;
      finder.style.transform = `translate(${left}px, ${top}px)`;
      copy.style.width = `${W}px`;
      copy.style.height = `${H}px`;
      copy.style.transform = `translate(${now.w / 2 - now.x * now.z}px, ${now.h / 2 - now.y * now.z}px) scale(${now.z})`;
      const t = (clock - began) / 1000;
      time.textContent = `${two(t / 60)}:${two(t % 60)}:${two((t % 1) * 25)}`;
      zoom.textContent = `${now.z.toFixed(1)}x`;
      needle.style.transform = `translateX(${clamp((now.z - 1) / 3, 0, 1) * 81}px)`;
    }
    function run(clock) {
      raf = 0;
      if (!aim) return;
      const dt = Math.min(0.05, (clock - last) / 1000);
      last = clock;
      const follow = reduced ? 1 : 1 - Math.exp(-dt * 13);
      const close = reduced ? 1 : 1 - Math.exp(-dt * 6);
      now.x += (aim.x - now.x) * follow;
      now.y += (aim.y - now.y) * follow;
      now.w += (aim.w - now.w) * follow;
      now.h += (aim.h - now.h) * follow;
      now.z += (aim.z - now.z) * close;
      paint(clock);
      raf = requestAnimationFrame(run); // The timecode keeps running while it is out.
    }
    function look(next) {
      const fresh = !aim;
      aim = next;
      if (!fresh) return;
      // It comes in wide and zooms, like the real thing.
      now = { ...next, w: next.w * 0.8, h: next.h * 0.8, z: 1 };
      last = began = performance.now();
      finder.classList.add("is-on");
      if (!raf) raf = requestAnimationFrame(run);
    }
    function rest() {
      aim = null;
      pinned = false;
      cancelAnimationFrame(raf);
      raf = 0;
      finder.classList.remove("is-on");
      document.documentElement.classList.remove("finder-on");
      mark(-1);
    }

    function free(x, y) {
      const w = Math.min(460, view.clientWidth * (narrow.matches ? 0.86 : 0.52));
      look({ x, y, w, h: Math.min(w * 0.64, view.clientHeight - BODY - 20), z: 2.4 });
    }
    function target(i) {
      const { shot, box } = buttons[i].dataset;
      const figure = figures[shot];
      const [l, t, w, h] = box.split(" ").map(Number);
      const width = w * figure.offsetWidth;
      const height = h * figure.offsetHeight;
      const share = narrow.matches ? 0.92 : 0.7;
      const z = Math.min(4, view.clientWidth * share / width, (view.clientHeight * 0.82 - BODY) / height);
      mark(i);
      look({
        x: figure.offsetLeft + l * figure.offsetWidth + width / 2,
        y: figure.offsetTop + t * figure.offsetHeight + height / 2,
        w: width * z,
        h: height * z,
        z,
      });
    }
    function pick(i) {
      pinned = true;
      target(i);
    }

    const point = (event) => {
      const area = view.getBoundingClientRect();
      free(event.clientX - area.left, event.clientY - area.top);
    };
    view.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse") return;
      pinned = false;
      mark(-1);
      document.documentElement.classList.add("finder-on");
      point(event);
    });
    view.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") rest(); });
    // Without hover a tap brings it out, and the next one puts it away.
    view.addEventListener("click", (event) => {
      if (event.pointerType === "mouse") return;
      if (aim) rest();
      else point(event);
    });
    buttons.forEach((button, i) => {
      button.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") { pinned = false; target(i); } });
      button.addEventListener("click", () => pick(i));
    });
    list.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse" && !pinned) rest(); });
    new ResizeObserver(rest).observe(view);

    return {
      count: buttons.length,
      at: () => current,
      pick,
      leave: rest,
      home: rest,
      warm: () => view.querySelectorAll("img").forEach((img) => { img.loading = "eager"; }),
    };
  }

  const projects = links.map((link) => {
    const article = document.getElementById(link.hash.slice(1));
    return { id: article.id, article, ...stage(article) };
  });
  let here = -1;

  // With room, the chosen project opens inside the list. On small screens the list is a
  // strip, so the description stays with the project.
  const texts = projects.map(({ article }) => article.querySelector(".project-text"));
  const opens = links.map((link) => {
    const box = document.createElement("div");
    box.className = "opens";
    box.append(document.createElement("div"));
    link.after(box);
    return box;
  });
  function arrange() {
    texts.forEach((text, i) => {
      if (narrow.matches) projects[i].article.append(text);
      else opens[i].firstElementChild.append(text);
    });
    opens.forEach((box) => { box.hidden = narrow.matches; });
  }
  arrange();
  narrow.addEventListener("change", arrange);

  function open(next, first = false) {
    if (next === here) return;
    projects[here]?.leave();
    here = next;
    const project = projects[next];
    projects.forEach(({ article }, i) => { article.hidden = i !== next; });
    links.forEach((link, i) => {
      if (i === next) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
    opens.forEach((box, i) => box.classList.toggle("is-open", i === next));
    if (index.scrollWidth > index.clientWidth) index.scrollTo({ left: links[next].offsetLeft - 24, behavior: reduced ? "auto" : "smooth" });
    if (first) return;
    history.replaceState(null, "", `#${project.id}`);
    if (narrow.matches && project.article.getBoundingClientRect().top < 0) project.article.scrollIntoView({ behavior: "instant" });
    if (reduced) return;
    const timing = { duration: 700, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "backwards" };
    project.article.querySelector(".view").animate([{ opacity: 0, transform: "scale(0.94)" }, { opacity: 1, transform: "none" }], timing);
  }

  // The arrow keys walk through every detail, then on to the next project.
  function step(by) {
    const project = projects[here];
    const next = project.at() + by;
    if (next >= 0 && next < project.count) project.pick(next);
    else open((here + by + projects.length) % projects.length);
  }

  links.forEach((link, i) => {
    link.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      open(i);
    });
    link.addEventListener("pointerenter", () => projects[i].warm());
  });
  window.addEventListener("hashchange", () => {
    const i = links.findIndex((link) => link.hash === location.hash);
    if (i >= 0) open(i);
  });
  document.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.target.closest?.(".menu")) return;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      step(event.key === "ArrowRight" ? 1 : -1);
    }
    if (event.key === "Escape") projects[here].home();
  });

  open(Math.max(0, links.findIndex((link) => link.hash === location.hash)), true);
})();

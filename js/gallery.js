(() => {
  const icon = (path) =>
    `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;

  // Consecutive images become one thumbnail row, even without a wrapper.
  document.querySelectorAll(".post").forEach((post) => {
    const children = [...post.children];
    let group = [];
    const flush = () => {
      if (group.length > 1) {
        const gallery = document.createElement("div");
        gallery.className = "post-gallery";
        group[0].before(gallery);
        group.forEach((figure) => gallery.append(figure));
      }
      group = [];
    };
    children.forEach((el) => {
      const image = el.matches?.(".post-media") && el.querySelector("img") && !el.querySelector("video");
      if (image) group.push(el);
      else flush();
    });
    flush();
  });

  const galleries = [...document.querySelectorAll(".post-gallery")];
  const groups = [...document.querySelectorAll(".post")]
    .map((post) => [...post.querySelectorAll(".post-media img")])
    .filter((images) => images.length);
  if (!groups.length) return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const dialog = document.createElement("dialog");
  dialog.className = "lightbox";
  dialog.setAttribute("aria-label", "Larger image");
  dialog.innerHTML = `
    <div class="lightbox-shade"></div>
    <img alt="">
    <div class="lightbox-bar">
      <div class="steps">
        <button type="button" data-step="-1" aria-label="Previous image">${icon("M16 10H4M9 5l-5 5 5 5")}</button>
        <button type="button" data-step="1" aria-label="Next image">${icon("M4 10h12M11 5l5 5-5 5")}</button>
        <button type="button" data-close aria-label="Close">${icon("M5 5l10 10M15 5L5 15")}</button>
      </div>
    </div>
  `;
  document.body.append(dialog);

  const shade = dialog.querySelector(".lightbox-shade");
  const bar = dialog.querySelector(".lightbox-bar");
  const frame = dialog.querySelector("img");
  const arrows = [...dialog.querySelectorAll("[data-step]")];
  const OUT = "cubic-bezier(0.16, 1, 0.3, 1)";
  let shots = [];
  let index = 0;
  let closing = false;

  // The size is known before the picture shows, so nothing moves once it is there.
  function place() {
    const shot = shots[index];
    const side = window.innerWidth > 900 ? 48 : 12;
    const top = window.innerWidth > 900 ? 32 : 16;
    const width = window.innerWidth - side * 2;
    const height = window.innerHeight - top * 2 - 64;
    const scale = Math.min(width / shot.naturalWidth, height / shot.naturalHeight, 1.5);
    const w = shot.naturalWidth * scale;
    const h = shot.naturalHeight * scale;
    Object.assign(frame.style, {
      width: `${w}px`,
      height: `${h}px`,
      left: `${(window.innerWidth - w) / 2}px`,
      top: `${top + (height - h) / 2}px`,
    });
  }

  function show(next) {
    shots[index].style.visibility = "";
    index = (next + shots.length) % shots.length;
    const shot = shots[index];
    frame.src = shot.currentSrc || shot.src;
    frame.alt = shot.alt;
    arrows.forEach((button) => { button.hidden = shots.length < 2; });
    place();
  }

  // From the picture's place in the post to its place on screen, or back.
  function travel(back) {
    const from = shots[index].getBoundingClientRect();
    const to = frame.getBoundingClientRect();
    const small = { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})` };
    const steps = [small, { transform: "none" }];
    const timing = { duration: reduced.matches ? 0 : back ? 320 : 480, easing: OUT, fill: "both" };
    const fade = [{ opacity: 0 }, { opacity: 1 }];
    if (back) { steps.reverse(); fade.reverse(); }
    shade.animate(fade, timing);
    bar.animate(fade, timing);
    return frame.animate(steps, timing).finished;
  }

  // An open dialog covers everything else, so the page's dot cursor has to come along.
  function carryCursor(home) {
    document.querySelectorAll("#cursor-head, .cursor-dot").forEach((dot) => home.append(dot));
  }

  async function open(list, start) {
    if (dialog.open) return;
    shots = list;
    index = start;
    // Lazy or slow pictures: wait until the real size is known.
    await list[start].decode().catch(() => {});
    if (!list[start].naturalWidth) return;
    show(start);
    await frame.decode().catch(() => {});
    if (dialog.open) return;
    // Ready before it opens, so the first thing seen is the picture in its place.
    dialog.showModal();
    carryCursor(dialog);
    shots[index].style.visibility = "hidden";
    travel(false);
  }

  async function close() {
    if (closing || !dialog.open) return;
    closing = true;
    await travel(true).catch(() => {});
    shots[index].style.visibility = "";
    carryCursor(document.body);
    dialog.close();
    [frame, shade, bar].forEach((part) => part.getAnimations().forEach((animation) => animation.cancel()));
    closing = false;
  }

  function step(by) {
    if (closing || shots.length < 2) return;
    show(index + by);
    shots[index].style.visibility = "hidden";
    frame.getAnimations().forEach((animation) => animation.cancel());
    if (!reduced.matches) {
      frame.animate([{ opacity: 0, transform: `translateX(${by * 40}px)` }, { opacity: 1, transform: "none" }], { duration: 380, easing: OUT });
    }
  }

  // On touch the pictures are already large, so a tap leaves them alone.
  if (!window.matchMedia("(hover: none)").matches) groups.forEach((images) => images.forEach((img, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "post-zoom";
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-label", img.alt ? `View larger: ${img.alt}` : "View larger image");
    img.before(button);
    button.append(img);
    button.addEventListener("click", () => open(images, i));
  }));

  arrows.forEach((button) => button.addEventListener("click", () => step(Number(button.dataset.step))));
  dialog.addEventListener("cancel", (event) => { event.preventDefault(); close(); });
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") step(-1);
    if (event.key === "ArrowRight") step(1);
  });
  // The page behind stays where it is.
  dialog.addEventListener("wheel", (event) => event.preventDefault(), { passive: false });
  window.addEventListener("resize", () => { if (dialog.open) place(); });

  let swipe = null;
  let swiped = false;
  dialog.addEventListener("pointerdown", (event) => { swipe = event.clientX; swiped = false; });
  dialog.addEventListener("pointerup", (event) => {
    if (swipe === null) return;
    const dx = event.clientX - swipe;
    swipe = null;
    swiped = Math.abs(dx) > 48;
    if (swiped) step(dx < 0 ? 1 : -1);
  });
  dialog.addEventListener("click", (event) => {
    if (swiped || (event.target.closest("button") && !event.target.closest("[data-close]"))) return;
    close();
  });

  const narrow = window.matchMedia("(max-width: 900px)");

  function fit(gallery) {
    const images = [...gallery.querySelectorAll("img")];
    if (!images.length || images.some((img) => !img.naturalWidth)) return;
    const width = gallery.clientWidth;
    if (!width || Math.abs((gallery._fitWidth || 0) - width) < 1) return;
    const gap = parseFloat(getComputedStyle(gallery).columnGap) || 0;
    const maxH = narrow.matches ? 200 : 280;
    const sum = images.reduce((total, img) => total + img.naturalWidth / img.naturalHeight, 0);
    const natural = sum * maxH + gap * (images.length - 1);
    const height = natural > width ? Math.max(96, (width - gap * (images.length - 1)) / sum) : maxH;
    gallery.style.setProperty("--thumb-h", `${Math.round(height)}px`);
    gallery._fitWidth = width;
  }

  function fitAll() {
    galleries.forEach(fit);
  }

  galleries.forEach((gallery) => {
    gallery.querySelectorAll("img").forEach((img) => {
      if (img.complete) fit(gallery);
      else img.addEventListener("load", () => fit(gallery), { once: true });
    });
  });

  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(fitAll);
    galleries.forEach((gallery) => observer.observe(gallery));
  } else {
    window.addEventListener("resize", fitAll);
  }
  narrow.addEventListener("change", () => {
    galleries.forEach((gallery) => { gallery._fitWidth = 0; });
    fitAll();
  });
})();

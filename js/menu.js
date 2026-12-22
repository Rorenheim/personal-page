(() => {
  const bar = document.querySelector(".bar");
  if (!bar) return;

  const PAGES = [
    ["index.html", "Home"],
    ["about.html", "About"],
    ["work.html", "Work"],
    ["projects.html", "Personal projects"],
    ["blog.html", "Blog"],
    ["principles.html", "Guiding principles"],
    ["books.html", "Book recommendations"],
  ];

  const ELSEWHERE = [
    ["https://www.linkedin.com/in/kalaba", "LinkedIn"],
    ["https://github.com/Rorenheim?tab=repositories", "GitHub"],
    ["mailto:paul@kalaba.me", "Email"],
  ];

  const LEGAL = [
    ["imprint.html", "Imprint"],
    ["privacy.html", "Privacy policy"],
  ];

  const here = location.pathname.split("/").pop() || "index.html";
  const current = (href) => (href === here ? ' aria-current="page"' : "");
  const external = (href) => (href.startsWith("http") ? ' rel="noreferrer"' : "");

  const back = document.createElement("a");
  back.className = "back-home";
  back.href = "index.html";
  back.innerHTML = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 10H4M9 5 4 10l5 5"/></svg><span>Back</span>';
  if (here !== "index.html") {
    bar.append(back);
    const warmHome = document.createElement("link");
    warmHome.rel = "prefetch";
    warmHome.href = "index.html";
    document.head.append(warmHome);
  }

  // Wide screens: every page is one click away, right in the bar.
  const SHORT = { "projects.html": "Personal projects", "principles.html": "Principles", "books.html": "Books" };
  const nav = document.createElement("nav");
  nav.className = "nav";
  nav.setAttribute("aria-label", "Pages");
  nav.innerHTML = PAGES.slice(1).map(([href, label]) => `<a href="${href}"${current(href)}>${SHORT[href] || label}</a>`).join("") + '<span class="nav-dot" aria-hidden="true"></span>';
  const more = document.createElement("nav");
  more.className = "nav-more";
  more.setAttribute("aria-label", "Contact");
  more.innerHTML = [ELSEWHERE[0], ELSEWHERE[2]].map(([href, label]) => `<a href="${href}"${external(href)}>${label}</a>`).join("");
  bar.append(nav, more);

  const dot = nav.querySelector(".nav-dot");
  const point = (link) => {
    if (link) dot.style.setProperty("--x", `${link.offsetLeft + link.offsetWidth / 2}px`);
    dot.classList.toggle("is-on", Boolean(link));
  };
  const rest = () => point(nav.querySelector("[aria-current]"));
  nav.addEventListener("pointerover", (event) => { const link = event.target.closest("a"); if (link) point(link); });
  nav.addEventListener("pointerleave", rest);
  nav.addEventListener("focusin", (event) => point(event.target.closest("a")));
  nav.addEventListener("focusout", rest);
  rest();
  if (document.fonts) document.fonts.ready.then(rest);

  // The bar leaves on the way down and returns on the way up.
  let before = window.scrollY;
  function follow() {
    const y = Math.max(0, window.scrollY);
    bar.classList.toggle("is-solid", y > 24);
    if (Math.abs(y - before) < 6 && y > 24) return;
    bar.classList.toggle("is-away", y > before && y > 120);
    before = y;
  }
  window.addEventListener("scroll", follow, { passive: true });
  follow();

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "menu-toggle";
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", "menu");
  toggle.innerHTML = '<span class="menu-toggle-lines" aria-hidden="true"><span></span><span></span></span><span class="menu-toggle-label">Menu</span>';
  bar.append(toggle);

  const menu = document.createElement("div");
  menu.className = "menu";
  menu.id = "menu";
  menu.hidden = true;
  menu.innerHTML = `
    <nav class="menu-pages" aria-label="Pages">
      <ol>
        ${PAGES.map(([href, label], i) => `<li style="--i:${i}"><a href="${href}"${current(href)}>${label}</a></li>`).join("")}
      </ol>
    </nav>
    <div class="menu-foot">
      <nav class="menu-elsewhere" aria-label="Elsewhere">
        ${ELSEWHERE.map(([href, label]) => `<a href="${href}"${external(href)}>${label}</a>`).join("")}
      </nav>
      <nav class="menu-legal" aria-label="Legal">
        ${LEGAL.map(([href, label]) => `<a href="${href}"${current(href)}>${label}</a>`).join("")}
      </nav>
    </div>`;
  bar.after(menu);

  const root = document.documentElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const outside = () => [...document.body.children].filter((el) => el !== bar && el !== menu && el.id !== "field");
  let closing = 0;

  function open() {
    window.clearTimeout(closing);
    menu.hidden = false;
    // Force a style flush so the reveal transition runs from its closed state.
    void menu.offsetWidth;
    root.classList.add("menu-open");
    toggle.setAttribute("aria-expanded", "true");
    toggle.querySelector(".menu-toggle-label").textContent = "Close";
    outside().forEach((el) => { el.inert = true; });
    const first = menu.querySelector('[aria-current="page"]') || menu.querySelector("a");
    first.focus({ preventScroll: true });
  }

  function close({ restoreFocus = true } = {}) {
    root.classList.remove("menu-open");
    toggle.setAttribute("aria-expanded", "false");
    toggle.querySelector(".menu-toggle-label").textContent = "Menu";
    outside().forEach((el) => { el.inert = false; });
    if (restoreFocus) toggle.focus({ preventScroll: true });
    closing = window.setTimeout(() => { menu.hidden = true; }, reduced.matches ? 0 : 520);
  }

  const isOpen = () => root.classList.contains("menu-open");

  toggle.addEventListener("click", () => (isOpen() ? close() : open()));

  // Growing past the phone layout leaves nothing to close.
  window.matchMedia("(min-width: 901px)").addEventListener("change", (event) => {
    if (event.matches && isOpen()) close({ restoreFocus: false });
  });

  let leaving = false;
  back.addEventListener("click", (event) => {
    event.preventDefault();
    if (leaving) return;
    leaving = true;

    const href = back.href;
    const box = back.getBoundingClientRect();
    const ox = `${((box.left + box.width / 2) / window.innerWidth) * 100}%`;
    const oy = `${((box.top + box.height / 2) / window.innerHeight) * 100}%`;
    const go = () => {
      try {
        sessionStorage.setItem("home-return", String(Date.now()));
        sessionStorage.setItem("home-return-ox", ox);
        sessionStorage.setItem("home-return-oy", oy);
      } catch {}
      location.assign(href);
    };
    if (reduced.matches) {
      go();
      return;
    }

    const cover = document.createElement("div");
    cover.className = "leave-cover";
    cover.setAttribute("role", "status");
    cover.setAttribute("aria-label", "Loading");
    cover.style.setProperty("--ox", ox);
    cover.style.setProperty("--oy", oy);

    const sheet = document.createElement("div");
    sheet.className = "leave-sheet";
    cover.append(sheet);
    document.body.append(cover);
    [...document.body.children].forEach((el) => {
      if (el !== cover) el.inert = true;
    });
    root.classList.add("is-leaving");
    void sheet.offsetWidth;
    cover.classList.add("is-covering");

    let went = false;
    const finish = () => {
      if (went) return;
      went = true;
      go();
    };

    sheet.addEventListener("transitionend", (endEvent) => {
      if (endEvent.target !== sheet) return;
      if (endEvent.propertyName !== "clip-path" && endEvent.propertyName !== "-webkit-clip-path") return;
      finish();
    });
    window.setTimeout(finish, 1300);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && isOpen()) {
      event.preventDefault();
      close();
    }
  });

  menu.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (link && isHome(link.href) && restoreHome(event, link.href)) return;
    if (link && link.getAttribute("aria-current") === "page") {
      event.preventDefault();
      close();
    }
  });

  // Coming back through the history cache should never show a stale open menu or Back cover.
  window.addEventListener("pageshow", (event) => {
    if (isOpen()) close({ restoreFocus: false });
    if (event.persisted) resetLeave();
  });

  function resetLeave() {
    if (!leaving) return;
    leaving = false;
    document.querySelector(".leave-cover")?.remove();
    root.classList.remove("is-leaving");
    [...document.body.children].forEach((el) => { el.inert = false; });
  }

  function restoreHome(event, href) {
    const nav = window.navigation;
    const currentIndex = nav?.currentEntry?.index;
    const cachedHome = nav?.entries?.().filter((entry) =>
      entry.index < currentIndex && isHome(entry.url)
    ).at(-1);
    if (cachedHome) {
      event.preventDefault();
      try {
        nav.traverseTo(cachedHome.key).committed.catch(() => location.assign(href));
      } catch {
        location.assign(href);
      }
      return true;
    }
    if (isHome(document.referrer)) {
      event.preventDefault();
      history.back();
      return true;
    }
    return false;
  }

  function isHome(value) {
    try {
      const url = new URL(value, location.href);
      return url.origin === location.origin &&
        (url.pathname === "/" || url.pathname.endsWith("/index.html"));
    } catch {
      return false;
    }
  }
})();

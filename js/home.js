// Page exit and footer clock for the redesigned pages.
(() => {
  const root = document.documentElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)");

  // ---------- leaving: a dot opens from the click into the next page
  const LIGHT = ["work.html", "blog.html", "books.html", "imprint.html", "privacy.html"];
  let leaving = null;
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[href]");
    if (!link || reduced || !fine.matches || leaving || event.defaultPrevented) return;
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.target || link.hasAttribute("download")) return;
    if (link.closest(".menu")) return; // The menu is already a full sheet.
    const url = new URL(link.href);
    if (url.origin !== location.origin || url.pathname === location.pathname) return;
    event.preventDefault();
    const area = link.getBoundingClientRect();
    leaving = document.createElement("div");
    leaving.className = "leave-dot";
    // Keyboard activation has no position, so the dot opens from the link itself.
    leaving.style.setProperty("--x", `${event.detail ? event.clientX : area.left + area.width / 2}px`);
    leaving.style.setProperty("--y", `${event.detail ? event.clientY : area.top + area.height / 2}px`);
    leaving.style.background = LIGHT.includes(url.pathname.split("/").pop()) ? "#e4e4e2" : "#08080a";
    document.body.append(leaving);
    void leaving.offsetWidth;
    leaving.classList.add("is-on");
    window.setTimeout(() => location.assign(url.href), 430);
  });
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    leaving?.remove();
    leaving = null;
    root.classList.remove("is-intro");
  });

  // ---------- footer clock
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const yearEl = document.getElementById("year");
  const nowEl = document.getElementById("now");
  const compact = window.matchMedia("(max-width: 600px)");
  const pad = (n) => String(n).padStart(2, "0");
  function tick() {
    const date = new Date();
    const time = [date.getHours(), date.getMinutes(), date.getSeconds()].map(pad).join(":");
    const stamp = `${DAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]} · ${time}`;
    yearEl.textContent = String(date.getFullYear());
    nowEl.textContent = compact.matches ? time : stamp;
    nowEl.dateTime = date.toISOString();
    window.setTimeout(tick, 1000 - (Date.now() % 1000));
  }
  tick();
})();

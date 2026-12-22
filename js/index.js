// The index beside the content: marks the section being read.
(() => {
  const index = document.querySelector(".index");
  if (!index) return;
  const links = [...index.querySelectorAll("a")];
  const parts = links.map((link) => document.getElementById(link.hash.slice(1)));
  if (!links.length) return;
  let here = -1;

  function follow() {
    const line = window.innerHeight * 0.28;
    let next = 0;
    parts.forEach((part, i) => { if (part.getBoundingClientRect().top < line) next = i; });
    if (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4) next = parts.length - 1;
    if (next === here) return;
    here = next;
    links.forEach((link, i) => {
      if (i === next) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
    // On small screens the index is a strip, so keep the current entry in view.
    if (index.scrollWidth > index.clientWidth) index.scrollTo({ left: links[next].offsetLeft - 24, behavior: "smooth" });
  }

  // Late type and pictures change the layout, even in the middle of a scroll. So check
  // where the chosen section ended up, unless the visitor has scrolled since.
  let goal = null;
  let height = 0;
  let from = 0;
  function settle() {
    const now = document.documentElement.scrollHeight;
    if (!goal || (now === height && window.scrollY !== from)) return;
    height = now;
    goal.scrollIntoView();
  }
  function choose(part) {
    goal = part;
    height = document.documentElement.scrollHeight;
    from = window.scrollY;
    [900, 1800, 3000].forEach((wait) => window.setTimeout(() => { if (goal === part) settle(); }, wait));
    window.setTimeout(() => { if (goal === part) goal = null; }, 4200);
  }
  links.forEach((link, i) => link.addEventListener("click", () => choose(parts[i])));
  ["wheel", "touchmove", "keydown", "pointerdown"].forEach((type) => {
    window.addEventListener(type, () => { goal = null; }, { passive: true });
  });
  window.addEventListener("scrollend", settle);
  new ResizeObserver(follow).observe(document.body);
  const linked = parts.find((part) => part && `#${part.id}` === location.hash);
  if (linked) choose(linked);

  window.addEventListener("scroll", follow, { passive: true });
  window.addEventListener("resize", follow);
  follow();
})();

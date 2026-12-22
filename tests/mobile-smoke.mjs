import assert from "node:assert/strict";
import { openBrowser, sleep } from "./browser.mjs";

const browser = await openBrowser(9223);
const { send, evaluate, until, navigate, errors } = browser;
const viewport = (width) => send("Emulation.setDeviceMetricsOverride", { width, height: 844, deviceScaleFactor: 1, mobile: true });
try {
  await send("Emulation.setTouchEmulationEnabled", { enabled: true });
  await viewport(390);
  for (const page of ["about", "work", "projects", "blog", "principles", "books", "imprint", "privacy", "404", "index"]) {
    await navigate(`/${page}.html`);
    for (const width of [320, 390, 600, 768, 900]) {
      await viewport(width);
      await sleep(120);
      const fits = await evaluate(`(() => {
        const parts = [...document.querySelectorAll(".colophon a, .colophon span, .colophon time")].map((el) => el.getBoundingClientRect());
        return { page: document.documentElement.scrollWidth <= innerWidth, footer: parts.every((r) => r.left >= 0 && r.right <= innerWidth) };
      })()`);
      assert(fits.page && fits.footer, `${page} at ${width}px: ${JSON.stringify(fits)}`);
    }
    await viewport(390);
  }

  // Tapping a picture never enlarges it, and no picture is wider than its page.
  await navigate("/projects.html#casseo");
  await until('!!document.querySelector("#casseo:not([hidden]) .shots")');
  assert(await evaluate('(() => { const r = document.querySelector("#casseo .shots").getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })()'), "Casseo row fits");
  await evaluate('document.querySelector("#casseo .view").click()');
  assert.equal(await evaluate('document.querySelectorAll(".finder.is-on").length'), 0);
  await navigate("/blog.html");
  assert.equal(await evaluate('document.querySelectorAll(".post-zoom").length'), 0);
  assert(await evaluate('[...document.querySelectorAll(".post")].every((post) => post.getBoundingClientRect().right <= innerWidth)'), "Posts fit");
  await navigate("/index.html");

  await until('!document.documentElement.classList.contains("is-intro")');
  await evaluate('document.querySelector(".play").scrollIntoView({ block: "center", behavior: "instant" })');
  await sleep(400);
  await evaluate('document.querySelector(".play").click()');
  await until('window.__invaders.state().mode === "play"');
  await evaluate('scrollTo({ top: 0, behavior: "instant" })');
  await sleep(500);

  // A swipe scrolls the page and never opens a tile.
  await send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 195, y: 650 }] });
  for (let y = 630; y >= 350; y -= 20) {
    await send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 195, y }] });
    await sleep(20);
  }
  await send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await until("scrollY > 40");
  assert(await evaluate('location.pathname.endsWith("/index.html")'));

  await evaluate('scrollTo({ top: 0, behavior: "instant" })');
  await sleep(600);
  await evaluate('document.querySelector(".menu-toggle").click()');
  await sleep(700);
  await evaluate('document.querySelector(\'.menu a[href="about.html"]\').click()');
  await until('location.pathname.endsWith("/about.html")');
  assert.deepEqual(errors, []);
  console.log("PASS: ten pages at five widths, game, swipe, menu, no tap zoom");
} finally {
  await browser.close();
}

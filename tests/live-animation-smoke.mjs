import assert from "node:assert/strict";
import { openBrowser, sleep } from "./browser.mjs";

const browser = await openBrowser(9229);
const { send, evaluate, until, navigate, errors } = browser;
const picture = (name) => evaluate(`document.querySelector('[data-glyph="${name}"] canvas').toDataURL()`);
try {
  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await navigate("/");
  await until('!document.documentElement.classList.contains("is-intro")');
  for (const name of await evaluate('[...document.querySelectorAll("[data-glyph]")].map((el) => el.dataset.glyph)')) {
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: 0, y: 0 });
    const point = await evaluate(`(() => {
      const el = document.querySelector('[data-glyph="${name}"]').closest("a, .card");
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    await sleep(1500);
    const before = await picture(name);
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", ...point });
    let moved = false;
    for (let i = 0; i < 40 && !moved; i++) { await sleep(100); moved = (await picture(name)) !== before; }
    assert(moved, `${name} moves on hover`);
  }
  assert.deepEqual(errors, []);
  console.log("PASS: every tile glyph moves on hover");
} finally {
  await browser.close();
}

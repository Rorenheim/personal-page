import assert from "node:assert/strict";
import { openBrowser } from "./browser.mjs";

const browser = await openBrowser(9228);
const { send, evaluate, until, navigate, errors } = browser;
try {
  await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await navigate("/");
  await until('!document.documentElement.classList.contains("is-intro")');
  await until('document.querySelectorAll(\'link[rel="prefetch"]\').length >= 11');
  assert(!(await evaluate('performance.getEntriesByType("resource").some((r) => /Silhouette|youtube|\\.pdf/.test(r.name))')),
    "The homepage does not download large files it does not show");

  await evaluate('window.__homeInstance = "preserved"');
  await evaluate('document.querySelector(\'.nav a[href="about.html"]\').click()');
  await until('location.pathname.endsWith("/about.html") && !!document.querySelector("#menu a, .menu a")');
  await evaluate('document.querySelector(\'.menu a[href="index.html"]\').click()');
  await until('location.pathname === "/" || location.pathname.endsWith("/index.html")');
  assert.equal(await evaluate("window.__homeInstance"), "preserved", "Home in the menu reuses the homepage as it was left");

  // Every index entry leads somewhere, and following one marks it.
  for (const page of ["projects", "blog", "work"]) {
    await navigate(`/${page}.html`);
    await until('!!document.querySelector(".index [aria-current]")');
    assert(await evaluate('[...document.querySelectorAll(".index a[href^=\\"#\\"]")].every((a) => document.getElementById(a.hash.slice(1)))'), `${page} index targets exist`);
    await evaluate('document.querySelectorAll(".index a[href^=\\"#\\"]")[2].click()');
    await until('document.querySelectorAll(".index a[href^=\\"#\\"]")[2].hasAttribute("aria-current")');
  }
  assert.equal(await evaluate('document.querySelector(".save").getAttribute("download")'), "Paul-Kalaba-CV.pdf");
  assert.equal(await evaluate('fetch(document.querySelector(".save").href).then((r) => r.status)'), 200, "The CV can be downloaded");
  assert.deepEqual(errors, []);
  console.log("PASS: prefetching, homepage restoration, page indexes, CV download");
} finally {
  await browser.close();
}

// The printer on the Work page says what is coming out.
(() => {
  const printer = document.querySelector(".printer");
  const label = printer.querySelector(".printer-now span");
  const first = document.querySelector(".job");
  const end = document.querySelector(".receipt-end");
  const copy = printer.querySelector(".save");
  let still = 0;
  let copying = false;

  // js/index.js knows which job is being read.
  function report() {
    if (copying) return;
    const slot = printer.getBoundingClientRect().top;
    const job = first.getBoundingClientRect().top < slot * 0.3 && document.querySelector(".index [aria-current] .index-name");
    label.textContent = end.getBoundingClientRect().bottom < slot ? "Thank you, come again" : job ? `Printing ${job.textContent}` : "Printing";
  }

  function busy(time = 200) {
    printer.classList.add("is-busy");
    window.clearTimeout(still);
    still = window.setTimeout(() => printer.classList.remove("is-busy"), time);
  }

  window.addEventListener("scroll", () => { report(); busy(); }, { passive: true });
  window.addEventListener("resize", report);
  // Print hands over the CV itself.
  copy.addEventListener("click", () => {
    copying = true;
    label.textContent = "Printing your copy";
    busy(2200);
    window.setTimeout(() => { copying = false; report(); }, 2400);
  });
  // ---------- printed live: the date, the reader's time, the barcode
  const pad = (n) => String(n).padStart(2, "0");
  const now = new Date();
  document.getElementById("printed").textContent = `${pad(now.getDate())}.${pad(now.getMonth() + 1)}.${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const spent = document.getElementById("spent");
  const start = performance.now();
  window.setInterval(() => {
    const s = Math.floor((performance.now() - start) / 1000);
    spent.textContent = `${Math.floor(s / 60)}:${pad(s % 60)}`;
  }, 1000);

  const bars = document.querySelector(".bars");
  bars.width = 580;
  bars.height = 84;
  const ink = bars.getContext("2d");
  ink.fillStyle = "#141414";
  for (let x = 0, seed = 7; x < 576;) {
    seed = (seed * 16807) % 2147483647;
    const w = 2 + (seed % 4) * 2;
    ink.fillRect(x, 0, w, 84);
    x += w + 2 + ((seed >> 4) % 3) * 2;
  }

  report();
  busy(1500);
})();

(() => {
  "use strict";
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
  document.documentElement.classList.add("js-rv");
  const count = (el) => { const end = Number(el.dataset.count); if (!Number.isFinite(end) || el.dataset.done) return; el.dataset.done = 1; const t0 = performance.now();
    const step = (t) => { const k = Math.min(1, (t - t0) / 1100); el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); };
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); e.target.querySelectorAll("[data-count]").forEach(count); io.unobserve(e.target); } }), { threshold: .15 });
  const scan = () => document.querySelectorAll(".rv:not(.seen)").forEach((el, i) => { el.classList.add("seen"); el.style.setProperty("--d", i % 3); io.observe(el); });
  new MutationObserver(scan).observe(document.getElementById("app"), { childList: true });
  scan();
})();

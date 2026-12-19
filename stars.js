(() => {
  const STAR_COUNT = 150;
  let seed = 20261219;
  const random = () => {
    // mulberry32
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const sky = document.createElement("div");
  sky.className = "sky";
  sky.setAttribute("aria-hidden", "true");

  for (let i = 0; i < STAR_COUNT; i++) {
    const star = document.createElement("div");
    const size = random() * 3 + 1; // between 1 and 4px
    star.className = "star";
    star.style.left = random() * 100 + "vw";
    star.style.top = random() * 100 + "vh";
    star.style.width = star.style.height = size + "px";
    star.style.animationDelay = random() + "s";
    star.style.animationDuration = random() * 2 + 1 + "s";
    sky.appendChild(star);
  }

  document.body.prepend(sky);
})();

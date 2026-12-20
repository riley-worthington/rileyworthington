// The phone's lock screen: a clock, and a knob to slide across to get in.

export default function showLock(lock, unlock) {
  const clock = lock.querySelector(".clock");
  const slider = lock.querySelector(".slider");
  const knob = slider.querySelector("button");

  // Like an iPhone, the time goes without AM or PM.
  const format = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
  const tick = () => {
    const parts = format.formatToParts(new Date()).filter((part) => part.type !== "dayPeriod");
    clock.textContent = parts.map((part) => part.value).join("").trim();
  };
  tick();
  setInterval(tick, 1000);

  let start = null;
  const travel = () => slider.clientWidth - knob.offsetWidth - 2 * knob.offsetLeft;
  const move = (x) => slider.style.setProperty("--slid", `${x}px`);
  const distance = (event) => Math.min(travel(), Math.max(0, event.clientX - start));

  knob.addEventListener("pointerdown", (event) => {
    start = event.clientX;
    knob.setPointerCapture(event.pointerId);
    slider.classList.add("dragging");
  });
  knob.addEventListener("pointermove", (event) => {
    if (start !== null) move(distance(event));
  });
  function release(event) {
    if (start === null) return;
    const far = event.type === "pointerup" && distance(event) >= travel() * 0.85;
    start = null;
    slider.classList.remove("dragging");
    // Let go too soon and the knob springs back.
    move(0);
    if (far) unlock();
  }
  knob.addEventListener("pointerup", release);
  knob.addEventListener("pointercancel", release);
  // A keyboard or screen reader can't drag, so pressing the knob unlocks too.
  knob.addEventListener("click", (event) => {
    if (event.detail === 0) unlock();
  });
}

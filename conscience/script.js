(() => {
  "use strict";
  document.documentElement.classList.add("js");

  /* ---------- Two entrances: one view at a time, routed by #hash ---------- */
  const views = [...document.querySelectorAll(".view")];
  const names = views.map(v => v.dataset.view);
  const navLinks = document.querySelectorAll(".doors-nav a");

  function show(name, scroll) {
    if (!names.includes(name)) name = "home";
    views.forEach(v => v.classList.toggle("active", v.dataset.view === name));
    navLinks.forEach(a => a.classList.toggle("current", a.dataset.go === name));
    // The real cases appear on every page: under the doors at home, under the headline elsewhere.
    const proof = document.querySelector(".proof"), view = document.getElementById(name);
    const anchor = view && (view.querySelector(".doors") || view.querySelector(".page-hero"));
    if (proof && anchor && anchor.nextElementSibling !== proof) anchor.after(proof);
    // The worker request tool lives on the workers page and is shown live on the lawyers page.
    const builder = document.getElementById("builder"), slot = document.querySelector('.builder-slot[data-slot="' + name + '"]');
    if (builder && slot && slot.nextElementSibling !== builder) slot.after(builder);
    if (scroll) window.scrollTo({ top: 0, behavior: "instant" });
  }

  document.addEventListener("click", e => {
    const link = e.target.closest("[data-go]");
    if (!link) return;
    e.preventDefault();
    const name = link.dataset.go;
    try { history.pushState(null, "", "#" + name); } catch (_) { location.hash = name; }
    show(name, true);
  });
  window.addEventListener("popstate", route);
  // An in-page anchor like #builder lives inside the workers view.
  function route() {
    const h = location.hash.slice(1);
    if (!h || names.includes(h)) { show(h, true); return; }
    const target = document.getElementById(h);
    const parent = target && target.closest(".view");
    show(parent ? parent.dataset.view : "home");
    if (target) target.scrollIntoView({ behavior: "instant" });
  }
  window.addEventListener("hashchange", route);
  route();

  /* ---------- Request builder (nothing leaves the page) ---------- */
  const $ = id => document.getElementById(id);
  const fields = { name: $("f-name"), task: $("f-task"), belief: $("f-belief"), conflict: $("f-conflict"), alt: $("f-alt") };
  const letter = $("b-letter"), copyBtn = $("b-copy"), status = $("b-status"), sampleBtn = $("b-sample");
  if (!letter || !fields.task) return;

  const blanks = {
    name: "[your name]",
    task: "[what you're being told to do with AI]",
    belief: "[your belief, in your words]",
    conflict: "[why using AI breaks that belief]",
    alt: "[how you'll still do the job]"
  };
  const val = k => (fields[k].value || "").trim();
  const clean = s => s.replace(/[.\s]+$/, "");

  function parts() {
    const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
    const v = k => val(k) ? { t: k === "name" ? val(k) : clean(val(k)), blank: false } : { t: blanks[k], blank: true };
    return [
      { t: today + "\n\nTo: Human Resources\nRe: Request for religious accommodation\n\nI am asking to be excused from personally using AI tools in my job, as a religious accommodation under Title VII of the Civil Rights Act.\n\nThe requirement: " },
      v("task"), { t: ".\n\nMy belief: " }, v("belief"),
      { t: ".\n\nThe conflict: " }, v("conflict"),
      { t: ".\n\nWhat I propose: " }, v("alt"),
      { t: ".\n\nI will keep doing every part of my job that doesn't require me to personally use AI. I'm not asking anyone else to stop using it. Please confirm in writing that you received this request, and let me know when we can discuss it.\n\nThank you,\n" },
      v("name")
    ];
  }

  function render() {
    letter.replaceChildren();
    parts().forEach(p => {
      if (p.blank) { const s = document.createElement("span"); s.className = "blank"; s.textContent = p.t; letter.appendChild(s); }
      else letter.appendChild(document.createTextNode(p.t));
    });
  }
  Object.values(fields).forEach(f => f.addEventListener("input", render));

  sampleBtn.addEventListener("click", () => {
    fields.name.value = "Jordan Lee";
    fields.task.value = "Use Copilot to draft all client emails, starting January 15";
    fields.belief.value = "I believe my work must come from my own mind and conscience. Handing my thinking to a machine violates that";
    fields.conflict.value = "Letting AI write in my name means presenting a machine's words as my own, which I believe is a lie";
    fields.alt.value = "I'll keep writing client emails myself, on the same deadlines. A colleague can run AI on the shared templates";
    render();
    status.textContent = "This is an example. Replace every answer with what's true for you.";
  });

  copyBtn.addEventListener("click", () => {
    const text = letter.textContent;
    const missing = Object.keys(fields).filter(k => !val(k));
    const done = () => {
      copyBtn.textContent = "Copied";
      status.textContent = missing.length ? "Copied. You still have " + missing.length + " blank" + (missing.length > 1 ? "s" : "") + " to fill in before you send it." : "Copied. Send it to HR, keep a copy and write down the date.";
      setTimeout(() => { copyBtn.textContent = "Copy"; }, 2000);
    };
    const fallback = () => {
      const r = document.createRange(); r.selectNodeContents(letter);
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      status.textContent = "Your request is selected. Press Ctrl+C (or ⌘C) to copy it.";
    };
    try { navigator.clipboard.writeText(text).then(done, fallback); } catch (_) { fallback(); }
  });

  render();
})();

/* Example rail arrows */
(() => {
  const rail = document.getElementById("cases"), prev = document.getElementById("cases-prev"), next = document.getElementById("cases-next");
  if (!rail || !prev || !next) return;
  const step = () => (rail.querySelector("li")?.offsetWidth || 340) + 16;
  // Move the strip ourselves (no reliance on browser smooth-scroll), with snapping off during the move.
  // iPhone Safari can snap a programmatic smooth scroll straight back to where it started.
  let anim = 0;
  const glide = to => {
    cancelAnimationFrame(anim);
    const from = rail.scrollLeft, max = rail.scrollWidth - rail.clientWidth;
    to = Math.max(0, Math.min(max, to));
    if (Math.abs(to - from) < 1) return;
    const dur = 650, t0 = performance.now();
    rail.style.scrollSnapType = "none";
    const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    const frame = now => {
      const t = Math.min(1, (now - t0) / dur);
      rail.scrollLeft = from + (to - from) * ease(t);
      if (t < 1) anim = requestAnimationFrame(frame);
      else setTimeout(() => { rail.style.scrollSnapType = ""; }, 60);
    };
    anim = requestAnimationFrame(frame);
  };
  const update = () => {
    prev.disabled = rail.scrollLeft < 8;
    next.disabled = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 8;
  };
  prev.addEventListener("click", () => glide(rail.scrollLeft - step()));
  next.addEventListener("click", () => glide(rail.scrollLeft + step()));
  rail.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  update();

  /* Auto-advance: one card every 3.5s, loops. It keeps moving under a resting mouse;
     a click, touch, drag, wheel or keyboard use pauses it a few seconds. It can never stay stuck. */
  let pausedUntil = 0;
  const hold = ms => { pausedUntil = Math.max(pausedUntil, Date.now() + ms); };
  rail.addEventListener("pointerdown", () => { cancelAnimationFrame(anim); rail.style.scrollSnapType = ""; hold(5000); });
  rail.addEventListener("wheel", () => hold(4000), { passive: true });
  rail.addEventListener("focusin", () => hold(6000));
  [prev, next].forEach(btn => btn.addEventListener("click", () => hold(7000)));

  const tick = () => {
    if (Date.now() < pausedUntil || document.hidden) return;
    const r = rail.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return; // only move while on screen
    const atEnd = rail.scrollLeft + rail.clientWidth > rail.scrollWidth - 8;
    glide(atEnd ? 0 : rail.scrollLeft + step());
  };
  setInterval(tick, 3500);
})();

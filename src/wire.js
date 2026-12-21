(() => {
  // Wires crossing a dusk sky with swallows sitting on them. Everything hangs still until a pointer
  // crosses a wire, which then quivers and settles, carrying its birds with it.
  const svg = document.getElementById("wires");
  const hero = svg.parentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const PARTS = 32; // straight pieces per wire

  // Each wire: height at the left edge, height at the right, sag (all fractions of the hero's height), thickness.
  const WIRES = [
    [0.375, 0.05, 0.05, 1.5],
    [0.4, 0.125, 0.055, 1.6],
    [0.425, 0.2, 0.06, 1.8],
    [0.47, 0.33, 0.055, 2.1],
    [0.495, 0.41, 0.06, 2.3],
  ];
  // Each bird: wire, distance along it, size, facing left. Phones use the shorter list.
  const BIRDS = [
    [1, 0.66, 1.25, 0],
    [1, 0.681, 1.25, 1],
    [1, 0.718, 1.18, 0],
    [2, 0.8, 1.25, 1],
    [3, 0.36, 1.25, 1],
    [3, 0.383, 1.19, 1],
  ];
  const BIRDS_SMALL = [
    [1, 0.66, 0.95, 0],
    [1, 0.7, 0.95, 1],
    [1, 0.77, 0.9, 0],
    [2, 0.8, 0.95, 1],
    [3, 0.36, 0.95, 1],
  ];
  // Feet at 0,0, facing right.
  const SWALLOW =
    "M-3.2 0C-4.6-3-4.4-7.5-1.8-10.2C-1.5-12.6.9-13.7 2.7-12.5L4.8-11.6L2.9-10.9C3.8-7.3 2.6-2.9.4 0L-1.6 8.5L-1.9 3L-4.3 8Z";

  let W, H;
  let wires = [];
  let frame = 0;
  let prev = null;

  function add(name, attrs, parent = svg) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    return parent.appendChild(el);
  }

  // Draws a wire with its middle pushed `off` pixels down, and moves its birds to match.
  function shape(wire, off) {
    const lift = (t) => off * Math.sin(Math.PI * t);
    wire.el.setAttribute(
      "d",
      "M" + wire.pts.map(([x, y], i) => x.toFixed(1) + " " + (y + lift(i / PARTS)).toFixed(1)).join("L"),
    );
    for (const b of wire.birds) {
      b.el.setAttribute("transform", `translate(${b.x.toFixed(1)} ${(b.y + lift(b.t)).toFixed(2)}) scale(${b.flip ? -b.size : b.size} ${b.size})`);
    }
  }

  function draw() {
    W = hero.clientWidth;
    H = hero.clientHeight;
    svg.textContent = "";

    let land = `M0 ${H}`;
    for (let x = 0; x <= W + 6; x += 6) {
      const u = x / Math.max(W, 900);
      const y = H * (0.664 - 0.012 * Math.sin(u * 5 + 0.6) - 0.006 * Math.sin(u * 13 + 2) - 0.0016 * Math.sin(u * 61));
      land += `L${x} ${y.toFixed(1)}`;
    }
    add("path", { d: `${land}L${W + 6} ${H}Z`, class: "solid" });

    wires = WIRES.map(([left, right, sag, width]) => {
      const pts = [];
      for (let i = 0; i <= PARTS; i++) {
        const t = i / PARTS;
        pts.push([-20 + (W + 40) * t, H * (left + (right - left) * t ** 1.25 + sag * 4 * t * (1 - t))]);
      }
      return { pts, el: add("path", { "stroke-width": width }), birds: [], amp: 0, start: 0 };
    });

    for (const [n, t, size, flip] of W < 700 ? BIRDS_SMALL : BIRDS) {
      const { pts, birds } = wires[n];
      const i = Math.floor(t * PARTS);
      const f = t * PARTS - i;
      const [a, b] = [pts[i], pts[i + 1]];
      const el = add("path", { d: SWALLOW, class: "solid" });
      birds.push({ el, t, size, flip, x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f });
    }
    for (const wire of wires) shape(wire, 0);
  }

  function tick(now) {
    frame = 0;
    for (const wire of wires) {
      if (!wire.amp) continue;
      const s = (now - wire.start) / 1000;
      const amp = wire.amp * Math.exp(-2.2 * s);
      if (amp < 0.15) wire.amp = 0;
      shape(wire, wire.amp && amp * Math.sin(44 * s));
      if (wire.amp && !frame) frame = requestAnimationFrame(tick);
    }
  }

  function pluck(wire, amp) {
    if (still.matches) return;
    wire.amp = amp;
    wire.start = performance.now();
    frame ||= requestAnimationFrame(tick);
  }

  const heightAt = (wire, x) => {
    const p = Math.min(PARTS - 1e-6, Math.max(0, ((x + 20) / (W + 40)) * PARTS));
    const i = Math.floor(p);
    return wire.pts[i][1] + (wire.pts[i + 1][1] - wire.pts[i][1]) * (p - i);
  };
  const point = (e) => {
    const r = hero.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  hero.addEventListener("pointermove", (e) => {
    const [x, y] = point(e);
    if (prev) {
      const speed = Math.hypot(x - prev[0], y - prev[1]);
      for (const wire of wires) {
        const above = prev[1] < heightAt(wire, prev[0]);
        if (above !== y < heightAt(wire, x)) pluck(wire, Math.min(8, 3 + speed * 0.25));
      }
    }
    prev = [x, y];
  });
  hero.addEventListener("pointerdown", (e) => {
    const [x, y] = point(e);
    for (const wire of wires) if (Math.abs(y - heightAt(wire, x)) < 14) pluck(wire, 6);
  });
  hero.addEventListener("pointerleave", () => (prev = null));

  new ResizeObserver(() => {
    if (hero.clientWidth !== W || hero.clientHeight !== H) draw();
  }).observe(hero);
  draw();
})();

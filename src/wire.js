(() => {
  // Wires crossing a dusk sky with swallows sitting on them. A pointer crossing a wire sends a ripple
  // along it; birds on that wire take off as the ripple reaches them, and come back a while later.
  // Frames are only drawn while something is moving.
  const svg = document.getElementById("wires");
  const hero = svg.parentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const N = 48; // straight pieces per wire
  const STEP = 1 / 240; // seconds per step of the wire simulation

  // Each wire: height at the left edge, height at the right, sag (all fractions of the hero's height),
  // thickness, and how many times a second it swings.
  const WIRES = [
    [0.375, 0.05, 0.05, 1.5, 1.75],
    [0.4, 0.125, 0.055, 1.6, 1.6],
    [0.425, 0.2, 0.06, 1.8, 1.5],
    [0.47, 0.33, 0.055, 2.1, 1.35],
    [0.495, 0.41, 0.06, 2.3, 1.25],
  ];
  // Where the birds start: wire, distance along it, size, and which way they face. Phones use the shorter list.
  const BIRDS = [
    [1, 0.66, 1.25, 1],
    [1, 0.681, 1.25, -1],
    [1, 0.718, 1.18, 1],
    [2, 0.8, 1.25, -1],
    [3, 0.36, 1.25, -1],
    [3, 0.383, 1.19, -1],
  ];
  const BIRDS_SMALL = [
    [1, 0.66, 0.95, 1],
    [1, 0.7, 0.95, -1],
    [1, 0.77, 0.9, 1],
    [2, 0.8, 0.95, -1],
    [3, 0.36, 0.95, -1],
  ];
  // Both face right. Sitting has its feet at 0,0; flying has its shoulders near 0,0.
  const SITTING =
    "M-3.2 0C-4.6-3-4.4-7.5-1.8-10.2C-1.5-12.6.9-13.7 2.7-12.5L4.8-11.6L2.9-10.9C3.8-7.3 2.6-2.9.4 0L-1.6 8.5L-1.9 3L-4.3 8Z";
  const FLYING =
    "M9.6.3L7.7-1.1C6.7-2.6 4.7-2.9 3-2.6C-.5-2.3-4-1.5-6.5-.9L-14.5-2.8L-8.8.1L-14 2.4L-6 1C-3 2.1 2 2.6 5 1.9C6.8 1.5 7.9.9 9.6.3Z";
  const UPRIGHT = -1.2; // a sitting bird's body angle, in radians

  let W, H, small;
  let wires = [];
  let birds = [];
  let frame = 0;
  let last = 0;
  let spare = 0; // time not yet simulated
  let clock = 0; // seconds of motion so far
  let prev = null;
  let idle = 0;

  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  function add(name, attrs, parent = svg) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    return parent.appendChild(el);
  }

  // ---- Wires. Each is a string fixed at both ends: `u` is how far each point is from rest, `v` its speed.

  // A value from one of a wire's arrays, at distance t along it.
  function along(values, t) {
    const p = clamp(t, 0, 0.99999) * N;
    const i = Math.floor(p);
    return mix(values[i], values[i + 1], p - i);
  }
  const xAt = (t) => -20 + (W + 40) * t;
  const tAt = (x) => (x + 20) / (W + 40);
  const heightAt = (wire, t) => along(wire.y, t) + along(wire.u, t);

  // Pushes a wire by roughly `size` pixels at one place. The push swells and fades, so nothing jumps.
  function push(wire, t, size) {
    if (wire.pushes.length < 6) wire.pushes.push({ at: t * N, force: size * wire.c * 5.2, age: 0 });
    wire.moving = true;
  }

  function stepWire(wire) {
    const { u, v, c, pushes } = wire;
    for (const p of pushes) {
      p.age += STEP;
      const f = p.force * Math.sin((Math.PI * Math.min(p.age, 0.12)) / 0.12) * STEP;
      for (let i = Math.max(1, Math.floor(p.at - 7)); i < Math.min(N, p.at + 8); i++) {
        v[i] += f * Math.exp(-((i - p.at) ** 2) / 10);
      }
    }
    if (pushes.length && pushes[0].age > 0.12) pushes.shift();
    // The second term smooths out sharp corners; the last lets the wire come to rest.
    const { a } = wire;
    for (let i = 1; i < N; i++) {
      a[i] = c * c * (u[i - 1] - 2 * u[i] + u[i + 1]) + 45 * (v[i - 1] - 2 * v[i] + v[i + 1]) - 2.1 * v[i];
    }
    for (let i = 1; i < N; i++) {
      v[i] += a[i] * STEP;
      u[i] += v[i] * STEP;
    }
  }

  function drawWire(wire) {
    const { y, u } = wire;
    const px = (i) => xAt(i / N).toFixed(1);
    // Curves through the midpoints, so the line has no corners.
    let d = `M${px(0)} ${(y[0] + u[0]).toFixed(2)}`;
    for (let i = 1; i < N; i++) {
      const next = (y[i] + u[i] + y[i + 1] + u[i + 1]) / 2;
      d += `Q${px(i)} ${(y[i] + u[i]).toFixed(2)} ${px(i + 0.5)} ${next.toFixed(2)}`;
    }
    wire.el.setAttribute("d", `${d}L${px(N)} ${(y[N] + u[N]).toFixed(2)}`);
  }

  // ---- Birds. A bird is sitting (flight is null), flying along a curve, or away (out of sight).

  // Where a bird's shoulders are when it sits at its perch.
  const perch = (b) => [xAt(b.t), heightAt(wires[b.wire], b.t) - 4 * b.size];

  // A free place on one of the middle wires, not too close to another bird.
  function findPerch(b) {
    for (let tries = 0; tries < 40; tries++) {
      const wire = 1 + Math.floor(rnd(0, 3));
      const t = rnd(0.14, 0.88);
      const free = birds.every((o) => o === b || o.wire !== wire || Math.abs(o.t - t) * W > 30);
      if (free && clock > wires[wire].alarm) return [wire, t];
    }
    return [b.wire, b.t];
  }

  // Starts a flight from where the bird is now. `land` means it ends on the bird's perch.
  function fly(b, points, time, land) {
    if (!b.flight) {
      b.pos = null;
      b.vel = [points[1][0] - points[0][0], points[1][1] - points[0][1]];
    }
    if (b.away) b.face = b.facing = Math.sign(b.vel[0]);
    b.flight = { points, time, land, age: 0, perched: !b.away && !b.flight };
    b.away = false;
    b.glide = rnd(0, 6);
    b.sit.setAttribute("display", "none");
    b.wings.setAttribute("display", "inline");
    wake();
  }

  function leave(b) {
    const inAir = b.flight;
    const [x, y] = inAir ? b.pos : perch(b);
    // Off towards the nearer side, mostly, climbing away.
    const dir = Math.random() < 0.8 ? (x > W * 0.45 ? 1 : -1) : x > W * 0.45 ? -1 : 1;
    const out = dir > 0 ? W + 60 : -60;
    const far = Math.abs(out - x);
    const first = inAir ? [x + b.vel[0] * 0.5, y + b.vel[1] * 0.5] : [x + dir * rnd(20, 60), y - rnd(50, 100)];
    const end = [out, clamp(y - rnd(-20, 0.3 * H), -40, H * 0.5)];
    const bend = [x + dir * far * rnd(0.45, 0.7), y - rnd(-0.06, 0.2) * H];
    if (!inAir) push(wires[b.wire], b.t, 2.5);
    fly(b, [[x, y], first, bend, end], clamp(far / 250, 1.7, 3.6) + rnd(0, 0.4), false);
  }

  function comeBack(b) {
    if (!b.away) return;
    if (!awake()) return void later(b);
    [b.wire, b.t] = findPerch(b);
    const [x, y] = perch(b);
    const dir = Math.random() < 0.5 ? 1 : -1; // the way it flies in
    const from = [dir > 0 ? -60 : W + 60, y - rnd(-0.08, 0.22) * H];
    const far = Math.abs(from[0] - x);
    // Swoops below the perch, then rises onto it.
    const points = [from, [from[0] + dir * far * 0.5, from[1] + rnd(-0.05, 0.1) * H], [x - dir * 80, y + rnd(30, 60)], [x, y]];
    fly(b, points, clamp(far / 260, 1.8, 3.6), true);
  }
  const later = (b) => (b.timer = setTimeout(comeBack, rnd(4000, 11000), b));

  // Moves to another place on the wires.
  function flit(b) {
    const [x, y] = perch(b);
    push(wires[b.wire], b.t, 2);
    [b.wire, b.t] = findPerch(b);
    const [x2, y2] = perch(b);
    const dir = x2 > x ? 1 : -1;
    const far = Math.abs(x2 - x);
    const rise = 40 + far * 0.12;
    fly(b, [[x, y], [x + dir * far * 0.15, y - rise], [x2 - dir * (30 + far * 0.2), y2 + 30], [x2, y2]], 1.1 + far / 420, true);
  }

  function land(b) {
    b.flight = null;
    b.sit.setAttribute("display", "inline");
    b.wings.setAttribute("display", "none");
    b.facing = b.face < 0 ? -1 : 1;
    b.hop = 0;
    push(wires[b.wire], b.t, 3);
  }

  function moveBird(b, dt) {
    if (b.away) return;
    const wire = wires[b.wire];
    b.face += clamp(b.facing - b.face, -dt * 14, dt * 14);

    if (!b.flight) {
      const u = along(wire.u, b.t);
      if (b.startled) {
        b.startled -= dt;
        if (b.startled <= 0) {
          b.startled = 0;
          return leave(b);
        }
      } else if (clock < wire.alarm && Math.abs(u) > 1.4) {
        b.startled = rnd(0.02, 0.16);
      }
      b.hop = Math.max(0, b.hop - dt * 4.5);
      const speed = along(wire.v, b.t);
      b.lean += (clamp(speed * 0.09, -14, 14) - b.lean) * Math.min(1, dt * 12);
      const y = along(wire.y, b.t) + u - 3.5 * Math.sin(Math.PI * b.hop);
      const crouch = b.startled ? 0.88 : 1;
      b.squash += (crouch - b.squash) * Math.min(1, dt * 25);
      const s = b.size;
      b.el.setAttribute(
        "transform",
        `translate(${xAt(b.t).toFixed(2)} ${y.toFixed(2)}) rotate(${b.lean.toFixed(2)}) scale(${(b.face * s).toFixed(3)} ${(s * b.squash).toFixed(3)})`,
      );
      return;
    }

    const f = b.flight;
    f.age += dt;
    const k = Math.min(1, f.age / f.time);
    // Speeds up when leaving a perch, slows down when landing on one.
    const off = f.perched;
    const e = off && f.land ? smooth(0, 1, k) : f.land ? 1 - (1 - k) ** 1.7 : off ? k ** 1.5 : k;
    const [p0, p1, p2, p3] = f.points;
    const at = (n) =>
      (1 - e) ** 3 * p0[n] + 3 * (1 - e) ** 2 * e * p1[n] + 3 * (1 - e) * e * e * p2[n] + e ** 3 * p3[n];
    let x = at(0);
    let y = at(1);
    if (f.land) y += (perch(b)[1] - p3[1]) * e ** 4; // meet the wire where it is now
    if (dt && b.pos) {
      const soft = Math.min(1, dt * 18);
      b.vel[0] += ((x - b.pos[0]) / dt - b.vel[0]) * soft;
      b.vel[1] += ((y - b.pos[1]) / dt - b.vel[1]) * soft;
    }
    b.pos = [x, y];
    if (Math.abs(b.vel[0]) > 25) b.facing = Math.sign(b.vel[0]);

    const left = f.time - f.age;
    let angle = clamp(Math.atan2(b.vel[1], Math.abs(b.vel[0]) + 30), -1, 0.8);
    if (off) angle = mix(UPRIGHT, angle, smooth(0, 0.4, f.age));
    if (f.land) angle = mix(UPRIGHT, angle, smooth(0, 0.45, left));

    // Swallows flap in bursts and glide between them, but work hard to take off and land.
    const busy = Math.max(off ? 1 - smooth(0.5, 1, f.age) : 0, f.land ? 1 - smooth(0.4, 0.8, left) : 0);
    const effort = Math.max(busy, smooth(-0.35, 0.35, Math.sin(b.glide + f.age * 2.6)));
    b.beat += dt * mix(4.6, 7.5, busy) * 2 * Math.PI;
    const open = (off ? smooth(0, 0.12, f.age) : 1) * (f.land ? smooth(0, 0.12, left) : 1);
    const lift = 0.22 + mix(0.08, 0.95, effort) * Math.sin(b.beat);
    for (const [el, sideways] of [[b.near, 0.42], [b.far, -0.42]]) {
      const tip = 16 * open * (sideways * Math.cos(lift) - Math.sin(lift));
      const back = -5 - 4 * Math.cos(lift);
      el.setAttribute(
        "d",
        `M3.8-1Q5.5 ${(tip * 0.5).toFixed(2)} ${back.toFixed(2)} ${tip.toFixed(2)}Q-2 ${(tip * 0.42).toFixed(2)}-3-.4Z`,
      );
    }
    b.el.setAttribute(
      "transform",
      `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${(b.face * b.size).toFixed(3)} ${b.size}) rotate(${((angle * 180) / Math.PI).toFixed(2)})`,
    );

    if (k === 1) {
      if (f.land) return land(b);
      b.flight = null;
      b.away = true;
      b.wings.setAttribute("display", "none");
      later(b);
    }
  }

  // ---- The loop

  const awake = () => !still.matches && !document.hidden && hero.getBoundingClientRect().bottom > 0;
  function wake() {
    if (frame) return;
    last = 0;
    frame = requestAnimationFrame(tick);
  }

  function tick(now) {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    clock += dt;
    spare += dt;
    for (; spare >= STEP; spare -= STEP) for (const w of wires) if (w.moving) stepWire(w);

    let busy = false;
    for (const w of wires) {
      if (!w.moving) continue;
      const energy = Math.max(...w.u.map(Math.abs), ...w.v.map((s) => Math.abs(s) / 12));
      if (energy < 0.04 && !w.pushes.length) {
        w.u.fill(0);
        w.v.fill(0);
        w.moving = false;
      } else busy = true;
      drawWire(w);
    }
    for (const b of birds) {
      moveBird(b, dt);
      if (b.flight || b.startled || b.hop || b.face !== b.facing || Math.abs(b.lean) > 0.05) busy = true;
    }
    frame = busy ? requestAnimationFrame(tick) : 0;
  }

  // Now and then a sitting bird turns round, or moves to another spot.
  function fidget() {
    idle = setTimeout(fidget, rnd(3000, 7000));
    const sitting = birds.filter((b) => !b.flight && !b.away && !b.startled);
    if (!sitting.length || !awake()) return;
    const b = sitting[Math.floor(rnd(0, sitting.length))];
    if (Math.random() < 0.3) return flit(b);
    b.facing = -b.facing;
    b.hop = 1;
    wake();
  }

  // Draws everything at rest, with every bird home.
  function draw() {
    W = hero.clientWidth;
    H = hero.clientHeight;
    small = W < 700;
    svg.textContent = "";
    clearTimeout(idle);
    for (const b of birds) clearTimeout(b.timer);

    let land = `M0 ${H}`;
    for (let x = 0; x <= W + 6; x += 6) {
      const u = x / Math.max(W, 900);
      const y = H * (0.664 - 0.012 * Math.sin(u * 5 + 0.6) - 0.006 * Math.sin(u * 13 + 2) - 0.0016 * Math.sin(u * 61));
      land += `L${x} ${y.toFixed(1)}`;
    }
    add("path", { d: `${land}L${W + 6} ${H}Z`, class: "solid" });

    wires = WIRES.map(([left, right, sag, width, swing]) => {
      const y = Array.from({ length: N + 1 }, (_, i) => {
        const t = i / N;
        return H * (left + (right - left) * t ** 1.25 + sag * 4 * t * (1 - t));
      });
      const zeros = () => new Array(N + 1).fill(0);
      const el = add("path", { "stroke-width": width });
      return { el, y, u: zeros(), v: zeros(), a: zeros(), c: 2 * N * swing, pushes: [], moving: false, alarm: 0 };
    });
    wires.forEach(drawWire);

    birds = (small ? BIRDS_SMALL : BIRDS).map(([wire, t, size, facing]) => {
      const el = add("g", { class: "solid" });
      const sit = add("path", { d: SITTING }, el);
      const wings = add("g", { display: "none" }, el);
      const far = add("path", {}, wings);
      add("path", { d: FLYING }, wings);
      const near = add("path", {}, wings);
      return {
        el, sit, wings, near, far, wire, t, size, facing,
        face: facing, flight: null, away: false, startled: 0, hop: 0, lean: 0, squash: 1, beat: 0, vel: null, pos: null,
      };
    });
    for (const b of birds) moveBird(b, 0);
    if (!still.matches) idle = setTimeout(fidget, 4000);
  }

  // ---- The pointer

  function flick(wire, t, size) {
    if (still.matches) return;
    push(wire, t, size);
    wire.alarm = clock + 1.2;
    for (const b of birds) if (b.flight?.land && wires[b.wire] === wire) leave(b); // changes its mind
    wake();
  }
  const point = (e) => {
    const r = hero.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top, e.timeStamp];
  };

  hero.addEventListener("pointermove", (e) => {
    const now = point(e);
    if (prev) {
      const speed = Math.hypot(now[0] - prev[0], now[1] - prev[1]) / Math.max(4, now[2] - prev[2]);
      for (const wire of wires) {
        const before = prev[1] - heightAt(wire, tAt(prev[0]));
        const after = now[1] - heightAt(wire, tAt(now[0]));
        if (before < 0 === after < 0) continue;
        const t = tAt(mix(prev[0], now[0], before / (before - after)));
        flick(wire, t, (after > 0 ? 1 : -1) * clamp(6 + speed * 7, 6, 20));
      }
    }
    prev = now;
  });
  hero.addEventListener("pointerdown", (e) => {
    const [x, y] = point(e);
    for (const wire of wires) if (Math.abs(y - heightAt(wire, tAt(x))) < 16) flick(wire, tAt(x), 13);
  });
  hero.addEventListener("pointerleave", () => (prev = null));

  still.addEventListener("change", draw);
  new ResizeObserver(() => {
    if (hero.clientWidth !== W || hero.clientHeight !== H) draw();
  }).observe(hero);
  draw();
})();

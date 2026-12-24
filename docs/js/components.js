// Components from 21st.dev, ported from React to plain JavaScript (MIT; see CREDITS.md).
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const svgNS = "http://www.w3.org/2000/svg";

  // ---- Background Paths (Kokonut UI) ----
  // Two mirrored sets of 36 curves drift slowly across the hero. Each path's
  // drawn length and position loop gently, like the original's framer-motion
  // pathLength and pathOffset animation. Drawn on one canvas: as 72 animated SVG
  // paths the browser could not repaint in time, and the top of the page flickered.
  function backgroundPaths(host) {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    canvas.setAttribute("aria-hidden", "true");
    host.append(canvas);
    const measure = document.createElementNS(svgNS, "path");
    const lines = [];
    for (const position of [1, -1]) {
      for (let i = 0; i < 36; i++) {
        const p = 5 * position * i;
        const d = `M-${380 - p} -${189 + i * 6}C-${380 - p} -${189 + i * 6} -${312 - p} ${216 - i * 6} ${152 - p} ${343 - i * 6}C${616 - p} ${470 - i * 6} ${684 - p} ${875 - i * 6} ${684 - p} ${875 - i * 6}`;
        measure.setAttribute("d", d);
        lines.push({ path: new Path2D(d), length: measure.getTotalLength(), width: 0.5 + i * 0.03, alpha: Math.min(1, 0.08 + i * 0.022),
          time: 20000 + Math.random() * 10000, shift: Math.random() * 20000 });
      }
    }
    const color = getComputedStyle(host).getPropertyValue("--accent").trim() || "#f7782f";
    let w = 0, h = 0, scale = 1;
    const draw = (now) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // the 696 x 316 drawing covers the box, centred (like preserveAspectRatio "slice")
      const k = Math.max(w / 696, h / 316) * scale;
      ctx.setTransform(k, 0, 0, k, (w * scale - 696 * k) / 2, (h * scale - 316 * k) / 2);
      ctx.strokeStyle = color;
      for (const l of lines) {
        const at = ((now + l.shift) % l.time) / l.time, half = 1 - Math.abs(at * 2 - 1);   // 0 to 1 and back
        ctx.globalAlpha = l.alpha * (still ? 1 : 0.3 + 0.3 * half);
        ctx.lineWidth = l.width;
        ctx.setLineDash([(still ? 0.7 : 0.3 + 0.7 * half) * l.length, l.length]);
        ctx.lineDashOffset = still ? 0 : -at * l.length;
        ctx.stroke(l.path);
      }
    };
    new ResizeObserver(() => {
      w = host.clientWidth; h = host.clientHeight; scale = Math.min(devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
      draw(performance.now());
    }).observe(host);
    if (still) return;
    // about 30 drawings a second is plenty for this slow drift; none while the hero is out of view
    let frame = 0, last = 0;
    const loop = (now) => { frame = requestAnimationFrame(loop); if (now - last >= 30) { last = now; draw(now); } };
    new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame); frame = 0;
      if (e.isIntersecting) frame = requestAnimationFrame(loop);
    }).observe(host);
  }
  document.querySelectorAll("[data-background-paths]").forEach(backgroundPaths);

  // ---- Particles (Magic UI): drifting dots that lean toward the mouse ----
  // One canvas the size of the window. Each dot also moves a little with the scroll, nearer ones more.
  document.querySelectorAll("[data-particles]").forEach((host) => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    host.append(canvas);
    const rand = (a, b) => a + Math.random() * (b - a);
    const dots = Array.from({ length: innerWidth < 760 ? 45 : 110 }, (_, i) => ({
      x: Math.random(), y: Math.random(),   // share of the window, so a resize keeps the pattern
      dx: rand(-6, 6), dy: rand(-6, 6),     // pixels a second
      size: rand(.6, 1.7), alpha: rand(.15, .6), pull: rand(.1, 4) / 50, depth: rand(.04, .16),
      tx: 0, ty: 0, color: i % 4 ? "#f2f3f5" : "#f7782f",
    }));
    const wrap = (v, max) => ((v % max) + max) % max;
    let w = 0, h = 0, last = 0, mx = 0, my = 0;
    const draw = (now) => {
      const dt = last ? Math.min(now - last, 100) / 1000 : 0, lean = 1 - Math.exp(-dt * 1.2);
      last = now;
      ctx.clearRect(0, 0, w, h);
      for (const d of dots) {
        d.x = wrap(d.x + d.dx * dt / w, 1); d.y = wrap(d.y + d.dy * dt / h, 1);
        d.tx += (mx * d.pull - d.tx) * lean; d.ty += (my * d.pull - d.ty) * lean;
        const x = wrap(d.x * w + d.tx, w), y = wrap(d.y * h + d.ty - scrollY * d.depth, h);
        // fade out by the edges, so dots never pop in or out
        ctx.globalAlpha = d.alpha * Math.max(0, Math.min(1, Math.min(x, w - x, y, h - y) / 40));
        ctx.fillStyle = d.color;
        ctx.beginPath(); ctx.arc(x, y, d.size, 0, Math.PI * 2); ctx.fill();
      }
    };
    new ResizeObserver(() => {
      const scale = Math.min(devicePixelRatio || 1, 2);
      w = host.clientWidth; h = host.clientHeight;
      if (!w || !h) return;
      canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      draw(last);
    }).observe(host);
    if (still) return;
    addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse") { mx = e.clientX - w / 2; my = e.clientY - h / 2; }
    }, { passive: true });
    const loop = (now) => { requestAnimationFrame(loop); if (w && h) draw(now); };
    requestAnimationFrame(loop);
  });

  // ---- Rest what you cannot see: endless animations pause while their section is off screen ----
  if (!still) {
    const rest = new IntersectionObserver((entries) => entries.forEach((e) => e.target.classList.toggle("resting", !e.isIntersecting)), { rootMargin: "150px" });
    document.querySelectorAll("main > *").forEach((el) => rest.observe(el));
  }

  // ---- Marquee (Magic UI): repeat the track so it loops without a gap ----
  document.querySelectorAll(".marquee").forEach((m) => {
    const track = m.querySelector(".marquee-track");
    const repeat = +(m.dataset.repeat || 4);
    for (let i = 1; i < repeat; i++) {
      const copy = track.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      m.append(copy);
    }
    m.classList.add("ready");   // start every copy together, so they stay evenly spaced

    // pause on hover: glide to a stop and back up to speed, all copies at the same rate
    if (still || !m.classList.contains("pause-on-hover") || !m.getAnimations) return;
    let rate = 1, goal = 1, last = 0, frame = 0;
    const step = (now) => {
      rate += (goal - rate) * (1 - Math.exp(-Math.max(0, Math.min(now - last, 50)) / 180));
      last = now;
      if (Math.abs(goal - rate) < .01) rate = goal;
      m.querySelectorAll(".marquee-track").forEach((t) => t.getAnimations().forEach((a) => { a.playbackRate = rate; }));
      frame = rate === goal ? 0 : requestAnimationFrame(step);
    };
    const glide = (to) => {
      goal = to;
      if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
    };
    m.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") glide(0); });
    m.addEventListener("pointerleave", () => glide(1));
  });

  // ---- Magic Card (Magic UI): the spotlight follows the pointer ----
  if (!still) {
    document.querySelectorAll(".magic-card").forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${e.clientX - r.left}px`);
        card.style.setProperty("--my", `${e.clientY - r.top}px`);
      });
      card.addEventListener("pointerleave", () => {
        card.style.setProperty("--mx", "-400px");
        card.style.setProperty("--my", "-400px");
      });
    });
  }

  // ---- AI Voice Input (Kokonut UI), in demo mode: it acts out Clarus voice commands ----
  document.querySelectorAll(".voice-input").forEach((box) => {
    const bars = box.querySelector(".vi-bars");
    const time = box.querySelector(".vi-time");
    const said = box.querySelector(".vi-said");
    const stateLine = box.querySelector(".vi-state");
    const count = 40;
    for (let i = 0; i < count; i++) bars.append(document.createElement("i"));
    const items = [...bars.children];
    const commands = [
      ["mute", "Mic muted"],
      ["start captions", "Captions on"],
      ["normal voice", "Voice changer off"],
      ["unmute", "Mic on"],
    ];
    let n = 0, timer = 0, tick = 0;
    const idle = () => { box.classList.remove("listening"); items.forEach((b) => (b.style.height = "4px")); };
    const show = (i) => {
      const [words, result] = commands[i % commands.length];
      said.innerHTML = `“<b>Clarus,</b> ${words}”`;
      stateLine.textContent = `${result}. Your friends didn't hear it.`;
      stateLine.classList.add("done");
    };
    if (still) { show(0); time.textContent = "00:02"; return; }
    function cycle() {
      box.classList.add("listening");
      said.innerHTML = "";
      stateLine.textContent = "Listening…";
      stateLine.classList.remove("done");
      let s = 0;
      time.textContent = "00:00";
      clearInterval(timer);
      timer = setInterval(() => { s += 1; time.textContent = `00:0${s}`; }, 1000);
      clearInterval(tick);
      tick = setInterval(() => items.forEach((b) => (b.style.height = `${4 + Math.round(Math.random() * 20)}px`)), 110);
      setTimeout(() => show(n), 900);
      setTimeout(() => { clearInterval(timer); clearInterval(tick); idle(); n += 1; }, 2200);
    }
    let running = false, loop = 0;
    const start = () => { if (running) return; running = true; cycle(); loop = setInterval(cycle, 4200); };
    const stop = () => { running = false; clearInterval(loop); clearInterval(timer); clearInterval(tick); idle(); };
    new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop())).observe(box);
  });

  // ---- Smooth scrolling: a mouse wheel moves the page in steps, so glide between them.
  // Trackpads, touch, keys and zoom keep the browser's own scrolling. ----
  if (!still) {
    const page = document.scrollingElement;
    let pos = 0, goal = 0, last = 0, frame = 0;
    const stop = () => { cancelAnimationFrame(frame); frame = 0; };
    const step = (now) => {
      if (Math.abs(scrollY - pos) > 2) return stop();   // something else moved the page: let it
      const dt = Math.max(0, now - last);   // a frame can be stamped before the wheel event
      pos += (goal - pos) * (1 - Math.exp(-dt / 110));
      last = now;
      if (Math.abs(goal - pos) < .5) pos = goal;
      scrollTo({ top: pos, behavior: "instant" });
      frame = pos === goal ? 0 : requestAnimationFrame(step);
    };
    const scrollsItself = (el) => el instanceof Element && el !== page && el !== document.body
      && el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY);
    addEventListener("wheel", (e) => {
      const notched = e.deltaMode === 1 || (e.wheelDeltaY && e.wheelDeltaY % 120 === 0);   // a wheel, not a trackpad
      if (e.defaultPrevented || !e.cancelable || e.ctrlKey || e.shiftKey || e.deltaX || !e.deltaY || !notched) return;
      if (e.composedPath().some(scrollsItself)) return;
      e.preventDefault();
      if (!frame) { pos = goal = scrollY; }
      const by = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      goal = Math.max(0, Math.min(page.scrollHeight - innerHeight, goal + by));
      if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
    }, { passive: false });
    ["pointerdown", "click", "keydown", "touchstart"].forEach((type) => addEventListener(type, stop, { passive: true }));
  }

  // ---- Animated Beam (Magic UI): light runs from the mic to Clarus, then out to each app ----
  document.querySelectorAll("[data-beams]").forEach((host) => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    host.prepend(canvas);
    const mic = host.querySelector('[data-beam="mic"]'), hub = host.querySelector('[data-beam="hub"]');
    const apps = [...host.querySelectorAll(".apps span")];
    let w = 0, h = 0, links = [];
    // offsets, not getBoundingClientRect: labels may still be moving into place
    const mid = (el) => el.offsetTop + el.offsetHeight / 2;
    const link = (x1, y1, x2, y2, color, start, end) => {
      const path = new Path2D(), cx = (x1 + x2) / 2;
      path.moveTo(x1, y1); path.bezierCurveTo(cx, y1, cx, y2, x2, y2);
      return { path, x1, x2, color, start, end };
    };
    const draw = (at) => {
      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = "round";
      for (const l of links) {
        ctx.lineWidth = 1.5; ctx.strokeStyle = "#383b42"; ctx.stroke(l.path);
        const k = still ? .5 : (at - l.start) / (l.end - l.start);
        if (k <= 0 || k >= 1) continue;
        const span = l.x2 - l.x1, tail = still ? span : span * .6, head = l.x1 + (span + tail) * k;
        const g = ctx.createLinearGradient(head - tail, 0, head, 0);
        g.addColorStop(0, l.color + "00"); g.addColorStop(.7, l.color); g.addColorStop(1, l.color + "00");
        ctx.lineWidth = 2.5; ctx.strokeStyle = g; ctx.stroke(l.path);
      }
    };
    new ResizeObserver(() => {
      const scale = Math.min(devicePixelRatio || 1, 2);
      w = host.clientWidth; h = host.clientHeight;
      canvas.width = Math.round(w * scale); canvas.height = Math.round(h * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const from = hub.offsetLeft + hub.offsetWidth;
      links = [link(mic.offsetLeft + mic.offsetWidth, mid(mic), hub.offsetLeft, mid(hub), "#b5b9c2", 0, .4),
        ...apps.map((a, i) => link(from, mid(hub), a.offsetLeft, mid(a), "#f7782f", .32 + i * .03, .85 + i * .03))];
      draw(0);
    }).observe(host);
    if (still) return;
    let frame = 0;
    const loop = (now) => { frame = requestAnimationFrame(loop); draw((now % 3600) / 3600); };
    new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame); frame = 0;
      if (e.isIntersecting) frame = requestAnimationFrame(loop);
    }).observe(host);
  });

  // ---- Number Ticker (Magic UI): count to the number once, when it comes into view ----
  if (!still) document.querySelectorAll(".ticker").forEach((el) => {
    const to = +el.textContent, from = +(el.dataset.from || 0);
    el.textContent = from;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      let start = 0;
      const step = (now) => {
        start = start || now;
        const k = Math.min(1, (now - start) / 1600);
        el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 4)));
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, { threshold: .6 });
    io.observe(el);
    addEventListener("beforeprint", () => { el.textContent = to; });
  });

  // ---- Text Reveal (Magic UI): each word lights up as the sentence rises through the window ----
  if (still) document.querySelectorAll(".text-reveal").forEach((p) => {   // no motion: only the translation
    const english = p.textContent.trim();
    const show = () => { p.textContent = window.tr ? tr(english) : english; };
    show();
    addEventListener("langchange", show);
  });
  else document.querySelectorAll(".text-reveal").forEach((p) => {
    const english = p.textContent.trim();
    let words = [];
    const split = () => {   // Chinese and Japanese have no spaces between words: the browser finds them
      const text = window.tr ? tr(english) : english;
      const parts = /^(zh|ja)/.test(document.documentElement.lang) && Intl.Segmenter
        ? [...new Intl.Segmenter(document.documentElement.lang, { granularity: "word" }).segment(text)].map((x) => x.segment)
        : text.split(/(\s+)/);
      p.replaceChildren(...parts.map((x) => (x.trim() ? Object.assign(document.createElement("span"), { textContent: x }) : x)));
      words = [...p.children];
    };
    split();
    let queued = false;
    const paint = () => {
      queued = false;
      const r = p.getBoundingClientRect();
      const at = (innerHeight * .9 - r.top) / (innerHeight * .3 + r.height);   // 0 just inside the window, 1 near its middle
      words.forEach((s, i) => { s.style.opacity = .16 + .84 * Math.max(0, Math.min(1, at * words.length - i)); });
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    addEventListener("langchange", () => { split(); paint(); });
    paint();
  });

  // ---- Accordion (shadcn/ui): one open at a time, animated height ----
  document.querySelectorAll(".accordion").forEach((acc) => {
    const items = [...acc.querySelectorAll(".accordion-item")];
    items.forEach((item) => {
      const trigger = item.querySelector(".accordion-trigger");
      const panel = item.querySelector(".accordion-content");
      panel.hidden = false;
      trigger.addEventListener("click", () => {
        const open = !item.classList.contains("open");
        for (const other of items) {
          other.classList.toggle("open", other === item && open);
          other.querySelector(".accordion-trigger").setAttribute("aria-expanded", other === item && open);
          other.querySelector(".accordion-content").inert = !(other === item && open);
        }
      });
      panel.inert = true;
    });
  });
})();

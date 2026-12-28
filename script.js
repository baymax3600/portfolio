(() => {
  const root = document.documentElement;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let motion = !reduced.matches;

  $('.year').textContent = new Date().getFullYear();

  // Mobile menu
  const menu = $('.menu-btn');
  const nav = $('#nav');
  const setMenu = (open) => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); };
  menu.hidden = false;
  $('.top').classList.add('enhanced');
  menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); menu.focus(); }
  });

  // Headings "decode" from random glyphs
  const glyphs = '01<>/\\{}[]#$%&*+=?';
  function decode(el, duration = 1100) {
    if (!motion) return;
    const text = el.textContent;
    const chars = [];
    if (el.tagName === 'H2') el.setAttribute('aria-label', text);
    el.textContent = '';
    for (const part of text.split(/(\s+)/)) {
      if (!part.trim()) { el.append(part); continue; }
      const word = document.createElement('span');
      word.className = 'word';
      for (const c of part) {
        const span = document.createElement('span');
        span.className = 'ch scr';
        span.textContent = c;
        word.append(span);
        chars.push(span);
      }
      el.append(word);
    }
    let start;
    let swapped = 0;
    requestAnimationFrame(function tick(now) {
      start ??= now;
      const p = motion ? Math.min(1, (now - start) / duration) : 1;
      const swap = now - swapped > 50;
      if (swap) swapped = now;
      chars.forEach((c, i) => {
        if (i < p * chars.length) c.classList.remove('scr');
        else if (swap) c.dataset.g = glyphs[(Math.random() * glyphs.length) | 0];
      });
      if (p < 1) requestAnimationFrame(tick);
      else el.textContent = text;
    });
  }

  // One-shot observer: run a callback the first time an element scrolls into view
  function onceVisible(elements, callback, options) {
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        io.unobserve(entry.target);
        callback(entry.target);
      }
    }, options);
    elements.forEach((el) => io.observe(el));
  }

  $$('h1 [data-decode]').forEach((el) => decode(el, 900));
  onceVisible($$('h2[data-decode]'), (el) => decode(el), { rootMargin: '0px 0px -10% 0px' });

  if (motion) {
    const below = $$('[data-reveal]').filter((el) => el.getBoundingClientRect().top > innerHeight);
    below.forEach((el) => el.classList.add('pre'));
    onceVisible(below, (el) => el.classList.remove('pre'), { rootMargin: '0px 0px -8% 0px' });
  }

  // Scroll progress and timeline fill
  const bar = $('.progress');
  const timeline = $('.timeline');
  let ticking = false;
  function onScroll() {
    ticking = false;
    const max = root.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    const mark = innerHeight * 0.65;
    const box = timeline.getBoundingClientRect();
    timeline.style.setProperty('--p', Math.min(1, Math.max(0, (mark - box.top) / box.height)));
    [...timeline.children].forEach((li) => li.classList.toggle('on', li.getBoundingClientRect().top < mark));
  }
  const queueScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };
  addEventListener('scroll', queueScroll, { passive: true });
  addEventListener('resize', queueScroll);
  onScroll();

  // Pointer glow and card tilt, mouse and trackpad only
  if (matchMedia('(pointer: fine)').matches) {
    const backdrop = $('.backdrop');
    addEventListener('pointermove', (e) => {
      if (!motion) return;
      backdrop.style.setProperty('--px', `${e.clientX}px`);
      backdrop.style.setProperty('--py', `${e.clientY}px`);
    }, { passive: true });
    for (const card of $$('.badge')) {
      card.addEventListener('pointermove', (e) => {
        if (!motion) return;
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        card.style.setProperty('--mx', `${x * 100}%`);
        card.style.setProperty('--my', `${y * 100}%`);
        card.style.setProperty('--rx', `${(0.5 - y) * 9}deg`);
        card.style.setProperty('--ry', `${(x - 0.5) * 9}deg`);
      });
      card.addEventListener('pointerleave', () => {
        card.style.removeProperty('--rx');
        card.style.removeProperty('--ry');
      });
    }
  }

  // Project pipelines light up stage by stage while on screen
  const flows = $$('[data-flow]').map((el) => ({ el, i: 0, visible: false }));
  const flowObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) flows.find((f) => f.el === entry.target).visible = entry.isIntersecting;
  });
  flows.forEach((f) => flowObserver.observe(f.el));
  setInterval(() => {
    for (const f of flows) {
      if (!motion || !f.visible) continue;
      [...f.el.children].forEach((li, k) => li.classList.toggle('active', k === f.i));
      f.i = (f.i + 1) % f.el.children.length;
    }
  }, 1100);

  // Cluster simulation
  const consoleBox = $('.console');
  consoleBox.hidden = false;
  const health = $('.health');
  const log = $('.log');
  const failButton = $('.fail');
  const announce = $('.announce');
  let userAsked = false;
  let heroVisible = false;

  function addLog(text, kind = '') {
    const li = document.createElement('li');
    li.textContent = text;
    li.className = kind;
    log.append(li);
    while (log.children.length > 3) log.firstChild.remove();
  }

  const cluster = window.createCluster($('#cluster'), {
    onLog: addLog,
    onHealth(state) {
      health.dataset.state = state;
      health.textContent = `health: ${state}`;
      // Screen readers hear changes only when the visitor started them.
      if (userAsked) announce.textContent = state === 'green' ? 'Cluster health green. All shards assigned.' : 'A node failed. Cluster health yellow.';
    },
    onBusy(busy) {
      failButton.setAttribute('aria-disabled', busy);
      failButton.textContent = busy ? 'Recovering…' : 'Fail a node';
    },
  });
  addLog('OK    3 nodes, 6 shards, all assigned', 'ok');

  let touched = false;
  const userFail = (n) => {
    touched = true;
    userAsked = true;
    if (!cluster.fail(n)) userAsked = false;
  };
  failButton.addEventListener('click', () => { if (failButton.getAttribute('aria-disabled') !== 'true') userFail(); });
  $('#cluster').addEventListener('nodeclick', (e) => { if (failButton.getAttribute('aria-disabled') !== 'true') userFail(e.detail); });

  const sync = () => cluster.setRunning(motion && heroVisible && !document.hidden);
  new IntersectionObserver(([entry]) => { heroVisible = entry.isIntersecting; sync(); }).observe(consoleBox);
  document.addEventListener('visibilitychange', sync);

  // Show one self-healing run unprompted, once the nodes are on screen
  onceVisible([$('#cluster')], () => setTimeout(() => {
    if (!touched && motion && !document.hidden) cluster.fail(1);
  }, 5000), { threshold: 0.7 });

  // Pause or play all motion
  const toggle = $('.motion-btn');
  function setMotion(on) {
    motion = on;
    root.classList.toggle('paused', !on);
    root.classList.toggle('motion-on', on);
    toggle.innerHTML = `${on ? 'Pause' : 'Play'}<span class="wide"> motion</span>`;
    if (!on) {
      $$('.pre').forEach((el) => el.classList.remove('pre'));
      $$('.flow .active').forEach((el) => el.classList.remove('active'));
    }
    sync();
  }
  toggle.hidden = false;
  toggle.addEventListener('click', () => setMotion(!motion));
  reduced.addEventListener('change', () => setMotion(!reduced.matches));
  setMotion(motion);
})();

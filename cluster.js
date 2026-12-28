// Illustrative simulation: Kafka-style partitions feeding an OpenSearch-style cluster. No live data.
window.createCluster = function (canvas, { onLog, onHealth, onBusy }) {
  const ctx = canvas.getContext('2d');
  const C = { cyan: '#22d3ee', violet: '#a78bfa', green: '#34d399', amber: '#fbbf24', red: '#f87171', muted: '#9fb0cc', line: '#1f2b45', text: '#e8eefb', surface: '#0a1122' };
  const nodeUp = [true, true, true];
  // Three shards, each with one primary and one replica, never on the same node.
  const copies = [[0, true, 0], [2, false, 0], [1, true, 1], [0, false, 1], [2, true, 2], [1, false, 2]]
    .map(([id, primary, node], i) => ({ id, primary, node, home: node, slot: i % 2, x: 0, y: 0, flash: 0 }));
  let events = [];
  let W = 0, H = 0, nodeW = 0;
  let running = false, busy = false, frame = 0, last = 0, spawnIn = 0;

  const nodeX = (n) => 8 + n * (nodeW + 8);
  const laneX = (p) => nodeX(p) + nodeW / 2;
  const target = (c) => ({ x: nodeX(c.home) + 6, y: 232 + c.slot * 36 });
  const center = (c) => ({ x: c.x + (nodeW - 12) / 2, y: c.y + 15 });
  const name = (n) => `data-${n + 1}`;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    nodeW = (W - 32) / 3;
    copies.forEach((c) => Object.assign(c, target(c)));
    events = [];
    draw();
  }

  function box(x, y, w, h, stroke, fill, dash) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 7);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    ctx.setLineDash(dash || []);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function label(text, x, y, color, align = 'left', size = 11) {
    ctx.font = `${size}px "JetBrains Mono", Menlo, monospace`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
  }

  function dot(x, y, color, r = 3) {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.22;
    ctx.beginPath(); ctx.arc(x, y, r * 2.8, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  }

  // Quadratic curve from the ingest bar (or a primary) to a shard.
  function along(a, b, lift, t) {
    const mx = (a.x + b.x) / 2, my = Math.min(a.y, b.y) + lift, u = 1 - t;
    return { x: u * u * a.x + 2 * u * t * mx + t * t * b.x, y: u * u * a.y + 2 * u * t * my + t * t * b.y };
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    label('MSK topic · 3 partitions', 10, 14, C.muted);
    for (let p = 0; p < 3; p++) {
      const x = laneX(p);
      box(x - 11, 28, 22, 86, C.line, 'rgba(34,211,238,.04)');
      label(`p${p}`, x + 18, 40, C.muted, 'left', 10);
    }
    box(8, 124, W - 16, 30, 'rgba(34,211,238,.5)', 'rgba(34,211,238,.08)');
    label('ingest pipeline', W / 2, 139, C.cyan, 'center');
    label('OpenSearch data nodes', 10, 180, C.muted);

    nodeUp.forEach((up, n) => {
      const x = nodeX(n);
      box(x, 196, nodeW, 148, up ? C.line : C.red, up ? C.surface : 'rgba(248,113,113,.07)');
      dot(x + 12, 213, up ? C.green : C.red);
      label(up ? name(n) : `${name(n)} down`, x + 22, 213, up ? C.text : C.red, 'left', nodeW < 110 ? 10 : 11);
    });

    for (const c of copies) {
      const lost = c.node === null;
      const color = lost ? C.amber : c.primary ? C.cyan : C.violet;
      const fill = lost ? null : c.primary ? 'rgba(34,211,238,.14)' : 'rgba(167,139,250,.12)';
      box(c.x, c.y, nodeW - 12, 30, color, fill, lost ? [4, 3] : null);
      if (c.flash > 0) {
        ctx.globalAlpha = c.flash * 0.45;
        box(c.x, c.y, nodeW - 12, 30, color, color);
        ctx.globalAlpha = 1;
      }
      const kind = lost ? 'unassigned' : c.primary ? 'primary' : 'replica';
      const short = lost ? '?' : c.primary ? 'P' : 'R';
      label(nodeW < 130 ? `${short} · ${c.id}` : `${kind} ${c.id}`, c.x + (nodeW - 12) / 2, c.y + 15, C.text, 'center');
    }

    for (const e of events) {
      if (e.stage === 'lane') dot(laneX(e.partition), 30 + e.t * 94, C.cyan);
      else {
        const pos = along(e.from(), center(e.to), e.stage === 'index' ? 20 : -34, e.t);
        dot(pos.x, pos.y, e.stage === 'index' ? C.cyan : C.violet, e.stage === 'index' ? 3 : 2.5);
      }
    }
  }

  function step(dt) {
    spawnIn -= dt;
    if (spawnIn <= 0) {
      spawnIn = 0.16 + Math.random() * 0.2;
      events.push({ stage: 'lane', partition: (Math.random() * 3) | 0, t: 0 });
    }
    const next = [];
    for (const e of events) {
      if (e.to && e.to.node === null) continue;
      e.t += dt / (e.stage === 'lane' ? 1.1 : 0.75);
      if (e.t < 1) { next.push(e); continue; }
      if (e.stage === 'lane') {
        // OpenSearch routes by document ID, so the Kafka partition doesn't decide the shard.
        const shard = (Math.random() * 3) | 0;
        const primary = copies.find((c) => c.id === shard && c.primary);
        const x = laneX(e.partition);
        next.push({ stage: 'index', shard, t: 0, from: () => ({ x, y: 154 }), to: primary });
      } else {
        e.to.flash = 1;
        const replica = e.stage === 'index' && copies.find((c) => c.id === e.shard && !c.primary && c.node !== null);
        if (replica) {
          const source = e.to;
          next.push({ stage: 'replicate', shard: e.shard, t: 0, from: () => center(source), to: replica });
        }
      }
    }
    events = next;
    const ease = 1 - Math.pow(0.002, dt);
    for (const c of copies) {
      const goal = target(c);
      c.x += (goal.x - c.x) * ease;
      c.y += (goal.y - c.y) * ease;
      c.flash = Math.max(0, c.flash - dt * 3);
    }
  }

  function loop(now) {
    step(Math.min((now - last) / 1000, 0.05));
    last = now;
    draw();
    frame = requestAnimationFrame(loop);
  }

  function setRunning(value) {
    if (value === running) return;
    running = value;
    cancelAnimationFrame(frame);
    if (running) { last = performance.now(); frame = requestAnimationFrame(loop); }
    else {
      events = [];
      copies.forEach((c) => Object.assign(c, target(c), { flash: 0 }));
      draw();
    }
  }

  const redraw = () => {
    if (running) return;
    copies.forEach((c) => Object.assign(c, target(c)));
    draw();
  };

  const freeSlot = (n) => [0, 1, 2, 3].find((s) => !copies.some((c) => c.home === n && c.slot === s));
  function place(copy, n) {
    copy.slot = freeSlot(n);
    copy.node = copy.home = n;
  }
  const compact = () => [0, 1, 2].forEach((n) => {
    copies.filter((c) => c.home === n).sort((a, b) => a.slot - b.slot).forEach((c, i) => { c.slot = i; });
  });
  const load = (n) => copies.filter((c) => c.node === n).length;

  // One node at a time: promote replicas, reallocate, then let the node rejoin.
  function fail(n) {
    const up = [0, 1, 2].filter((i) => nodeUp[i]);
    if (busy || up.length < 3) return false;
    if (n === undefined) n = up[(Math.random() * up.length) | 0];
    busy = true;
    onBusy(true);
    nodeUp[n] = false;
    const lost = copies.filter((c) => c.node === n);
    onLog(`WARN  ${name(n)} left the cluster`, 'warn');
    for (const c of lost) {
      if (c.primary) {
        const partner = copies.find((o) => o !== c && o.id === c.id);
        partner.primary = true;
        c.primary = false;
        onLog(`INFO  shard ${c.id}: replica promoted to primary`);
      }
      c.node = null;
    }
    onHealth('yellow');
    redraw();

    setTimeout(() => {
      for (const c of lost) {
        const [best] = [0, 1, 2]
          .filter((i) => nodeUp[i] && !copies.some((o) => o.id === c.id && o.node === i))
          .sort((a, b) => load(a) - load(b));
        place(c, best);
        onLog(`INFO  allocating replica ${c.id} on ${name(best)}`);
      }
      redraw();
    }, 1800);

    setTimeout(() => { onHealth('green'); onLog('OK    all shards assigned', 'ok'); }, 3200);

    setTimeout(() => {
      nodeUp[n] = true;
      onLog(`INFO  ${name(n)} rejoined, rebalancing`);
      while (load(n) < 2) {
        const donor = [0, 1, 2].filter((i) => i !== n).sort((a, b) => load(b) - load(a))[0];
        const move = copies
          .filter((c) => c.node === donor && !copies.some((o) => o.id === c.id && o.node === n))
          .sort((a, b) => a.primary - b.primary)[0];
        place(move, n);
      }
      compact();
      redraw();
      busy = false;
      onBusy(false);
    }, 5600);
    return true;
  }

  canvas.addEventListener('click', (event) => {
    const { left, top } = canvas.getBoundingClientRect();
    const x = event.clientX - left, y = event.clientY - top;
    const n = [0, 1, 2].find((i) => x >= nodeX(i) && x <= nodeX(i) + nodeW && y >= 196);
    if (n !== undefined) canvas.dispatchEvent(new CustomEvent('nodeclick', { detail: n }));
  });

  new ResizeObserver(() => {
    if (canvas.clientWidth !== W || canvas.clientHeight !== H) resize();
  }).observe(canvas);
  resize();
  document.fonts?.ready.then(draw);

  return { fail, setRunning };
};

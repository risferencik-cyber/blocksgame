/* 08 – PEXESO (párování kartiček) */
(function () {
  'use strict';
  const A = window.Arkada;
  const { clamp, rand, pixelText } = A;

  /* 8×8 pixelové obrázky na kartičkách (a, b, c, d = barvy z palety) */
  const ICONS = [
    { pal: { a: '#ff4d6a', b: '#ffb3c0' }, rows: [
      '.aa..aa.', 'abaaaaaa', 'aaaaaaaa', 'aaaaaaaa', '.aaaaaa.', '..aaaa..', '...aa...', '........'
    ] },
    { pal: { a: '#ffd447', b: '#fff6bf' }, rows: [
      '...aa...', '...bb...', 'aaaaaaaa', '.aaaaaa.', '..aaaa..', '.aaaaaa.', '.aa..aa.', '........'
    ] },
    { pal: { a: '#35d6c4', b: '#fff4d6', d: '#120f26' }, rows: [
      '..aaaa..', '.aaaaaa.', 'aabbaabb', 'aabdaabd', 'aaaaaaaa', 'aaaaaaaa', 'aabaabaa', 'a.a..a.a'
    ] },
    { pal: { a: '#ff4d6a', b: '#ffb3c0', c: '#8be05a', d: '#8a4b2e' }, rows: [
      '...d....', '..dccc..', '.aaaaaa.', 'abaaaaaa', 'aaaaaaaa', 'aaaaaaaa', '.aaaaaa.', '..a..a..'
    ] },
    { pal: { a: '#fff4d6', d: '#120f26' }, rows: [
      '.aaaaaa.', 'aaaaaaaa', 'addaadda', 'aaaaaaaa', '.aaddaa.', '.aaaaaa.', '.a.a.a..', '........'
    ] },
    { pal: { a: '#ffd447', b: '#ff5d73', c: '#35d6c4' }, rows: [
      '........', 'a..aa..a', 'aa.aa.aa', 'aabcaaba', 'aaaaaaaa', 'aaccbbaa', 'aaaaaaaa', '........'
    ] },
    { pal: { a: '#35d6c4', b: '#b8fff8', c: '#1b8f96' }, rows: [
      '........', '..aaaa..', '.abaaaa.', 'abbbaaaa', '.aaaaaa.', '..aaaa..', '...aa...', '........'
    ] },
    { pal: { a: '#ffd447', b: '#fff6bf' }, rows: [
      '..aaaa..', '.aa..aa.', '.aa..aa.', '..aaaa..', '...aa...', '...aa...', '...aaaa.', '...aa...'
    ] }
  ];
  const PAIRS = 8, COLS = 4, ROWS = 4;

  function drawIcon(c, icon, px, py, size) {
    const s = size / 8;
    for (let y = 0; y < 8; y++) {
      const row = icon.rows[y];
      for (let x = 0; x < 8; x++) {
        const ch = row.charAt(x);
        if (ch === '.') continue;
        const x0 = Math.round(px + x * s), x1 = Math.round(px + (x + 1) * s);
        const y0 = Math.round(py + y * s), y1 = Math.round(py + (y + 1) * s);
        c.fillStyle = icon.pal[ch];
        c.fillRect(x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0));
      }
    }
  }

  A.register({
    id: 'pexeso',
    mount: function (ctx) {
      const root = document.createElement('div');
      root.className = 'game-root pexeso-root';
      root.innerHTML =
        '<div class="hud-row">' +
          '<div class="hud-cell"><span>SKÓRE</span><strong data-h="score">0</strong></div>' +
          '<div class="hud-cell is-accent"><span>PÁRY</span><strong data-h="pairs">0 / 8</strong></div>' +
          '<div class="hud-cell"><span>TAHY</span><strong data-h="taps">0</strong></div>' +
        '</div>' +
        '<div class="play-area pexeso-play"><canvas></canvas></div>' +
        '<div class="pexeso-bar"><span class="pexeso-tip-bar"><b>KLEPNI NA KARTIČKU</b> a najdi stejný obrázek</span><span class="pexeso-time" data-h="time">0:00</span></div>';
      ctx.stage.appendChild(root);

      const canvas = root.querySelector('canvas');
      const playEl = root.querySelector('.pexeso-play');
      const c = canvas.getContext('2d');
      const hud = {
        score: root.querySelector('[data-h="score"]'),
        pairs: root.querySelector('[data-h="pairs"]'),
        taps: root.querySelector('[data-h="taps"]'),
        time: root.querySelector('[data-h="time"]')
      };
      let view = { w: 0, h: 0, dpr: 1 };

      let cards = [], open = [], score = 0, pairs = 0, taps = 0, combo = 0, elapsed = 0;
      let lock = 0, clearTimer = 0, time = 0, flash = 0, finished = false;
      let particles = [], floaters = [];
      const board = { bx: 0, by: 0, cell: 0, gap: 0 };

      ctx.getScore = function () { return score; };

      function fmtTime(s) {
        const m = Math.floor(s / 60), r = Math.floor(s % 60);
        return m + ':' + (r < 10 ? '0' : '') + r;
      }
      function updateHud() {
        hud.score.textContent = A.fmt(score);
        hud.pairs.textContent = pairs + ' / ' + PAIRS;
        hud.taps.textContent = String(taps);
        hud.time.textContent = fmtTime(elapsed);
        if (typeof ctx.setScore === 'function') ctx.setScore(score);
      }

      function reset() {
        const deck = [];
        for (let i = 0; i < PAIRS; i++) { deck.push(i); deck.push(i); }
        for (let i = deck.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = deck[i]; deck[i] = deck[j]; deck[j] = tmp;
        }
        cards = deck.map(function (icon) { return { icon: icon, open: false, matched: false, t: 0, shake: 0, pop: 0 }; });
        open = []; score = 0; pairs = 0; taps = 0; combo = 0; elapsed = 0;
        lock = 0; clearTimer = 0; flash = 0; finished = false;
        particles = []; floaters = [];
        updateHud();
      }

      function layout(w, h) {
        const pad = 12;
        const gap = clamp(Math.round(Math.min(w, h) * 0.022), 5, 10);
        const cell = Math.floor(Math.min((w - pad * 2 - gap * (COLS - 1)) / COLS, (h - pad * 2 - gap * (ROWS - 1)) / ROWS));
        board.cell = Math.max(24, cell); board.gap = gap;
        const bw = board.cell * COLS + gap * (COLS - 1), bh = board.cell * ROWS + gap * (ROWS - 1);
        board.bx = Math.floor((w - bw) / 2); board.by = Math.floor((h - bh) / 2);
      }

      function cellRect(i) {
        const col = i % COLS, row = Math.floor(i / COLS);
        return { x: board.bx + col * (board.cell + board.gap), y: board.by + row * (board.cell + board.gap), s: board.cell };
      }

      function burst(px, py, color, n) {
        for (let i = 0; i < n; i++) particles.push({
          x: px + rand(-10, 10), y: py + rand(-10, 10), vx: rand(-70, 70), vy: rand(-130, -20),
          life: rand(0.35, 0.75), max: 0.75, color: i % 3 === 0 ? '#fff4d6' : color, size: rand(2, 5)
        });
      }

      function playing() {
        const st = ctx.state;
        return st.started && !st.paused && !st.over && !finished;
      }

      function flip(i) {
        if (!playing() || lock > 0 || clearTimer > 0) return;
        const card = cards[i];
        if (!card || card.open || card.matched) return;
        card.open = true; card.t = 0;
        open.push(i);
        A.Sound.play('click');
        if (open.length === 2) {
          taps++;
          const a = cards[open[0]], b = cards[open[1]];
          if (a.icon === b.icon) {
            // pár nalezen
            combo++;
            const gain = 100 + Math.min(combo - 1, 5) * 50;
            score += gain; pairs++;
            a.matched = b.matched = true; a.pop = b.pop = 1;
            const ra = cellRect(open[0]), rb = cellRect(open[1]);
            floaters.push({ x: rb.x + rb.s / 2, y: rb.y + rb.s * 0.3, text: '+' + gain, life: 1.0, max: 1.0, color: '#ffd447' });
            burst(ra.x + ra.s / 2, ra.y + ra.s / 2, '#35d6c4', 10);
            burst(rb.x + rb.s / 2, rb.y + rb.s / 2, '#35d6c4', 12);
            open = [];
            flash = 0.12;
            A.Sound.play(combo >= 2 ? 'power' : 'coin');
            if (pairs >= PAIRS) {
              finished = true;
              clearTimer = 0;
              updateHud();
              A.Sound.play('level');
              const finalScore = score, finalTaps = taps, finalTime = elapsed;
              setTimeout(function () {
                // když hráč mezitím odešel do menu nebo dal restart, finished je zase false
                if (ctx.state.over || finished !== true) return;
                ctx.gameOver({
                  score: finalScore + Math.max(0, 400 - finalTaps * 10),
                  title: 'VŠECHNY PÁRY NAJDENY!',
                  message: 'Paměť jako slon! Zkus to znovu a třeba s menším počtem tahů – za ty je bonus.',
                  extra: [{ label: 'TAHY', value: String(finalTaps) }, { label: 'ČAS', value: fmtTime(finalTime) }]
                });
              }, 700);
            }
          } else {
            combo = 0;
            lock = 1;
            a.shake = b.shake = 1;
            clearTimer = 0.75;
            A.Sound.play('back');
          }
        }
        updateHud();
      }

      function update(dt) {
        time += dt;
        if (!ctx.state.started || ctx.state.over) { draw(); return; }
        if (!finished) elapsed += dt;
        flash = Math.max(0, flash - dt);
        cards.forEach(function (card) {
          if (card.open && card.t < 1) card.t = Math.min(1, card.t + dt * 5.5);
          if (card.shake > 0) card.shake = Math.max(0, card.shake - dt * 2.4);
          if (card.pop > 0) card.pop = Math.max(0, card.pop - dt * 2.6);
        });
        if (lock > 0) { lock -= dt; if (lock < 0) lock = 0; }
        if (clearTimer > 0) {
          clearTimer -= dt;
          if (clearTimer <= 0) {
            clearTimer = 0;
            open.forEach(function (i) { if (!cards[i].matched) { cards[i].open = false; cards[i].t = 0; } });
            open = [];
          }
        }
        particles.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 340 * dt; p.life -= dt; });
        particles = particles.filter(function (p) { return p.life > 0; });
        floaters.forEach(function (f) { f.y -= 34 * dt; f.life -= dt; });
        floaters = floaters.filter(function (f) { return f.life > 0; });
        hud.time.textContent = fmtTime(elapsed);
        draw();
      }

      function drawCard(card, i) {
        const r = cellRect(i);
        const cs = r.s;
        let x = r.x, y = r.y, w = cs, h = cs;
        // zatřesení při chybě
        if (card.shake > 0) x += Math.round(Math.sin(card.shake * 26) * 4 * card.shake);
        // pop při složení páru
        const pop = card.pop > 0 ? Math.sin(card.pop * Math.PI) * 0.08 : 0;
        const grow = cs * pop;
        x -= grow / 2; y -= grow / 2; w += grow; h += grow;

        const faceUp = card.matched || card.t >= 0.5;
        let sx = 1;
        if (!card.matched && card.t > 0 && card.t < 1) sx = Math.max(0.06, Math.abs(Math.cos(card.t * Math.PI)));
        const cw = w * sx, cx = x + (w - cw) / 2;

        // stín
        c.fillStyle = 'rgba(0,0,0,.38)';
        c.fillRect(Math.round(cx + 3), Math.round(y + 5), Math.round(cw), Math.round(h));

        if (!faceUp) {
          // rub kartičky
          c.fillStyle = '#0b0820'; c.fillRect(Math.round(cx) - 2, Math.round(y) - 2, Math.round(cw) + 4, Math.round(h) + 4);
          c.fillStyle = '#5b44d6'; c.fillRect(Math.round(cx), Math.round(y), Math.round(cw), Math.round(h));
          c.fillStyle = '#3a2a8f';
          const step = Math.max(5, Math.round(cs * 0.125));
          c.save();
          c.beginPath(); c.rect(Math.round(cx), Math.round(y), Math.round(cw), Math.round(h)); c.clip();
          for (let d = -h; d < cw + h; d += step) {
            c.beginPath(); c.moveTo(Math.round(cx + d), Math.round(y)); c.lineTo(Math.round(cx + d + step / 2), Math.round(y));
            c.lineTo(Math.round(cx + d + step / 2 - h), Math.round(y + h)); c.lineTo(Math.round(cx + d - h), Math.round(y + h)); c.closePath(); c.fill();
          }
          c.restore();
          c.fillStyle = '#8b6cff'; c.fillRect(Math.round(cx), Math.round(y), Math.round(cw), 3);
          c.fillStyle = '#2a1d78'; c.fillRect(Math.round(cx), Math.round(y + h - 3), Math.round(cw), 3);
          // rámeček a středový kosočtverec
          c.fillStyle = '#b9a6ff';
          const mx = Math.round(cx + cw / 2), my = Math.round(y + h / 2);
          if (sx > 0.6) {
            const d = Math.max(5, Math.round(cs * 0.16));
            c.fillRect(mx - d / 2, my - d, d, d * 2);
            c.fillRect(mx - d, my - d / 2, d * 2, d);
            c.fillStyle = '#fff4d6'; c.fillRect(mx - d / 4, my - d / 4, Math.max(2, d / 2), Math.max(2, d / 2));
          }
        } else {
          // líc kartičky
          const matched = card.matched;
          c.fillStyle = '#0b0820'; c.fillRect(Math.round(cx) - 2, Math.round(y) - 2, Math.round(cw) + 4, Math.round(h) + 4);
          c.fillStyle = matched ? '#c9f0cf' : '#fff4d6'; c.fillRect(Math.round(cx), Math.round(y), Math.round(cw), Math.round(h));
          c.fillStyle = matched ? '#3fc46a' : '#d8c39a'; c.fillRect(Math.round(cx), Math.round(y + h - Math.max(3, cs * 0.07)), Math.round(cw), Math.max(3, cs * 0.07));
          c.fillStyle = matched ? '#effff0' : '#ffffff'; c.fillRect(Math.round(cx), Math.round(y), Math.round(cw), Math.max(2, cs * 0.05));
          const isz = Math.round(cs * 0.62);
          drawIcon(c, ICONS[card.icon], cx + (cw - isz) / 2, y + (h - isz) / 2 - cs * 0.02, isz);
          if (matched) {
            // fajfka v rohu
            const bx = Math.round(cx + cw - cs * 0.3), by = Math.round(y + cs * 0.09), bs = Math.max(3, Math.round(cs * 0.055));
            c.fillStyle = '#1f8f4a';
            c.fillRect(bx, by, bs * 2, bs); c.fillRect(bx + bs * 2, by + bs, bs, bs * 2); c.fillRect(bx + bs * 3, by + bs * 2, bs, bs * 2);
          }
        }
      }

      function draw() {
        const w = view.w, h = view.h;
        if (!w || !h) return;
        const dpr = view.dpr || 1;
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, w, h);

        // pozadí s jemnou mřížkou
        c.fillStyle = 'rgba(185,166,255,0.05)';
        for (let y = 0; y < h; y += 18) for (let x = (y / 18) % 2 ? 9 : 0; x < w; x += 18) c.fillRect(x, y, 2, 2);

        for (let i = 0; i < cards.length; i++) drawCard(cards[i], i);

        particles.forEach(function (p) {
          c.globalAlpha = clamp(p.life / p.max, 0, 1);
          c.fillStyle = p.color;
          c.fillRect(Math.round(p.x), Math.round(p.y), Math.ceil(p.size), Math.ceil(p.size));
        });
        c.globalAlpha = 1;

        floaters.forEach(function (f) {
          c.globalAlpha = clamp(f.life / f.max, 0, 1);
          pixelText(c, f.text, f.x, f.y, Math.round(clamp(board.cell * 0.2, 9, 16)), f.color, 'center', '#120a2e');
        });
        c.globalAlpha = 1;

        if (flash > 0) {
          c.fillStyle = 'rgba(255,244,214,' + clamp(flash * 1.4, 0, 0.35) + ')';
          c.fillRect(0, 0, w, h);
        }
      }

      /* ---------- vstup: klepnutí na kartičku ---------- */
      function pick(ev) {
        if (ev) ev.preventDefault();
        if (!playing()) return;
        const rect = canvas.getBoundingClientRect();
        const px = ev.clientX - rect.left, py = ev.clientY - rect.top;
        for (let i = 0; i < cards.length; i++) {
          const r = cellRect(i);
          if (px >= r.x && px <= r.x + r.s && py >= r.y && py <= r.y + r.s) { flip(i); return; }
        }
      }
      ctx.listen(playEl, 'pointerdown', pick);
      ctx.listen(playEl, 'contextmenu', function (ev) { ev.preventDefault(); });

      reset();
      ctx.fitCanvas(canvas, function (w, h, dpr) { view = { w: w, h: h, dpr: dpr }; layout(w, h); draw(); });
      ctx.redraw = function () { draw(); };
      ctx.onStart = function () { reset(); };
      ctx.onCleanup(function () { finished = false; });
      ctx.frame(function (dt) { update(dt); });
    }
  });
})();

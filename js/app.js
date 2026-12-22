/* Kapesní Arkáda – ovládání appky: menu, spouštění her, pauza, rekordy a overlaye. */
(function () {
  'use strict';

  const A = window.Arkada;
  const catalog = window.ARKADA_CATALOG || [];
  const $ = (sel, root) => (root || document).querySelector(sel);

  const homeEl = $('#home');
  const gameScreenEl = $('#gameScreen');
  const stageEl = $('#stage');
  const overlayEl = $('#overlay');
  const overlayCardEl = $('.overlay-card', overlayEl);
  const gridEl = $('#gameGrid');
  const gridDuoEl = $('#gameGridDuo');
  const btnBack = $('#btnBack');
  const btnPause = $('#btnPause');
  const btnSound = $('#btnSound');
  const homeSound = $('#homeSound');
  const homeSoundLabel = $('#homeSoundLabel');
  const homeProgress = $('#homeProgress');
  const topKicker = $('#topKicker');
  const topName = $('#topName');
  const toastEl = $('#toast');

  let current = null;      // { def, game, ctx }
  let overlaySpec = null;
  let toastTimer = 0;

  /* ---------- ikony ---------- */
  const SVG_ON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6h3l3-2v8L5 10H2z" fill="currentColor"/><rect x="10" y="6" width="1" height="4" fill="currentColor"/><rect x="12" y="4" width="1" height="8" fill="currentColor"/></svg>';
  const SVG_OFF = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 6h3l3-2v8L5 10H2z" fill="currentColor"/><path d="M10 6h1v1h1V6h1v1h-1v1h1v1h-1V9h-1v1h-1V9h1V8h-1z" fill="currentColor"/></svg>';

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function toast(msg, ms) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-visible'); }, ms || 2200);
  }

  /* ---------- zvuk ---------- */
  function refreshSoundUI() {
    const muted = !!A.Sound.muted;
    homeSound.classList.toggle('is-muted', muted);
    homeSound.setAttribute('aria-pressed', muted ? 'true' : 'false');
    homeSound.setAttribute('aria-label', muted ? 'Zapnout zvuk' : 'Vypnout zvuk');
    if (homeSoundLabel) homeSoundLabel.textContent = muted ? 'ZVUK VYP' : 'ZVUK ZAP';
    btnSound.innerHTML = muted ? SVG_OFF : SVG_ON;
    btnSound.classList.toggle('is-muted', muted);
    btnSound.setAttribute('aria-pressed', muted ? 'true' : 'false');
    btnSound.setAttribute('aria-label', muted ? 'Zapnout zvuk' : 'Vypnout zvuk');
  }
  function toggleSound() {
    A.Sound.unlock();
    A.Sound.setMuted(!A.Sound.muted);
    A.store.data.muted = A.Sound.muted;
    A.store.save();
    refreshSoundUI();
    A.Sound.play('click');
    toast(A.Sound.muted ? 'ZVUK VYPNUT' : 'ZVUK ZAPNUT', 1300);
  }

  /* ---------- domovská obrazovka ---------- */
  function bestText(id) {
    const n = Number(A.store.data.best[id]) || 0;
    return n > 0 ? A.fmt(n) + ' B' : '—';
  }

  function isDuo(def) { return def.players === 2; }

  function cardHTML(def, wide) {
    const duo = isDuo(def);
    return '<button class="game-card' + (wide ? ' game-card--wide' : '') + (duo ? ' game-card--duo' : '') + '" type="button" data-game="' + esc(def.id) + '" ' +
      'style="--card:' + esc(def.color) + ';--card-ink:' + esc(def.cardInk) + '" ' +
      'aria-label="' + esc(def.title + ' – ' + def.tagline + (duo ? ' Hra pro dva hráče.' : '') + ' Otevřít hru.') + '">' +
      '<span class="card-art"><span class="card-num">' + esc(def.num) + '</span>' +
      (duo ? '<span class="card-duo">2 HRÁČI</span>' : '') +
      '<canvas data-art="' + esc(def.art) + '" width="32" height="22" aria-hidden="true"></canvas></span>' +
      '<span class="card-body">' +
        '<span class="card-head"><span class="card-title">' + esc(def.title) + '</span><span class="card-sub">' + esc(def.sub) + '</span></span>' +
        '<span class="card-tagline">' + esc(def.tagline) + '</span>' +
        '<span class="card-foot">' +
          '<span class="card-best"><span class="best-label">REKORD</span><span class="best-value" data-best="' + esc(def.id) + '">' + esc(bestText(def.id)) + '</span></span>' +
          '<span class="card-play" aria-hidden="true">▶</span>' +
        '</span>' +
      '</span>' +
    '</button>';
  }

  function gridHTML(list) {
    const wideLast = list.length % 2 === 1;
    return list.map(function (def, i) {
      return cardHTML(def, wideLast && i === list.length - 1);
    }).join('');
  }

  function renderHome() {
    const solo = catalog.filter(function (d) { return !isDuo(d); });
    const duo = catalog.filter(isDuo);
    gridEl.innerHTML = gridHTML(solo);
    gridDuoEl.innerHTML = gridHTML(duo);
    if (window.PixelArt) window.PixelArt.renderAll(homeEl);
    refreshHomeStats();
  }

  function refreshHomeStats() {
    const data = A.store.data;
    let played = 0;
    catalog.forEach(function (def) {
      if (data.played[def.id]) played++;
      const el = homeEl.querySelector('[data-best="' + def.id + '"]');
      if (el) el.textContent = bestText(def.id);
    });
    if (homeProgress) homeProgress.textContent = played + '/' + catalog.length;
  }

  homeEl.addEventListener('click', function (ev) {
    const card = ev.target.closest('.game-card');
    if (!card) return;
    A.Sound.unlock();
    A.Sound.play('select');
    launch(card.dataset.game, true);
  });

  /* ---------- overlaye ---------- */
  function setOverlay(spec) {
    overlaySpec = spec || null;
    if (!spec) {
      overlayEl.hidden = true;
      overlayCardEl.innerHTML = '';
      return;
    }
    const def = current ? current.def : null;
    const tone = spec.tone || (def && def.color) || 'var(--yellow)';
    overlayEl.style.setProperty('--tone', tone);
    let html = '';
    if (spec.art) {
      html += '<div class="overlay-art-row">' +
        '<span class="overlay-art" data-overlay-art></span>' +
        '<div class="overlay-headings">' +
          (spec.tag ? '<span class="overlay-tag">' + esc(spec.tag) + '</span>' : '') +
          '<h2 class="overlay-title" id="overlayTitle">' + esc(spec.title) + '</h2>' +
        '</div>' +
      '</div>';
    } else {
      html += (spec.tag ? '<span class="overlay-tag">' + esc(spec.tag) + '</span>' : '') +
        '<h2 class="overlay-title" id="overlayTitle">' + esc(spec.title) + '</h2>';
    }
    if (spec.text) html += '<p class="overlay-text">' + esc(spec.text) + '</p>';
    if (spec.hint) html += '<div class="overlay-hint"><b>OVLÁDÁNÍ:</b><span>' + esc(spec.hint) + '</span></div>';
    if (spec.stats && spec.stats.length) {
      html += '<div class="overlay-stats">' + spec.stats.map(function (s) {
        return '<div class="ov-stat"><span>' + esc(s.label) + '</span><strong>' + esc(s.value) + '</strong></div>';
      }).join('') + '</div>';
    }
    if (spec.actions && spec.actions.length) {
      html += '<div class="overlay-actions">' + spec.actions.map(function (a) {
        return '<button class="px-btn' + (a.ghost ? ' px-btn--ghost' : '') + '" type="button" data-action="' + esc(a.id) + '">' + esc(a.label) + '</button>';
      }).join('') + '</div>';
    }
    overlayCardEl.innerHTML = html;
    if (spec.art) {
      const slot = overlayCardEl.querySelector('[data-overlay-art]');
      if (slot && window.PixelArt) slot.appendChild(window.PixelArt.create(spec.art));
    }
    overlayEl.hidden = false;
    overlayCardEl.scrollTop = 0;
    overlayEl.onclick = function (ev) {
      const btn = ev.target.closest('[data-action]');
      if (!btn || !overlaySpec) return;
      const action = btn.dataset.action;
      const handler = overlaySpec.onAction;
      A.Sound.unlock();
      if (handler) handler(action, overlaySpec);
    };
  }

  overlayEl.addEventListener('contextmenu', function (ev) { ev.preventDefault(); });

  /* ---------- host pro herní kontext ---------- */
  const host = {
    onStateChange: function () {
      if (!current) return;
      const st = current.ctx.state;
      btnPause.disabled = !(st.started && !st.over);
    },
    onScore: function () { /* skóre si kreslí každá hra sama */ },
    setOverlay: function (spec) { setOverlay(spec); },
    afterGameOver: function () {
      refreshHomeStats();
    },
    restart: function (autoStart) {
      if (!current) return;
      const id = current.def.id;
      launch(id, !autoStart);
    },
    exit: function () { exitToHome(); },
    redraw: function () {
      if (current && current.game && typeof current.game.redraw === 'function') {
        try { current.game.redraw(); } catch (err) { console.warn(err); }
      }
    }
  };

  /* ---------- spuštění a ukončení hry ---------- */
  function destroyCurrent() {
    if (current && current.ctx) {
      try { current.ctx.destroy(); } catch (err) { console.warn(err); }
    }
    current = null;
    stageEl.innerHTML = '';
  }

  function launch(id, showIntro) {
    const def = catalog.find(function (d) { return d.id === id; });
    const game = A.games[id];
    if (!def || !game) {
      toast('TATO HRA SE NENAČETLA');
      return;
    }
    A.Sound.unlock();
    destroyCurrent();
    overlaySpec = null;
    overlayEl.hidden = true;
    overlayCardEl.innerHTML = '';

    const data = A.store.data;
    if (!data.played[id]) data.played[id] = true;
    data.totalPlays = (Number(data.totalPlays) || 0) + 1;
    A.store.save();

    gameScreenEl.dataset.game = id;
    gameScreenEl.style.setProperty('--accent', def.accent);
    gameScreenEl.style.setProperty('--theme', def.theme);
    topKicker.textContent = def.num + ' / ' + def.sub;
    topName.textContent = def.title;
    btnPause.disabled = true;
    btnPause.setAttribute('aria-label', 'Pozastavit hru');

    homeEl.hidden = true;
    gameScreenEl.hidden = false;

    const ctx = A.createContext(def, stageEl, host);
    current = { def: def, game: game, ctx: ctx };
    try {
      game.mount(ctx);
    } catch (err) {
      console.error('Hru ' + id + ' se nepodařilo spustit', err);
      toast('CHYBA HRY: ' + id.toUpperCase());
      exitToHome();
      return;
    }

    if (showIntro) {
      setOverlay({
        variant: 'intro', tone: def.color, art: def.art, tag: isDuo(def) ? 'NOVÁ HRA · PRO 2 HRÁČE' : 'NOVÁ HRA', title: def.title,
        text: def.intro, hint: def.controls,
        stats: [
          { label: 'REKORD', value: Number(data.best[id]) ? A.fmt(data.best[id]) + ' B' : '—' },
          { label: 'HRÁČI', value: isDuo(def) ? '2' : '1' }
        ],
        actions: [{ id: 'start', label: 'SPUSTIT HRU', primary: true }, { id: 'menu', label: 'ZPĚT DO MENU', ghost: true }],
        onAction: function (action) {
          if (action === 'start') startCurrent();
          else if (action === 'menu') exitToHome();
        }
      });
    } else {
      startCurrent();
    }
    refreshHomeStats();
  }

  function startCurrent() {
    if (!current) return;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    setOverlay(null);
    A.Sound.play('start');
    current.ctx.begin();
    // Hry si startovní reset registrují jako ctx.onStart (starší zápis game.onStart je zatím podporovaný taky).
    const onStart = typeof current.ctx.onStart === 'function' ? current.ctx.onStart : current.game.onStart;
    if (typeof onStart === 'function') onStart.call(current.ctx);
  }

  function exitToHome() {
    if (!current) {
      homeEl.hidden = false; gameScreenEl.hidden = true; return;
    }
    A.Sound.play('back');
    destroyCurrent();
    overlaySpec = null;
    overlayEl.hidden = true;
    overlayCardEl.innerHTML = '';
    gameScreenEl.hidden = true;
    gameScreenEl.removeAttribute('data-game');
    homeEl.hidden = false;
    refreshHomeStats();
  }

  function pauseCurrent() {
    if (!current) return;
    // Během intra, konce hry nebo přechodu mezi patry (Temný hrad) se pauza neotevírá.
    if (overlaySpec && overlaySpec.variant !== 'pause') return;
    const st = current.ctx.state;
    if (!st.started || st.over) return;
    if (st.paused) { resumeCurrent(); return; }
    st.paused = true;
    A.Sound.play('pause');
    const def = current.def;
    const score = typeof current.ctx.getScore === 'function' ? current.ctx.getScore() : 0;
    setOverlay({
      variant: 'pause', tone: def.color, art: def.art, tag: 'PAUZA', title: 'CHVILKA KLIDU',
      text: 'Hra je pozastavená. Protáhni palce a pak to rozjeď znovu.',
      stats: [{ label: 'SKÓRE', value: A.fmt(score) }, { label: 'REKORD', value: A.fmt(Math.max(current.ctx.best(), score)) }],
      actions: [
        { id: 'resume', label: 'POKRAČOVAT', primary: true },
        { id: 'restart', label: 'RESTART', ghost: true },
        { id: 'menu', label: 'DOMŮ', ghost: true }
      ],
      onAction: function (action) {
        if (action === 'resume') resumeCurrent();
        else if (action === 'restart') { A.Sound.play('select'); launch(def.id, false); }
        else if (action === 'menu') exitToHome();
      }
    });
  }

  function resumeCurrent() {
    if (!current || !current.ctx.state.paused) return;
    current.ctx.state.paused = false;
    setOverlay(null);
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    A.Sound.play('click');
  }

  /* ---------- tlačítka a klávesy ---------- */
  btnBack.addEventListener('click', exitToHome);
  btnPause.addEventListener('click', pauseCurrent);
  homeSound.addEventListener('click', toggleSound);
  btnSound.addEventListener('click', toggleSound);

  window.addEventListener('keydown', function (ev) {
    if (!overlaySpec) return;
    if (ev.key === 'Enter' || (ev.key === ' ' && overlaySpec.variant !== 'pause')) {
      const primary = overlayCardEl.querySelector('.px-btn:not(.px-btn--ghost)');
      if (primary) { ev.preventDefault(); primary.click(); }
    } else if (ev.key === 'Escape' && overlaySpec.variant === 'pause') {
      ev.preventDefault(); resumeCurrent();
    }
  });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && current) {
      const st = current.ctx.state;
      if (st.started && !st.paused && !st.over) pauseCurrent();
    }
  });
  window.addEventListener('blur', function () {
    if (current) {
      const st = current.ctx.state;
      if (st.started && !st.paused && !st.over) pauseCurrent();
    }
  });
  document.addEventListener('gesturestart', function (ev) { ev.preventDefault(); });
  document.addEventListener('dblclick', function (ev) { ev.preventDefault(); }, { passive: false });
  document.addEventListener('pointerdown', function () { A.Sound.unlock(); }, { passive: true });

  /* ---------- start appky ---------- */
  renderHome();
  refreshSoundUI();
  document.body.dataset.ready = '1';

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function (err) { console.warn('SW se nezaregistroval', err); });
    });
  }

  // Pro ladění a testování z konzole.
  window.KapesniArkada = { launch: launch, home: exitToHome, pause: pauseCurrent, resume: resumeCurrent };
})();

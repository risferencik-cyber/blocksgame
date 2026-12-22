/* Kapesní Arkáda – sdílené jádro: uložení postupu, zvuky, smyčka hry a plátno. */
(function () {
  'use strict';

  const STORE_KEY = 'kapesni-arkada-v2';
  const DEFAULT_STORE = { best: {}, played: {}, muted: false, totalPlays: 0 };

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return Object.assign({}, DEFAULT_STORE, { best: {}, played: {} });
      const data = JSON.parse(raw);
      return {
        best: data && typeof data.best === 'object' && data.best ? data.best : {},
        played: data && typeof data.played === 'object' && data.played ? data.played : {},
        muted: !!(data && data.muted),
        totalPlays: (data && Number(data.totalPlays)) || 0
      };
    } catch (err) {
      return Object.assign({}, DEFAULT_STORE, { best: {}, played: {} });
    }
  }

  let store = loadStore();
  function persist() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (err) { /* soukromý režim */ }
  }

  /* ---------- Zvuk: malý 8bit syntezátor, žádné soubory ke stahování ---------- */
  const Sound = {
    ac: null, master: null, muted: store.muted, noiseBuf: null,
    init() {
      if (this.ac) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ac = new AC();
        this.master = this.ac.createGain();
        this.master.gain.value = this.muted ? 0 : 0.55;
        this.master.connect(this.ac.destination);
      } catch (err) { this.ac = null; }
    },
    unlock() {
      this.init();
      if (this.ac && this.ac.state === 'suspended') this.ac.resume().catch(function () {});
    },
    setMuted(m) {
      this.muted = !!m;
      if (this.master) this.master.gain.value = this.muted ? 0 : 0.55;
    },
    tone(freq, freq2, dur, type, vol, delay) {
      if (!this.ac || this.muted) return;
      const t = this.ac.currentTime + (delay || 0);
      const osc = this.ac.createOscillator();
      const gain = this.ac.createGain();
      osc.type = type || 'square';
      osc.frequency.setValueAtTime(Math.max(20, freq), t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq2 || freq), t + dur);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.05), t + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(gain); gain.connect(this.master);
      osc.start(t); osc.stop(t + dur + 0.03);
    },
    noise(dur, vol, delay, cutoff) {
      if (!this.ac || this.muted) return;
      if (!this.noiseBuf) {
        const len = Math.floor(this.ac.sampleRate * 0.5);
        const buf = this.ac.createBuffer(1, len, this.ac.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        this.noiseBuf = buf;
      }
      const t = this.ac.currentTime + (delay || 0);
      const src = this.ac.createBufferSource();
      src.buffer = this.noiseBuf;
      const filter = this.ac.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = cutoff || 1400;
      const gain = this.ac.createGain();
      gain.gain.setValueAtTime(vol || 0.06, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(filter); filter.connect(gain); gain.connect(this.master);
      src.start(t); src.stop(t + dur + 0.02);
    },
    play(name) {
      if (!this.ac || this.muted) return;
      const seq = (notes, step, dur, type, vol) => notes.forEach((f, i) => this.tone(f, f, dur, type || 'square', vol || 0.045, i * step));
      switch (name) {
        case 'click': this.tone(680, 900, 0.04, 'square', 0.035); break;
        case 'back': this.tone(380, 220, 0.08, 'square', 0.045); break;
        case 'select': this.tone(620, 930, 0.07, 'square', 0.045); break;
        case 'start': seq([392, 523, 659, 784], 0.07, 0.085, 'square', 0.045); break;
        case 'coin': this.tone(988, 988, 0.055, 'square', 0.05); this.tone(1319, 1319, 0.13, 'square', 0.05, 0.06); break;
        case 'eat': this.tone(520, 780, 0.055, 'square', 0.04); break;
        case 'power': this.tone(320, 980, 0.22, 'sawtooth', 0.045); this.tone(640, 1280, 0.18, 'square', 0.025, 0.08); break;
        case 'jump': this.tone(260, 660, 0.14, 'square', 0.04); break;
        case 'flap': this.tone(440, 760, 0.06, 'square', 0.04); break;
        case 'hit': this.noise(0.16, 0.09, 0, 900); this.tone(180, 55, 0.24, 'sawtooth', 0.07); break;
        case 'explode': this.noise(0.32, 0.12, 0, 650); this.tone(100, 38, 0.34, 'sawtooth', 0.07); break;
        case 'shoot': this.noise(0.05, 0.055, 0, 2200); this.tone(900, 170, 0.09, 'square', 0.04); break;
        case 'hurt': this.tone(360, 110, 0.2, 'sawtooth', 0.065); break;
        case 'chomp': this.tone(190, 270, 0.035, 'triangle', 0.05); break;
        case 'stomp': this.tone(160, 420, 0.08, 'square', 0.05); this.tone(320, 520, 0.08, 'square', 0.035, 0.06); break;
        case 'line': seq([660, 880, 1100, 1320], 0.055, 0.07, 'square', 0.042); break;
        case 'tetris': seq([523, 659, 784, 1047, 1319], 0.055, 0.09, 'square', 0.05); break;
        case 'level': seq([523, 659, 784, 1047], 0.075, 0.1, 'triangle', 0.06); break;
        case 'pause': this.tone(523, 523, 0.06, 'square', 0.035); this.tone(392, 392, 0.08, 'square', 0.035, 0.07); break;
        case 'record': seq([523, 659, 784, 1047, 784, 1047, 1319], 0.09, 0.13, 'square', 0.05); break;
        case 'gameover': seq([392, 330, 262, 196], 0.16, 0.2, 'triangle', 0.065); break;
        case 'portal': this.tone(220, 880, 0.45, 'sawtooth', 0.05); this.tone(330, 1320, 0.45, 'square', 0.03, 0.08); break;
        default: this.tone(600, 600, 0.04, 'square', 0.03);
      }
    }
  };

  /* ---------- Drobná matematika a kreslení ---------- */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function randInt(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function fmt(n) { return String(Math.max(0, Math.round(n || 0))).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
  }
  function fillRR(c, x, y, w, h, r, color) { rr(c, x, y, w, h, r); c.fillStyle = color; c.fill(); }
  function strokeRR(c, x, y, w, h, r, color, lw) { rr(c, x, y, w, h, r); c.strokeStyle = color; c.lineWidth = lw || 1; c.stroke(); }
  function pixelText(c, text, x, y, size, color, align, shadow) {
    c.save();
    c.font = size + 'px "Press Start 2P", "Courier New", monospace';
    c.textAlign = align || 'center';
    c.textBaseline = 'middle';
    if (shadow) { c.fillStyle = shadow; c.fillText(text, x + Math.max(1, size * 0.09), y + Math.max(1, size * 0.09)); }
    c.fillStyle = color;
    c.fillText(text, x, y);
    c.restore();
  }
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    r = clamp(Math.round(r + amt), 0, 255); g = clamp(Math.round(g + amt), 0, 255); b = clamp(Math.round(b + amt), 0, 255);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  /* ---------- Kontext jedné spuštěné hry ---------- */
  function createContext(def, stage, host) {
    const cleanups = [];
    let rafId = 0;
    let alive = true;
    const state = { started: false, paused: false, over: false };
    const api = {
      def, stage, state,
      best() { return Number(store.best[def.id]) || 0; },
      begin() { if (!state.started) { state.started = true; host.onStateChange(); } },
      hideOverlay() { host.setOverlay(null); },
      showOverlay(spec) { host.setOverlay(spec); },
      setScore(score) { host.onScore && host.onScore(score); },
      getScore() { return 0; },
      gameOver(result) {
        if (state.over) return;
        state.over = true;
        const score = Math.max(0, Math.round(result.score || 0));
        const previous = Number(store.best[def.id]) || 0;
        const isRecord = score > previous;
        if (isRecord) store.best[def.id] = score;
        persist();
        host.onStateChange();
        host.afterGameOver(def.id);
        Sound.play(isRecord ? 'record' : 'gameover');
        const stats = [{ label: 'SKÓRE', value: fmt(score) }, { label: 'REKORD', value: fmt(Math.max(previous, score)) }];
        if (result.extra) result.extra.forEach(item => stats.push(item));
        api.showOverlay({
          variant: 'over', tag: isRecord ? 'NOVÝ REKORD!' : 'KONEC HRY', tone: def.color,
          art: def.art, title: result.title || 'KONEC HRY', text: result.message || 'Ještě jedno kolo? Rekord se počítá!',
          stats, actions: [
            { id: 'again', label: 'HRÁT ZNOVU', primary: true },
            { id: 'menu', label: 'DOMŮ', ghost: true }
          ],
          onAction(id) {
            if (id === 'again') host.restart(true);
            else if (id === 'menu') host.exit();
          }
        });
      },
      /* Herní smyčka: sama se zastaví při pauze, konci hry nebo na pozadí. */
      frame(fn) {
        let last = 0;
        const tick = (t) => {
          if (!alive) return;
          rafId = requestAnimationFrame(tick);
          const dt = last ? Math.min((t - last) / 1000, 0.05) : 0;
          last = t;
          if (!state.started || state.paused || state.over) return;
          try { fn(dt, t / 1000); } catch (err) { console.error('Chyba hry ' + def.id, err); }
        };
        rafId = requestAnimationFrame(tick);
      },
      /* Plátno vyplní rodiče a řeší retina rozlišení. */
      fitCanvas(canvas, onResize) {
        let W = 0, H = 0, DPR = 1;
        const resize = () => {
          const r = canvas.getBoundingClientRect();
          if (r.width < 2 || r.height < 2) return;
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const nw = Math.round(r.width), nh = Math.round(r.height);
          if (nw === W && nh === H && dpr === DPR) return;
          W = nw; H = nh; DPR = dpr;
          canvas.width = Math.round(W * DPR);
          canvas.height = Math.round(H * DPR);
          if (onResize) { onResize(W, H, DPR); if (alive && (state.paused || !state.started || state.over)) host.redraw(); }
        };
        const ro = new ResizeObserver(resize);
        ro.observe(canvas);
        window.addEventListener('resize', resize);
        window.addEventListener('orientationchange', resize);
        cleanups.push(() => { ro.disconnect(); window.removeEventListener('resize', resize); window.removeEventListener('orientationchange', resize); });
        resize();
        return { get w() { return W; }, get h() { return H; }, get dpr() { return DPR; }, resize };
      },
      listen(target, type, fn, opts) {
        target.addEventListener(type, fn, opts);
        cleanups.push(() => target.removeEventListener(type, fn, opts));
      },
      onCleanup(fn) { cleanups.push(fn); },
      destroy() {
        alive = false;
        cancelAnimationFrame(rafId);
        while (cleanups.length) { try { cleanups.pop()(); } catch (err) { console.warn(err); } }
      }
    };
    return api;
  }

  window.Arkada = {
    games: {},
    register(def) { this.games[def.id] = def; },
    store: { get data() { return store; }, save: persist },
    createContext, Sound, fmt, clamp, lerp, rand, randInt, rr, fillRR, strokeRR, pixelText, shade, hexA
  };
})();

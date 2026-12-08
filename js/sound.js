/* Мягкие звуки, синтезированные в браузере: файлы не нужны. Играют в окне редактора. */
(function () {
  let ctx = null, master = null;
  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C(); master = ctx.createGain(); master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function vol() { const s = window.AuctionStore.state.settings.sound; return (s.volume || 0) / 100; }
  function on(kind) { const s = window.AuctionStore.state.settings.sound; return !!s[kind] && s.volume > 0; }

  function bell(freq, t0, dur, gain, type) {
    const c = ac(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain * vol(), t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  function chime(notes, step, dur, gain) {
    const c = ac(); if (!c) return;
    const t = c.currentTime + 0.02;
    notes.forEach((f, i) => { bell(f, t + i * step, dur, gain); bell(f * 2.01, t + i * step, dur * 0.6, gain * 0.25); });
  }

  const Sound = {
    unlock() { ac(); },
    bid() { if (on('bid')) chime([1318.5, 1760], 0.09, 1.2, 0.22); },
    extend() { if (on('extend')) chime([987.8, 1318.5], 0.12, 0.8, 0.18); },
    tick() { if (!on('spin')) return; const c = ac(); if (!c) return; bell(1900, c.currentTime, 0.05, 0.12, 'triangle'); },
    win() { if (on('win')) chime([1046.5, 1318.5, 1568, 2093], 0.12, 1.6, 0.22); },
    end() { if (on('end')) chime([783.99, 659.25, 523.25], 0.18, 1.4, 0.2); },
    test() { const was = window.AuctionStore.state.settings.sound.bid; chime([1318.5, 1760], 0.09, 1.2, 0.22); return was; }
  };
  window.Sound = Sound;
})();

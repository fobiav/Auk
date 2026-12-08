/* Общее состояние аукциона: хранится в localStorage, оба окна (редактор и презентация) читают одно и то же. */
(function () {
  const KEY = 'suna-auction-v1';
  const VERSION = 1;

  const DEFAULT_LAYOUT = {
    auction: {
      title:  { x: 88,   y: 48,  w: 1120, h: 150 },
      leader: { x: 88,   y: 220, w: 1120, h: 130 },
      list:   { x: 88,   y: 376, w: 1120, h: 424 },
      ticker: { x: 88,   y: 820, w: 1120, h: 225 },
      timer:  { x: 1300, y: 50,  w: 540,  h: 310 }
    },
    wheel: {
      title:  { x: 88,   y: 48,  w: 1120, h: 150 },
      wheel:  { x: 60,   y: 220, w: 800,  h: 800 },
      legend: { x: 900,  y: 300, w: 360,  h: 480 },
      result: { x: 1300, y: 60,  w: 540,  h: 270 }
    },
    model: { x: 1300, y: 380, w: 620, h: 700 }
  };

  const WHEEL_TEXT_DEFAULTS = {
    star:    { color: '#FFFFFF', outline: false, size: 24 },
    penguin: { color: '#2A2F6E', outline: false, size: 24 },
    holo:    { color: '#2A2F6E', outline: false, size: 24 },
    clip:    { color: '#2A2F6E', outline: false, size: 24 },
    air:     { color: '#FFFFFF', outline: true,  size: 24 }
  };

  function defaults() {
    return {
      v: VERSION,
      title: 'Во что играем дальше?',
      subtitle: 'next game auction',
      timerNote: '',
      timerNoteAlign: 'left',
      games: [],
      bids: [],
      settings: {
        baseCur: 'RUB',
        currencies: [
          { code: 'RUB', label: '₽', name: 'Рубли', rate: 1 },
          { code: 'USD', label: '$', name: 'Доллары', rate: 90 },
          { code: 'EUR', label: '€', name: 'Евро', rate: 98 },
          { code: 'KZT', label: '₸', name: 'Тенге', rate: 0.18 },
          { code: 'PTS', label: 'баллов', name: 'Баллы канала', rate: 0.01 }
        ],
        minNewGame: 100,
        minBid: 0,
        timer: { duration: 600, extendOn: true, threshold: 60, extendBy: 30 },
        wheel: { variant: 'holo', spinSec: 10, text: JSON.parse(JSON.stringify(WHEEL_TEXT_DEFAULTS)) },
        snow: { on: true, density: 40 },
        sound: { volume: 70, bid: true, extend: true, spin: true, win: true, end: true },
        bg: { type: 'none', loop: true, dim: 0, ver: 0 },
        layout: JSON.parse(JSON.stringify(DEFAULT_LAYOUT))
      },
      timer: { state: 'idle', endAt: 0, remaining: 600 },
      view: 'auction',
      spin: null,
      rot: 0,
      result: null,
      rev: 0
    };
  }

  function merge(base, saved) {
    if (Array.isArray(base) || typeof base !== 'object' || base === null) return saved === undefined ? base : saved;
    const out = {};
    for (const k of Object.keys(base)) out[k] = k in (saved || {}) ? merge(base[k], saved[k]) : base[k];
    for (const k of Object.keys(saved || {})) if (!(k in out)) out[k] = saved[k];
    return out;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return defaults();
      return merge(defaults(), JSON.parse(raw));
    } catch (e) { return defaults(); }
  }

  let state = load();
  const listeners = [];

  function save() {
    state.rev = (state.rev || 0) + 1;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn('save failed', e); }
    listeners.forEach((fn) => fn(state, 'local'));
  }

  window.addEventListener('storage', (e) => {
    if (e.key !== KEY) return;
    state = load();
    listeners.forEach((fn) => fn(state, 'remote'));
  });

  function cur(code) { return state.settings.currencies.find((c) => c.code === code) || state.settings.currencies[0]; }
  function baseCur() { return cur(state.settings.baseCur); }
  function toBase(amount, code) {
    const c = cur(code), b = baseCur();
    return amount * (c.rate || 0) / (b.rate || 1);
  }
  function fmtNum(n) {
    const r = Math.abs(n) >= 100 ? Math.round(n) : Math.round(n * 100) / 100;
    return r.toLocaleString('ru-RU').replace(/ /g, ' ');
  }
  function fmtMoney(n, code) {
    const c = code ? cur(code) : baseCur();
    return fmtNum(n) + ' ' + c.label;
  }

  /* суммы по играм в базовой валюте, отсортированы по убыванию */
  function totals() {
    const sums = new Map(state.games.map((g) => [g.id, 0]));
    for (const b of state.bids) if (sums.has(b.gameId)) sums.set(b.gameId, sums.get(b.gameId) + toBase(b.amount, b.currency));
    const list = state.games.map((g) => ({ id: g.id, name: g.name, sum: sums.get(g.id) || 0 }));
    list.sort((a, b) => b.sum - a.sum || a.name.localeCompare(b.name));
    const total = list.reduce((s, g) => s + g.sum, 0);
    list.forEach((g) => { g.pct = total > 0 ? g.sum / total * 100 : 0; });
    return { list, total };
  }

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  window.AuctionStore = {
    get state() { return state; },
    save, onChange: (fn) => listeners.push(fn),
    defaults, DEFAULT_LAYOUT, WHEEL_TEXT_DEFAULTS,
    cur, baseCur, toBase, fmtNum, fmtMoney, totals, uid,
    replace(next) { state = merge(defaults(), next); save(); },
    reload() { state = load(); }
  };
})();

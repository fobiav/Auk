/* Редактор: всё управление аукционом. */
(function () {
  const S = window.AuctionStore;
  const $ = (id) => document.getElementById(id);
  const st = () => S.state;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const BLOCK_NAMES = { title: 'Заголовок', leader: 'Лидер', list: 'Список игр', ticker: 'Лента ставок', timer: 'Таймер', wheel: 'Колесо', legend: 'Шансы', result: 'Итог', model: 'Место для модели' };

  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2200);
  }
  function save() { S.save(); }

  // ---------- превью ----------
  const preview = $('preview');
  const stage = new Stage(preview, { editor: true });
  const fitAll = () => stage.fit();
  new ResizeObserver(fitAll).observe(preview);
  for (const [name, b] of Object.entries(stage.blocks)) {
    const tag = document.createElement('div'); tag.className = 'blk-tag'; tag.textContent = BLOCK_NAMES[name] || name;
    const h = document.createElement('div'); h.className = 'handle'; h.dataset.handle = '1';
    b.append(tag, h);
  }

  // ---------- рендер всего ----------
  function renderAll() {
    stage.update(st());
    renderForms();
    renderGames();
    renderBids();
    renderQuick();
  }
  S.onChange((s, from) => { if (from === 'remote') renderAll(); });

  // ---------- ставки ----------
  function curOptions(sel, value) {
    sel.innerHTML = st().settings.currencies.map((c) => `<option value="${esc(c.code)}">${esc(c.label)} — ${esc(c.name)}</option>`).join('');
    if (value && st().settings.currencies.some((c) => c.code === value)) sel.value = value;
  }

  function findGame(name) {
    const n = name.trim().toLowerCase();
    return st().games.find((g) => g.name.trim().toLowerCase() === n);
  }

  function bidHint() {
    const name = $('bGame').value.trim(), amt = parseFloat($('bAmount').value), code = $('bCur').value;
    const hint = $('bHint');
    hint.classList.remove('warn');
    if (!name) { hint.textContent = ''; return; }
    const isNew = !findGame(name);
    const base = isNaN(amt) ? 0 : S.toBase(amt, code);
    const parts = [];
    if (isNew) parts.push('новая игра');
    if (code !== st().settings.baseCur && !isNaN(amt)) parts.push('≈ ' + S.fmtMoney(base));
    const s = st().settings;
    if (!isNaN(amt) && isNew && s.minNewGame > 0 && base < s.minNewGame) { hint.classList.add('warn'); parts.push('меньше минимума для новой игры (' + S.fmtMoney(s.minNewGame) + ')'); }
    else if (!isNaN(amt) && s.minBid > 0 && base < s.minBid) { hint.classList.add('warn'); parts.push('меньше минимальной ставки (' + S.fmtMoney(s.minBid) + ')'); }
    hint.textContent = parts.join(' · ');
  }
  ['bGame', 'bAmount', 'bCur'].forEach((id) => $(id).addEventListener('input', bidHint));

  $('bidForm').addEventListener('submit', (e) => {
    e.preventDefault();
    Sound.unlock();
    const name = $('bGame').value.trim(), amt = parseFloat(String($('bAmount').value).replace(',', '.')), code = $('bCur').value;
    const nick = $('bNick').value.trim();
    if (!name) { toast('Впиши игру'); $('bGame').focus(); return; }
    if (!(amt > 0)) { toast('Впиши сумму'); $('bAmount').focus(); return; }
    const s = st(), base = S.toBase(amt, code);
    let g = findGame(name);
    if (!g && s.settings.minNewGame > 0 && base < s.settings.minNewGame) { toast('Для новой игры нужно от ' + S.fmtMoney(s.settings.minNewGame)); return; }
    if (s.settings.minBid > 0 && base < s.settings.minBid) { toast('Минимальная ставка — ' + S.fmtMoney(s.settings.minBid)); return; }
    if (!g) { g = { id: S.uid(), name }; s.games.push(g); }
    s.bids.push({ id: S.uid(), gameId: g.id, amount: amt, currency: code, nick, ts: Date.now() });
    let extended = false;
    const t = s.timer, ts = s.settings.timer;
    if (t.state === 'running' && ts.extendOn && t.endAt - Date.now() <= ts.threshold * 1000) { t.endAt += ts.extendBy * 1000; extended = true; }
    save();
    renderAll();
    Sound.bid();
    if (extended) setTimeout(() => Sound.extend(), 350);
    toast(`${nick || 'аноним'}: ${S.fmtMoney(amt, code)} → ${g.name}${extended ? ' · +' + ts.extendBy + ' сек' : ''}`);
    $('bGame').value = ''; $('bAmount').value = ''; $('bNick').value = ''; $('bHint').textContent = '';
    $('bGame').focus();
  });

  function renderGames() {
    const { list } = S.totals();
    $('gamesList').innerHTML = st().games.map((g) => `<option value="${esc(g.name)}">`).join('');
    const box = $('gamesBox');
    if (!list.length) { box.innerHTML = '<div class="empty">игр пока нет — добавь первую ставку</div>'; return; }
    box.innerHTML = list.map((g) => `<div class="g-row"><input value="${esc(g.name)}" data-rename="${g.id}" aria-label="Название игры"><span class="sum">${esc(S.fmtMoney(g.sum))}</span><span class="pct">${g.pct.toFixed(1).replace('.', ',')}%</span><button class="x" data-delgame="${g.id}" aria-label="Удалить игру ${esc(g.name)}" title="Удалить игру и её ставки">×</button></div>`).join('');
  }
  $('gamesBox').addEventListener('change', (e) => {
    const id = e.target.dataset.rename; if (!id) return;
    const g = st().games.find((x) => x.id === id), v = e.target.value.trim();
    if (g && v) { g.name = v; save(); renderAll(); }
  });
  $('gamesBox').addEventListener('click', (e) => {
    const id = e.target.dataset.delgame; if (!id) return;
    const g = st().games.find((x) => x.id === id);
    if (!g || !confirm(`Удалить «${g.name}» и все ставки на неё?`)) return;
    const s = st();
    s.games = s.games.filter((x) => x.id !== id);
    s.bids = s.bids.filter((b) => b.gameId !== id);
    if (s.result === id) s.result = null;
    save(); renderAll();
  });

  function renderBids() {
    const s = st(), box = $('bidsBox');
    const bids = s.bids.slice(-60).reverse();
    if (!bids.length) { box.innerHTML = '<div class="empty">ставок пока нет</div>'; return; }
    box.innerHTML = bids.map((b) => {
      const g = s.games.find((x) => x.id === b.gameId);
      return `<div class="b-row"><span class="who"><b>${esc(b.nick || 'аноним')}</b> → ${esc(g ? g.name : '—')}</span><span class="amt">${esc(S.fmtMoney(b.amount, b.currency))}</span><button class="x" data-delbid="${b.id}" aria-label="Удалить ставку" title="Удалить ставку">×</button></div>`;
    }).join('');
  }
  $('bidsBox').addEventListener('click', (e) => {
    const id = e.target.dataset.delbid; if (!id) return;
    const s = st();
    s.bids = s.bids.filter((b) => b.id !== id);
    save(); renderAll(); toast('Ставка удалена');
  });

  // ---------- таймер ----------
  function timerMs() { return StageUtil.remaining(st()); }
  function renderQuick() {
    const s = st(), t = s.timer;
    $('qDigits').textContent = StageUtil.fmtTime(timerMs());
    $('qState').textContent = { idle: 'не запущен', running: 'идёт', paused: 'пауза', ended: 'время вышло' }[t.state];
    $('tStart').textContent = t.state === 'paused' ? 'Продолжить' : (t.state === 'ended' ? 'Заново' : 'Старт');
    $('tStart').disabled = t.state === 'running';
    $('tPause').disabled = t.state !== 'running';
    const spinning = s.spin && Date.now() < s.spin.start + s.spin.dur;
    const hasBids = S.totals().list.some((g) => g.sum > 0);
    $('spinBtn').disabled = spinning || !hasBids;
    $('spinBtn').textContent = spinning ? 'Крутится…' : 'Крутить колесо';
    const win = s.result && s.games.find((g) => g.id === s.result);
    $('qResult').textContent = win ? 'Победила: ' + win.name : (hasBids ? (s.view === 'wheel' ? '' : 'при запуске колесо само появится у зрителей') : 'нужна хотя бы одна ставка');
    $('viewAuction').classList.toggle('on', s.view !== 'wheel');
    $('viewWheel').classList.toggle('on', s.view === 'wheel');
  }
  $('tStart').addEventListener('click', () => {
    Sound.unlock();
    const s = st(), t = s.timer;
    const ms = t.state === 'paused' ? t.remaining * 1000 : s.settings.timer.duration * 1000;
    t.state = 'running'; t.endAt = Date.now() + ms; save(); renderAll();
  });
  $('tPause').addEventListener('click', () => {
    const t = st().timer; if (t.state !== 'running') return;
    t.remaining = Math.max(0, (t.endAt - Date.now()) / 1000); t.state = 'paused'; save(); renderAll();
  });
  function shift(sec) {
    const t = st().timer;
    if (t.state === 'running') t.endAt = Math.max(Date.now() + 1000, t.endAt + sec * 1000);
    else if (t.state === 'ended') { t.state = 'paused'; t.remaining = Math.max(0, sec); }
    else t.remaining = Math.max(0, t.remaining + sec);
    save(); renderAll();
  }
  $('tPlus').addEventListener('click', () => shift(60));
  $('tMinus').addEventListener('click', () => shift(-60));
  $('tReset').addEventListener('click', () => {
    const s = st(); s.timer = { state: 'idle', endAt: 0, remaining: s.settings.timer.duration }; save(); renderAll();
  });

  // ---------- колесо ----------
  function setView(v) { st().view = v; save(); renderAll(); }
  $('viewAuction').addEventListener('click', () => setView('auction'));
  $('viewWheel').addEventListener('click', () => setView('wheel'));

  $('spinBtn').addEventListener('click', () => {
    Sound.unlock();
    const s = st();
    const segs = Wheels.layout(S.totals().list.filter((g) => g.sum > 0));
    if (!segs.length) return;
    const total = segs.reduce((a, g) => a + g.sum, 0);
    let r = Math.random() * total, win = segs[segs.length - 1];
    for (const g of segs) { if (r < g.sum) { win = g; break; } r -= g.sum; }
    const off = (Math.random() - 0.5) * 0.7;
    const target = Wheels.targetAngle(win, off);
    const from = ((s.rot || 0) % 360 + 360) % 360;
    const dur = Math.max(3, s.settings.wheel.spinSec || 10) * 1000;
    const turns = Math.max(4, Math.round(dur / 1500));
    const to = from + turns * 360 + ((target - from + 360) % 360);
    s.view = 'wheel';
    s.result = null;
    s.rot = from;
    s.spin = { start: Date.now() + 300, dur, from, to, winner: win.id, segs: segs.map((g) => g.a0) };
    save(); renderAll();
  });

  function finishSpin() {
    const s = st(); if (!s.spin) return;
    s.rot = s.spin.to % 360;
    s.result = s.spin.winner;
    s.spin = null;
    save(); renderAll();
  }

  // тиканье и окончание вращения, окончание таймера
  let lastSector = null, lastTick = 0;
  function engine() {
    requestAnimationFrame(engine);
    const s = st(), now = Date.now();
    if (s.spin) {
      if (now >= s.spin.start + s.spin.dur) { finishSpin(); Sound.win(); lastSector = null; }
      else if (now >= s.spin.start) {
        const rot = StageUtil.spinRot(s, now);
        const ptr = ((360 - rot % 360) % 360 + 360) % 360;
        const bounds = (s.spin.segs || []).map((a) => ((a + 90) % 360 + 360) % 360).sort((a, b) => a - b);
        let idx = 0; for (let i = 0; i < bounds.length; i++) if (ptr >= bounds[i]) idx = i;
        if (lastSector !== null && idx !== lastSector && now - lastTick > 35) { Sound.tick(); lastTick = now; }
        lastSector = idx;
      }
    }
    if (s.timer.state === 'running' && now >= s.timer.endAt) {
      s.timer.state = 'ended'; s.timer.remaining = 0; save(); renderAll(); Sound.end();
    }
    if (!engine.q || now - engine.q > 250) { engine.q = now; renderQuick(); }
  }

  // ---------- формы настроек ----------
  function bindNum(id, get, set) {
    $(id).addEventListener('change', () => { const v = parseFloat(String($(id).value).replace(',', '.')); if (!isNaN(v)) { set(v); save(); renderAll(); } });
    return () => { if (document.activeElement !== $(id)) $(id).value = get(); };
  }
  function bindChk(id, get, set) {
    $(id).addEventListener('change', () => { set($(id).checked); save(); renderAll(); });
    return () => { $(id).checked = !!get(); };
  }
  function bindRange(id, outId, get, set, fmt) {
    $(id).addEventListener('input', () => { set(+$(id).value); $(outId).textContent = (fmt || String)(+$(id).value); save(); stage.update(st()); });
    return () => { $(id).value = get(); $(outId).textContent = (fmt || String)(get()); };
  }
  function bindText(id, get, set) {
    $(id).addEventListener('input', () => { set($(id).value); save(); stage.update(st()); });
    return () => { if (document.activeElement !== $(id)) $(id).value = get(); };
  }
  const T = () => st().settings.timer;
  const W = () => st().settings.wheel;
  const WT = () => { const w = W(); w.text[w.variant] = Object.assign({}, S.WHEEL_TEXT_DEFAULTS[w.variant], w.text[w.variant] || {}); return w.text[w.variant]; };
  const refreshers = [
    bindNum('sDur', () => T().duration / 60, (v) => { T().duration = Math.max(30, Math.round(v * 60)); if (st().timer.state === 'idle') st().timer.remaining = T().duration; }),
    bindChk('sExt', () => T().extendOn, (v) => { T().extendOn = v; }),
    bindNum('sThr', () => T().threshold, (v) => { T().threshold = Math.max(1, v); }),
    bindNum('sBy', () => T().extendBy, (v) => { T().extendBy = Math.max(1, v); }),
    bindNum('sMinNew', () => st().settings.minNewGame, (v) => { st().settings.minNewGame = Math.max(0, v); }),
    bindNum('sMin', () => st().settings.minBid, (v) => { st().settings.minBid = Math.max(0, v); }),
    bindNum('wSec', () => W().spinSec, (v) => { W().spinSec = Math.min(40, Math.max(3, v)); }),
    bindChk('wOutline', () => WT().outline, (v) => { WT().outline = v; }),
    bindRange('wSize', 'wSizeV', () => WT().size, (v) => { WT().size = v; }),
    bindText('dTitle', () => st().title, (v) => { st().title = v; }),
    bindText('dSub', () => st().subtitle, (v) => { st().subtitle = v; }),
    bindText('tNote', () => st().timerNote || '', (v) => { st().timerNote = v; }),
    bindChk('bgLoop', () => st().settings.bg.loop, (v) => { st().settings.bg.loop = v; }),
    bindRange('bgDim', 'bgDimV', () => st().settings.bg.dim, (v) => { st().settings.bg.dim = v; }, (v) => v + '%'),
    bindChk('snowOn', () => st().settings.snow.on, (v) => { st().settings.snow.on = v; }),
    bindRange('snowDen', 'snowDenV', () => st().settings.snow.density, (v) => { st().settings.snow.density = v; }),
    bindRange('sVol', 'sVolV', () => st().settings.sound.volume, (v) => { st().settings.sound.volume = v; }, (v) => v + '%')
  ];
  document.querySelectorAll('.align-seg [data-align]').forEach((b) => b.addEventListener('click', () => { st().timerNoteAlign = b.dataset.align; save(); renderAll(); }));
  document.querySelectorAll('[data-snd]').forEach((c) => c.addEventListener('change', () => { st().settings.sound[c.dataset.snd] = c.checked; save(); }));
  $('sTest').addEventListener('click', () => { Sound.unlock(); Sound.win(); });

  // вид колеса
  $('wVar').innerHTML = Wheels.list.map((w) => `<option value="${w.id}">${w.name}</option>`).join('');
  $('wVar').addEventListener('change', () => { W().variant = $('wVar').value; save(); renderAll(); });

  // цвет текста в колесе
  const SW = [['#2A2F6E', 'Тёмно-синий'], ['#545CB4', 'Синий'], ['#7E96D4', 'Голубой'], ['#FFFFFF', 'Белый']];
  function renderSwatches() {
    const c = (WT().color || '').toUpperCase();
    $('wColors').innerHTML = SW.map(([hex, n]) => `<button type="button" data-col="${hex}" aria-label="${n}" title="${n}" style="background:${hex}" class="${c === hex ? 'on' : ''}"></button>`).join('') +
      `<input type="color" id="wColorPick" value="${/^#[0-9A-F]{6}$/.test(c) ? c.toLowerCase() : '#2a2f6e'}" aria-label="Другой цвет" title="Другой цвет">`;
  }
  $('wColors').addEventListener('click', (e) => { const h = e.target.dataset.col; if (!h) return; WT().color = h; save(); renderAll(); });
  $('wColors').addEventListener('input', (e) => { if (e.target.id !== 'wColorPick') return; WT().color = e.target.value.toUpperCase(); save(); stage.update(st()); });
  $('wColors').addEventListener('change', (e) => { if (e.target.id === 'wColorPick') renderSwatches(); });

  $('resultClear').addEventListener('click', () => { st().result = null; save(); renderAll(); });

  // валюты
  function renderCurrencies() {
    const s = st().settings, base = S.baseCur();
    curOptions($('sBase'), s.baseCur);
    curOptions($('bCur'), $('bCur').value || s.baseCur);
    $('curBox').innerHTML = s.currencies.map((c) => {
      const isBase = c.code === s.baseCur;
      const val = +(c.rate / base.rate).toPrecision(6);
      return `<div class="cur-row"><input value="${esc(c.label)}" data-cur="${esc(c.code)}" data-f="label" aria-label="Значок валюты"><input value="${esc(c.name)}" data-cur="${esc(c.code)}" data-f="name" aria-label="Название валюты"><span class="eq">=</span>` +
        (isBase ? `<span>1 ${esc(base.label)} (основная)</span><span></span>` :
          `<input type="number" step="any" min="0" value="${val}" data-cur="${esc(c.code)}" data-f="rate" aria-label="Курс к основной валюте" title="Сколько основной валюты стоит 1 ${esc(c.label)}"><button class="x" data-delcur="${esc(c.code)}" aria-label="Удалить валюту ${esc(c.name)}">×</button>`) + '</div>';
    }).join('') + `<div class="hint">курс: сколько ${esc(base.label)} стоит одна единица валюты. Баллы канала: 1 балл = 0,01 ${esc(base.label)} значит 1000 баллов = 10 ${esc(base.label)}</div>`;
  }
  $('curBox').addEventListener('change', (e) => {
    const code = e.target.dataset.cur, f = e.target.dataset.f; if (!code) return;
    const c = st().settings.currencies.find((x) => x.code === code); if (!c) return;
    if (f === 'rate') { const v = parseFloat(e.target.value); if (v >= 0) c.rate = v * S.baseCur().rate; }
    else if (e.target.value.trim()) c[f] = e.target.value.trim();
    save(); renderAll();
  });
  $('curBox').addEventListener('click', (e) => {
    const code = e.target.dataset.delcur; if (!code) return;
    const s = st();
    if (s.bids.some((b) => b.currency === code)) { toast('В этой валюте уже есть ставки — сначала удали их'); return; }
    s.settings.currencies = s.settings.currencies.filter((c) => c.code !== code);
    save(); renderAll();
  });
  $('curAdd').addEventListener('click', () => {
    const s = st();
    s.settings.currencies.push({ code: 'C' + S.uid(), label: '¤', name: 'Новая валюта', rate: S.baseCur().rate });
    save(); renderAll();
  });
  $('sBase').addEventListener('change', () => { st().settings.baseCur = $('sBase').value; save(); renderAll(); });

  // фон
  $('bgFile').addEventListener('change', async () => {
    const f = $('bgFile').files[0]; if (!f) return;
    const isVideo = f.type.startsWith('video/');
    try {
      await BgStore.put(f);
      const bg = st().settings.bg; bg.type = isVideo ? 'video' : 'image'; bg.ver = (bg.ver || 0) + 1; bg.name = f.name;
      save(); renderAll(); toast('Фон загружен');
    } catch (err) { toast('Не получилось сохранить файл: ' + (err && err.message || err)); }
    $('bgFile').value = '';
  });
  $('bgClear').addEventListener('click', async () => {
    await BgStore.clear().catch(() => {});
    const bg = st().settings.bg; bg.type = 'none'; bg.ver = (bg.ver || 0) + 1; bg.name = '';
    save(); renderAll();
  });

  function renderForms() {
    refreshers.forEach((fn) => fn());
    const s = st();
    $('wVar').value = s.settings.wheel.variant;
    renderSwatches();
    renderCurrencies();
    document.querySelectorAll('[data-snd]').forEach((c) => { c.checked = !!s.settings.sound[c.dataset.snd]; });
    document.querySelectorAll('.align-seg [data-align]').forEach((b) => { const on = (s.timerNoteAlign || 'left') === b.dataset.align; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    const bg = s.settings.bg;
    $('bgInfo').textContent = bg.type === 'none' ? 'сейчас фон по брендбуку' : (bg.type === 'video' ? 'видео: ' : 'картинка: ') + (bg.name || '');
  }

  // ---------- данные ----------
  $('newAuction').addEventListener('click', () => {
    if (!confirm('Начать новый аукцион? Игры и ставки удалятся, настройки останутся.')) return;
    const s = st();
    s.games = []; s.bids = []; s.result = null; s.spin = null; s.view = 'auction';
    s.timer = { state: 'idle', endAt: 0, remaining: s.settings.timer.duration };
    save(); renderAll(); toast('Новый аукцион');
  });
  $('exportBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(st(), null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'auction-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('importFile').addEventListener('change', async () => {
    const f = $('importFile').files[0]; if (!f) return;
    try { const data = JSON.parse(await f.text()); S.replace(data); renderAll(); toast('Копия загружена'); }
    catch (e) { toast('Это не похоже на резервную копию аукциона'); }
    $('importFile').value = '';
  });
  $('resetAll').addEventListener('click', () => {
    if (!confirm('Сбросить ВСЁ: игры, ставки, валюты, расстановку и оформление?')) return;
    S.replace(S.defaults()); renderAll();
  });

  // ---------- окно презентации ----------
  $('openPresent').addEventListener('click', () => {
    window.open('present.html', 'suna-auction-present', 'popup=yes,width=1280,height=720');
  });

  // ---------- расстановка ----------
  let layoutOn = false;
  $('layoutBtn').addEventListener('click', () => {
    layoutOn = !layoutOn;
    stage.root.classList.toggle('layout-on', layoutOn);
    $('layoutBtn').textContent = 'Расстановка: ' + (layoutOn ? 'вкл' : 'выкл');
    $('layoutBar').hidden = !layoutOn;
    markOverlaps();
  });
  $('layoutReset').addEventListener('click', () => {
    const v = st().view === 'wheel' ? 'wheel' : 'auction';
    st().settings.layout[v] = JSON.parse(JSON.stringify(S.DEFAULT_LAYOUT[v]));
    st().settings.layout.model = JSON.parse(JSON.stringify(S.DEFAULT_LAYOUT.model));
    save(); renderAll(); markOverlaps();
  });

  function boxOf(name) {
    const L = st().settings.layout;
    return name === 'model' ? L.model : L[st().view === 'wheel' ? 'wheel' : 'auction'][name];
  }
  function markOverlaps() {
    const m = st().settings.layout.model;
    for (const [name, b] of Object.entries(stage.blocks)) {
      if (name === 'model') continue;
      const r = boxOf(name);
      const hit = r && r.x < m.x + m.w && r.x + r.w > m.x && r.y < m.y + m.h && r.y + r.h > m.y;
      b.classList.toggle('overlap', !!hit && layoutOn);
    }
  }

  let drag = null;
  stage.root.addEventListener('pointerdown', (e) => {
    if (!layoutOn) return;
    const blk = e.target.closest('[data-block]'); if (!blk) return;
    e.preventDefault();
    const name = blk.dataset.block, box = boxOf(name); if (!box) return;
    document.querySelectorAll('.blk.sel').forEach((b) => b.classList.remove('sel'));
    blk.classList.add('sel');
    drag = { name, blk, mode: e.target.dataset.handle ? 'resize' : 'move', sx: e.clientX, sy: e.clientY, start: { ...box } };
    stage.root.setPointerCapture(e.pointerId);
  });
  stage.root.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const k = stage.scale || 1, snap = $('snap').checked ? 10 : 1;
    const dx = (e.clientX - drag.sx) / k, dy = (e.clientY - drag.sy) / k;
    const box = boxOf(drag.name), s0 = drag.start, rnd = (v) => Math.round(v / snap) * snap;
    if (drag.mode === 'move') {
      box.x = Math.min(1920 - 40, Math.max(-box.w + 40, rnd(s0.x + dx)));
      box.y = Math.min(1080 - 40, Math.max(-box.h + 40, rnd(s0.y + dy)));
    } else {
      box.w = Math.max(120, rnd(s0.w + dx));
      box.h = Math.max(60, rnd(s0.h + dy));
    }
    stage.update(st());
    markOverlaps();
  });
  const endDrag = () => { if (!drag) return; drag = null; save(); renderAll(); markOverlaps(); };
  stage.root.addEventListener('pointerup', endDrag);
  stage.root.addEventListener('pointercancel', endDrag);

  // ---------- старт ----------
  (function init() {
    const s = st();
    if (s.spin && Date.now() >= s.spin.start + s.spin.dur) finishSpin();
    if (s.timer.state === 'idle') s.timer.remaining = s.settings.timer.duration;
    curOptions($('bCur'), s.settings.baseCur);
    fitAll(); renderAll();
    document.fonts && document.fonts.ready.then(() => stage.update(st()));
    requestAnimationFrame(engine);
  })();
})();

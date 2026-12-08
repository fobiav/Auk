/* Сцена 1920×1080: то, что видят зрители. Используется и в окне презентации, и как превью в редакторе. */
(function () {
  const S = window.AuctionStore;
  const W = 1920, H = 1080;
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z"/></svg>';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  function fmtTime(ms) {
    const t = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(t / 60), s = t % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function remaining(st) {
    const t = st.timer;
    if (t.state === 'running') return Math.max(0, t.endAt - Date.now());
    if (t.state === 'ended') return 0;
    return t.remaining * 1000;
  }

  function ease(t) { return 1 - Math.pow(1 - t, 4); }
  function spinRot(st, now) {
    const sp = st.spin;
    if (!sp) return st.rot || 0;
    const t = Math.min(1, Math.max(0, (now - sp.start) / sp.dur));
    return sp.from + (sp.to - sp.from) * ease(t);
  }

  class Stage {
    constructor(host, opts) {
      this.opts = opts || {};
      this.host = host;
      this.root = el('div', 'stage' + (this.opts.editor ? ' stage-editor' : ''));
      this.root.style.width = W + 'px';
      this.root.style.height = H + 'px';
      host.appendChild(this.root);

      this.bg = el('div', 'st-bg');
      this.bgMedia = el('div', 'st-bg-media');
      this.bgDim = el('div', 'st-bg-dim');
      this.decor = el('div', 'st-decor', `
        <div class="dline"></div><div class="dcircle c1"></div><div class="dcircle c2"></div>
        <svg class="dclouds" viewBox="0 0 1920 260" preserveAspectRatio="none" aria-hidden="true"><path d="M0 200C120 140 220 170 300 190C360 120 500 110 560 180C640 150 720 170 790 200C860 130 1000 120 1070 180C1150 110 1300 100 1380 165C1460 120 1600 115 1680 175C1770 140 1870 150 1920 180L1920 260L0 260Z"/></svg>
        <span class="dstar s1">${STAR}</span><span class="dstar s2 outline">${STAR}</span>`);
      this.snow = el('div', 'st-snow');
      this.bg.append(this.bgMedia, this.decor, this.bgDim);
      this.root.append(this.bg, this.snow);

      this.blocks = {};
      const mk = (name, cls) => { const b = el('div', 'blk ' + cls); b.dataset.block = name; this.root.appendChild(b); this.blocks[name] = b; return b; };

      // заголовок (общий для двух видов)
      const title = mk('title', 'b-title');
      this.titleH = el('h1', 'title-main'); this.titleSub = el('div', 'title-sub');
      title.append(this.titleH, this.titleSub);

      // лидер
      const leader = mk('leader', 'b-leader');
      leader.innerHTML = `<span class="lead-star">${STAR}</span><div class="lead-name"></div><div class="lead-nums"><div class="lead-sum"></div><div class="lead-pct"></div></div>`;
      this.leadName = leader.querySelector('.lead-name');
      this.leadSum = leader.querySelector('.lead-sum');
      this.leadPct = leader.querySelector('.lead-pct');

      // список игр
      const list = mk('list', 'b-list');
      list.innerHTML = '<div class="list-head"><div>№</div><div>игра</div><div>доля</div><div class="r">сумма</div><div class="r">шанс</div></div><div class="list-body"></div><div class="list-more"></div>';
      this.listBody = list.querySelector('.list-body');
      this.listMore = list.querySelector('.list-more');
      this.rows = new Map();

      // лента ставок
      const ticker = mk('ticker', 'b-ticker');
      ticker.innerHTML = '<div class="tick-head"><span>последние ставки</span><i></i></div><div class="tick-body"></div>';
      this.tickBody = ticker.querySelector('.tick-body');
      this.tickSeen = new Set();
      this.tickFirst = true;

      // таймер
      const timer = mk('timer', 'b-timer');
      timer.innerHTML = `<div class="tm-label">до конца аукциона</div><div class="tm-digits">00:00</div><div class="tm-note"></div>`;
      this.tmLabel = timer.querySelector('.tm-label');
      this.tmDigits = timer.querySelector('.tm-digits');
      this.tmNote = timer.querySelector('.tm-note');

      // колесо
      const wheel = mk('wheel', 'b-wheel');
      this.wheelBox = el('div', 'wheel-box');
      wheel.appendChild(this.wheelBox);
      this.wheelKey = '';
      this.rotor = null;

      const legend = mk('legend', 'b-legend');
      legend.innerHTML = '<div class="lg-head">шансы</div><div class="lg-body"></div>';
      this.legendBody = legend.querySelector('.lg-body');

      const result = mk('result', 'b-result');
      result.innerHTML = '<div class="rs-label"></div><div class="rs-name"></div>';
      this.rsLabel = result.querySelector('.rs-label');
      this.rsName = result.querySelector('.rs-name');

      // зона модели (видна только в редакторе)
      this.model = el('div', 'blk b-model', '<div><b>место для модели</b><span>зрители этого не видят</span></div>');
      this.model.dataset.block = 'model';
      this.root.appendChild(this.model);
      this.blocks.model = this.model;

      this.lastBidId = null;
      this.lastLeader = null;
      this.snowKey = '';
      this.bgVer = -1;
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }

    fit() {
      if (!this.host) return;
      const r = this.host.getBoundingClientRect();
      const k = Math.min(r.width / W, r.height / H);
      this.scale = k;
      this.root.style.transform = `translate(${(r.width - W * k) / 2}px, ${(r.height - H * k) / 2}px) scale(${k})`;
    }

    async updateBg(st) {
      const bg = st.settings.bg;
      this.bgDim.style.background = `rgba(20, 22, 60, ${(bg.dim || 0) / 100})`;
      this.decor.style.display = bg.type === 'none' ? '' : 'none';
      const key = bg.type + ':' + bg.ver;
      const vid = this.bgMedia.querySelector('video');
      if (vid) vid.loop = !!bg.loop;
      if (key === this.bgVer) return;
      this.bgVer = key;
      if (this.bgUrl) { URL.revokeObjectURL(this.bgUrl); this.bgUrl = null; }
      this.bgMedia.innerHTML = '';
      if (bg.type === 'none') return;
      const blob = await window.BgStore.get().catch(() => null);
      if (!blob) return;
      this.bgUrl = URL.createObjectURL(blob);
      if (bg.type === 'video') {
        const v = document.createElement('video');
        v.src = this.bgUrl; v.muted = true; v.autoplay = true; v.loop = !!bg.loop; v.playsInline = true;
        v.addEventListener('ended', () => { if (!v.loop) { /* остаётся последний кадр */ } });
        this.bgMedia.appendChild(v);
        v.play().catch(() => {});
      } else {
        const i = document.createElement('img');
        i.src = this.bgUrl; i.alt = '';
        this.bgMedia.appendChild(i);
      }
    }

    updateSnow(st) {
      const sn = st.settings.snow;
      const key = sn.on ? String(sn.density) : 'off';
      if (key === this.snowKey) return;
      this.snowKey = key;
      this.snow.innerHTML = '';
      if (!sn.on) return;
      for (let k = 0; k < sn.density; k++) {
        const f = el('i');
        const size = 3 + (k * 7) % 6;
        f.style.left = ((k * 53 + 17) % W) + 'px';
        f.style.width = f.style.height = size + 'px';
        f.style.opacity = (0.45 + ((k * 3) % 5) / 10).toFixed(2);
        f.style.animationDuration = (12 + (k * 7) % 10) + 's';
        f.style.animationDelay = (-((k * 0.83) % 20)).toFixed(1) + 's';
        this.snow.appendChild(f);
      }
    }

    place(st) {
      const L = st.settings.layout;
      const view = st.view === 'wheel' ? 'wheel' : 'auction';
      const show = { auction: ['title', 'leader', 'list', 'ticker', 'timer'], wheel: ['title', 'wheel', 'legend', 'result'] }[view];
      for (const [name, b] of Object.entries(this.blocks)) {
        if (name === 'model') continue;
        const box = L[view][name];
        const on = show.includes(name) && box;
        b.style.display = on ? '' : 'none';
        if (on) Object.assign(b.style, { left: box.x + 'px', top: box.y + 'px', width: box.w + 'px', height: box.h + 'px' });
      }
      const m = L.model;
      Object.assign(this.model.style, { left: m.x + 'px', top: m.y + 'px', width: m.w + 'px', height: m.h + 'px' });
      this.view = view;
    }

    fitText(node, maxPx, minPx) {
      let size = maxPx;
      node.style.fontSize = size + 'px';
      const parentW = node.parentElement.clientWidth || node.clientWidth;
      let guard = 40;
      while (guard-- > 0 && size > minPx && (node.scrollWidth > parentW + 1 || node.scrollHeight > node.clientHeight + 2)) {
        size = Math.max(minPx, size - Math.max(1, size * 0.06));
        node.style.fontSize = size + 'px';
      }
    }

    update(st) {
      this.st = st;
      this.place(st);
      this.updateBg(st);
      this.updateSnow(st);
      const L = st.settings.layout[this.view];
      const { list, total } = S.totals();
      const withBids = list.filter((g) => g.sum > 0);

      // заголовок
      this.titleH.textContent = st.title || '';
      this.titleSub.textContent = st.view === 'wheel' ? 'wheel of fortune' : (st.subtitle || '');
      const th = L.title.h;
      this.titleH.style.height = Math.round(th * 0.62) + 'px';
      this.fitText(this.titleH, Math.round(th * 0.52), 24);
      this.titleSub.style.fontSize = Math.round(th * 0.46) + 'px';

      if (this.view === 'auction') {
        // лидер
        const lead = withBids[0];
        const lb = this.blocks.leader;
        if (lead) {
          if (this.lastLeader !== lead.id) {
            if (this.lastLeader !== null) { lb.classList.remove('swap'); void lb.offsetWidth; lb.classList.add('swap'); }
            this.lastLeader = lead.id;
          }
          this.leadName.textContent = lead.name.toUpperCase();
          this.leadSum.textContent = S.fmtMoney(lead.sum);
          this.leadPct.textContent = 'шанс ' + lead.pct.toFixed(1).replace('.', ',') + '%';
        } else {
          this.lastLeader = null;
          this.leadName.textContent = 'СТАВОК ПОКА НЕТ';
          this.leadSum.textContent = '';
          this.leadPct.textContent = '';
        }
        const lh = L.leader.h;
        this.leadName.style.height = lh * 0.7 + 'px';
        this.fitText(this.leadName, Math.round(lh * 0.42), 18);
        this.leadSum.style.fontSize = Math.round(lh * 0.36) + 'px';
        this.leadPct.style.fontSize = Math.round(lh * 0.19) + 'px';

        this.renderList(st, list, L.list);
        this.renderTicker(st, L.ticker);
      } else {
        this.renderWheel(st, withBids, L.wheel);
        this.renderLegend(withBids, L.legend);
        this.renderResult(st, L.result);
      }
      this.renderTimer(st, L.timer);
    }

    renderList(st, list, box) {
      const n = list.length;
      const head = 46;
      const avail = box.h - head - 24;
      let rowH = n ? Math.min(64, Math.max(40, Math.floor(avail / n))) : 56;
      const fit = Math.max(1, Math.floor(avail / rowH));
      const shown = list.slice(0, fit);
      const maxSum = list.length ? Math.max(1, list[0].sum) : 1;
      const font = Math.round(rowH * 0.5);
      this.listBody.style.height = (Math.min(n, fit) * rowH) + 'px';
      const seen = new Set();
      shown.forEach((g, i) => {
        seen.add(g.id);
        let r = this.rows.get(g.id);
        if (!r) {
          r = el('div', 'row', '<div class="r-n"></div><div class="r-name"></div><div class="r-bar"><i></i></div><div class="r-sum r"></div><div class="r-pct r"></div>');
          r.style.top = (i * rowH) + 'px';
          r.classList.add('enter');
          this.listBody.appendChild(r);
          this.rows.set(g.id, r);
          requestAnimationFrame(() => r.classList.remove('enter'));
        }
        r.style.top = (i * rowH) + 'px';
        r.style.height = rowH + 'px';
        r.style.fontSize = font + 'px';
        r.querySelector('.r-n').textContent = i + 1;
        r.querySelector('.r-name').textContent = g.name;
        r.querySelector('.r-bar i').style.width = (g.sum / maxSum * 100).toFixed(1) + '%';
        r.querySelector('.r-sum').textContent = S.fmtMoney(g.sum);
        r.querySelector('.r-pct').textContent = g.pct.toFixed(1).replace('.', ',') + '%';
      });
      for (const [id, r] of this.rows) if (!seen.has(id)) { r.remove(); this.rows.delete(id); }
      this.listMore.textContent = n > fit ? '+ ещё ' + (n - fit) : '';

      // подсветка строки с новой ставкой
      const last = st.bids[st.bids.length - 1];
      if (last && last.id !== this.lastBidId) {
        if (this.lastBidId !== null) {
          const r = this.rows.get(last.gameId);
          if (r) { r.classList.remove('glow'); void r.offsetWidth; r.classList.add('glow'); }
        }
        this.lastBidId = last.id;
      } else if (!last) this.lastBidId = null;
    }

    renderTicker(st, box) {
      const itemH = 52;
      const fit = Math.max(1, Math.floor((box.h - 64) / itemH));
      const bids = st.bids.slice(-fit).reverse();
      const html = [];
      this.tickBody.innerHTML = '';
      bids.forEach((b, i) => {
        const g = st.games.find((x) => x.id === b.gameId);
        const it = el('div', 'tick', `<span class="nick">${esc(b.nick || 'аноним')}</span><span>поставил(а)</span><span class="amt">${esc(S.fmtMoney(b.amount, b.currency))}</span><span>на</span><b>${esc(g ? g.name : '—')}</b>`);
        if (!this.tickSeen.has(b.id) && !this.tickFirst && i === 0) it.classList.add('new');
        this.tickBody.appendChild(it);
      });
      st.bids.forEach((b) => this.tickSeen.add(b.id));
      this.tickFirst = false;
    }

    renderTimer(st, box) {
      const t = st.timer;
      const lab = { idle: 'аукцион скоро начнётся', running: 'до конца аукциона', paused: 'таймер на паузе', ended: 'аукцион окончен' }[t.state];
      this.tmLabel.textContent = lab;
      const ts = st.settings.timer;
      const custom = (st.timerNote || '').trim();
      const note = custom || (ts.extendOn ? `ставка в последние ${ts.threshold} сек = +${ts.extendBy} сек` : '');
      const lines = note.split('\n').map((l) => l.trim()).filter(Boolean);
      this.tmNote.innerHTML = lines.map((l) => `<div class="tm-line"><span style="flex:none;display:block;width:0.65em;height:0.65em;margin-top:0.28em">${STAR.replace('<svg ', '<svg width="100%" height="100%" ')}</span><b>${esc(l)}</b></div>`).join('');
      this.tmNote.style.display = lines.length ? '' : 'none';
      this.tmNote.dataset.align = ['left', 'center', 'right', 'justify'].includes(st.timerNoteAlign) ? st.timerNoteAlign : 'left';
      if (box) {
        let dig = Math.round(Math.min(box.h * 0.52, box.w * 0.27)), lab = Math.round(box.h * 0.2), ns = 24;
        const tb = this.blocks.timer;
        const apply = () => { this.tmDigits.style.fontSize = dig + 'px'; this.tmLabel.style.fontSize = lab + 'px'; this.tmNote.style.fontSize = ns + 'px'; };
        apply();
        let guard = 80;
        while (guard-- > 0 && tb.scrollHeight > tb.clientHeight + 1) {
          if (ns > 20) ns -= 1; else if (dig > 90) { dig -= 6; lab = Math.max(30, lab - 2); } else if (ns > 14) ns -= 1; else if (dig > 48) dig -= 6; else break;
          apply();
        }
      }
      this.tickTimer();
    }

    tickTimer() {
      if (!this.st) return;
      const ms = remaining(this.st);
      const txt = fmtTime(ms);
      if (this.tmDigits.textContent !== txt) this.tmDigits.textContent = txt;
      this.blocks.timer.classList.toggle('urgent', this.st.timer.state === 'running' && ms <= this.st.settings.timer.threshold * 1000);
    }

    renderWheel(st, segs, box) {
      const w = st.settings.wheel;
      const ts = w.text[w.variant] || {};
      const key = JSON.stringify([w.variant, ts, segs.map((s) => [s.id, s.name, Math.round(s.sum * 100)])]);
      const size = Math.min(box.w, box.h);
      this.wheelBox.style.width = this.wheelBox.style.height = size + 'px';
      if (key !== this.wheelKey) {
        this.wheelKey = key;
        const r = window.Wheels.render(this.wheelBox, w.variant, segs, ts);
        this.rotor = r.rotor;
        this.wheelSegs = r.segs;
      }
    }

    renderLegend(segs, box) {
      const rowH = Math.max(36, Math.min(56, Math.floor((box.h - 70) / Math.max(1, segs.length))));
      this.legendBody.innerHTML = segs.length ? segs.map((g, i) => `<div class="lg-row" style="height:${rowH}px;font-size:${Math.round(rowH * 0.44)}px"><span class="n">${i + 1}</span><span class="nm">${esc(g.name)}</span><span class="p">${g.pct.toFixed(1).replace('.', ',')}%</span></div>`).join('') : '<div class="lg-empty">ставок пока нет</div>';
    }

    renderResult(st, box) {
      const b = this.blocks.result;
      const spinning = st.spin && Date.now() < st.spin.start + st.spin.dur;
      const win = st.result && st.games.find((g) => g.id === st.result);
      b.classList.toggle('won', !!win && !spinning);
      if (spinning) { this.rsLabel.textContent = 'колесо крутится'; this.rsName.textContent = '…'; }
      else if (win) { this.rsLabel.textContent = 'играем в'; this.rsName.textContent = win.name.toUpperCase(); }
      else { this.rsLabel.textContent = 'аукцион окончен'; this.rsName.textContent = 'КРУТИМ КОЛЕСО'; }
      this.rsLabel.style.fontSize = Math.round(box.h * 0.22) + 'px';
      this.rsName.style.height = Math.round(box.h * 0.55) + 'px';
      this.fitText(this.rsName, Math.round(box.h * 0.26), 20);
      this.resultSpinning = spinning;
    }

    loop() {
      requestAnimationFrame(this.loop);
      if (!this.st) return;
      const now = Date.now();
      if (this.rotor && this.view === 'wheel') {
        const r = spinRot(this.st, now);
        if (r !== this.lastRot) { this.rotor.setAttribute('transform', `rotate(${r.toFixed(3)})`); this.lastRot = r; }
        const spinning = this.st.spin && now < this.st.spin.start + this.st.spin.dur;
        if (spinning !== this.resultSpinning) this.renderResult(this.st, this.st.settings.layout.wheel.result);
      }
      if (!this.lastTimerTick || now - this.lastTimerTick > 200) { this.lastTimerTick = now; this.tickTimer(); }
    }
  }

  window.Stage = Stage;
  window.StageUtil = { spinRot, ease, remaining, fmtTime, W, H };
})();

/* Пять вариантов колеса. Рисуются в координатах 800×800 (центр 0,0), масштабируются под размер блока. */
(function () {
  const STAR = (r) => `M0 ${-r}C${r * 0.08} ${-r * 0.3} ${r * 0.3} ${-r * 0.08} ${r} 0C${r * 0.3} ${r * 0.08} ${r * 0.08} ${r * 0.3} 0 ${r}C${-r * 0.08} ${r * 0.3} ${-r * 0.3} ${r * 0.08} ${-r} 0C${-r * 0.3} ${-r * 0.08} ${-r * 0.08} ${-r * 0.3} 0 ${-r}Z`;
  const rad = (a) => a * Math.PI / 180;
  const pt = (a, r) => `${(Math.cos(rad(a)) * r).toFixed(1)} ${(Math.sin(rad(a)) * r).toFixed(1)}`;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const V = {
    star: {
      name: 'Звезда', R: 372, IN: 100, OUT: 350,
      fills: ['#545CB4', '#7E96D4', '#B3C8F1', '#DCE6FA'], sep: 'stroke="#FFFFFF" stroke-width="3"',
      back: () => '<circle r="392" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-dasharray="6 8"/>',
      front: () => `<circle r="372" fill="none" stroke="#FFFFFF" stroke-width="4"/>
        <circle r="80" fill="#FFFFFF" stroke="#545CB4" stroke-width="3"/>
        <circle r="64" fill="none" stroke="#7E96D4" stroke-width="2" stroke-dasharray="3 5"/>
        <path d="${STAR(52)}" fill="#545CB4"/>`,
      pointer: `<g transform="translate(0 -372)"><path d="M0 -56C5 -14 12 -6 34 0C12 6 5 20 0 58C-5 20 -12 6 -34 0C-12 -6 -5 -14 0 -56Z" fill="#2A2F6E" stroke="#FFFFFF" stroke-width="3"/></g>`
    },
    penguin: {
      name: 'Пингвин и помпоны', R: 340, IN: 106, OUT: 318,
      fills: ['rgba(84,92,180,0.55)', 'rgba(126,150,212,0.45)', 'rgba(179,200,241,0.6)', 'rgba(255,255,255,0.9)'], sep: 'stroke="#545CB4" stroke-width="3"',
      defs: '<radialGradient id="snPom" cx="0.38" cy="0.35" r="0.7"><stop offset="0" stop-color="#FFFFFF"/><stop offset="0.65" stop-color="#F1F4FB"/><stop offset="1" stop-color="#C9D3EC"/></radialGradient>',
      back: () => '<circle r="352" fill="#FFFFFF"/>',
      front: () => {
        let p = '';
        for (let k = 0; k < 20; k++) p += `<circle cx="${(Math.cos(rad(k * 18)) * 364).toFixed(1)}" cy="${(Math.sin(rad(k * 18)) * 364).toFixed(1)}" r="22" fill="url(#snPom)" stroke="#B3C8F1" stroke-width="1.5"/>`;
        return `<circle r="340" fill="none" stroke="#545CB4" stroke-width="3"/>
          <circle r="352" fill="none" stroke="#545CB4" stroke-width="2" stroke-dasharray="4 6"/>${p}
          <circle r="92" fill="#FFFFFF" stroke="#545CB4" stroke-width="3"/>
          <ellipse cx="0" cy="4" rx="70" ry="66" fill="#2A2F6E"/><ellipse cx="0" cy="20" rx="50" ry="44" fill="#FFFFFF"/>
          <circle cx="-20" cy="12" r="8" fill="#2A2F6E"/><circle cx="20" cy="12" r="8" fill="#2A2F6E"/>
          <circle cx="-17" cy="9" r="2.5" fill="#FFFFFF"/><circle cx="23" cy="9" r="2.5" fill="#FFFFFF"/>
          <path d="M-8 28L8 28L0 38Z" fill="#E9A15E"/>
          <ellipse cx="-34" cy="30" rx="8" ry="5" fill="#F4C3CF"/><ellipse cx="34" cy="30" rx="8" ry="5" fill="#F4C3CF"/>`;
      },
      pointer: `<g transform="translate(0 -384)">
        <path d="M0 0C-30 -40 -70 -40 -72 -10C-74 18 -36 22 0 0Z" fill="#545CB4" stroke="#2A2F6E" stroke-width="2"/>
        <path d="M0 0C30 -40 70 -40 72 -10C74 18 36 22 0 0Z" fill="#545CB4" stroke="#2A2F6E" stroke-width="2"/>
        <path d="M-4 2L-20 46L-8 40L-2 52Z" fill="#545CB4" stroke="#2A2F6E" stroke-width="2"/>
        <path d="M4 2L20 46L8 40L2 52Z" fill="#545CB4" stroke="#2A2F6E" stroke-width="2"/>
        <circle r="11" fill="#7E96D4" stroke="#2A2F6E" stroke-width="2"/>
        <path d="M0 14L10 50L0 82L-10 50Z" fill="#7E96D4" stroke="#2A2F6E" stroke-width="2"/></g>`
    },
    holo: {
      name: 'Голограмма', R: 340, IN: 96, OUT: 318,
      fills: ['url(#snHoloA)', 'url(#snHoloB)', 'url(#snHoloA)', 'url(#snHoloB)'], sep: 'stroke="#545CB4" stroke-width="2"',
      defs: `<linearGradient id="snHoloA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="0.35" stop-color="#ECE6FC"/><stop offset="0.65" stop-color="#DDF2FB"/><stop offset="1" stop-color="#F8E8F3"/></linearGradient>
        <linearGradient id="snHoloB" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#DCE6FA"/><stop offset="0.4" stop-color="#F6E9F5"/><stop offset="0.7" stop-color="#E4F5FB"/><stop offset="1" stop-color="#E8E2FA"/></linearGradient>
        <linearGradient id="snCry" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="0.45" stop-color="#E4E0FB"/><stop offset="0.8" stop-color="#B3C8F1"/><stop offset="1" stop-color="#7E96D4"/></linearGradient>`,
      back: () => `<circle r="374" fill="rgba(255,255,255,0.5)" stroke="#FFFFFF" stroke-width="3"/>
        <circle r="356" fill="none" stroke="url(#snHoloB)" stroke-width="18"/>
        <path d="M-305 -176A352 352 0 0 1 -120 -331" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-linecap="round"/>`,
      front: () => `<circle r="340" fill="none" stroke="#545CB4" stroke-width="2"/>
        <circle r="78" fill="url(#snHoloA)" stroke="#545CB4" stroke-width="2"/>
        <circle r="62" fill="none" stroke="#FFFFFF" stroke-width="2"/>
        <circle r="54" fill="none" stroke="#7E96D4" stroke-width="1" stroke-dasharray="2 4"/>
        <path d="${STAR(40)}" fill="#FFFFFF" stroke="#545CB4" stroke-width="2"/>
        <path d="M-20 -34A40 40 0 0 1 20 -34" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>`,
      pointer: `<g transform="translate(0 -364)">
        <circle r="9" fill="url(#snCry)" stroke="#545CB4" stroke-width="1.5"/>
        <line x1="0" y1="9" x2="0" y2="18" stroke="#545CB4" stroke-width="1.5"/>
        <path d="M0 18L12 38L0 80L-12 38Z" fill="url(#snCry)" stroke="#545CB4" stroke-width="1.5"/>
        <path d="M0 18L0 80M-12 38L12 38" stroke="#FFFFFF" stroke-width="1" opacity="0.8"/></g>`
    },
    clip: {
      name: 'Заколка и звёзды', R: 336, IN: 104, OUT: 314,
      fills: ['#FFFFFF', '#B3C8F1', '#F2F5FC', '#9DB2E6'], sep: 'stroke="#545CB4" stroke-width="2"',
      back: () => {
        let s = '';
        for (let k = 0; k < 24; k++) s += `<path d="${STAR(12)}" transform="rotate(${k * 15 + 7.5}) translate(350 0) scale(${k % 2 ? 0.55 : 0.8})" fill="${k % 2 ? '#FFFFFF' : '#545CB4'}"/>`;
        return `<circle r="374" fill="#DCE6FA" stroke="#FFFFFF" stroke-width="3"/><circle r="362" fill="none" stroke="#7E96D4" stroke-width="1.5"/>${s}`;
      },
      front: () => `<circle r="336" fill="none" stroke="#545CB4" stroke-width="2"/>
        <circle r="82" fill="#FFFFFF" stroke="#545CB4" stroke-width="2"/>
        <circle r="68" fill="none" stroke="#545CB4" stroke-width="1.5"/>
        <path d="${STAR(58)}" fill="#545CB4"/>`,
      pointer: `<g transform="translate(0 -398)">
        <path d="M-34 0L34 0L0 100Z" fill="#F4F6FC" stroke="#545CB4" stroke-width="4" stroke-linejoin="round"/>
        <path d="M-16 12L16 12L0 62Z" fill="#B3C8F1" stroke="#545CB4" stroke-width="2"/></g>`
    },
    air: {
      name: 'Воздушное', R: 350, IN: 80, OUT: 328, caps: true,
      fills: ['rgba(255,255,255,0.32)', 'rgba(255,255,255,0.12)', 'rgba(255,255,255,0.24)', 'rgba(255,255,255,0.06)'], sep: 'stroke="#FFFFFF" stroke-width="2"',
      back: () => '<circle r="374" fill="none" stroke="#FFFFFF" stroke-width="3"/><circle r="362" fill="none" stroke="#FFFFFF" stroke-width="2" stroke-dasharray="2 7"/>',
      front: () => `<circle r="350" fill="none" stroke="#FFFFFF" stroke-width="2"/>
        <circle r="150" fill="none" stroke="#FFFFFF" stroke-width="1.5" stroke-dasharray="4 6"/>
        <circle r="64" fill="rgba(255,255,255,0.35)" stroke="#FFFFFF" stroke-width="2"/>
        <path d="${STAR(44)}" fill="#FFFFFF"/>`,
      pointer: `<g transform="translate(0 -386)">
        <circle cy="-12" r="4" fill="#FFFFFF"/><circle cy="2" r="4" fill="#FFFFFF"/><circle cy="16" r="4" fill="#FFFFFF"/>
        <path d="M0 28C4 50 10 56 30 62C10 68 4 76 0 104C-4 76 -10 68 -30 62C-10 56 -4 50 0 28Z" fill="#FFFFFF" stroke="#545CB4" stroke-width="2.5"/></g>`
    }
  };

  /* сектора: [{id, name, sum}] -> геометрия; первый сектор начинается сверху (-90°) */
  function layout(segs) {
    const total = segs.reduce((s, g) => s + g.sum, 0);
    let a0 = -90;
    return segs.map((g) => {
      const sweep = total > 0 ? g.sum / total * 360 : 360 / segs.length;
      const s = { ...g, a0, a1: a0 + sweep, sweep, mid: a0 + sweep / 2 };
      a0 += sweep;
      return s;
    });
  }

  function isLight(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return true;
    const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) > 150;
  }

  function splitTwo(name) {
    const words = name.split(' ');
    if (words.length < 2) return null;
    let best = null;
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(' '), b = words.slice(i).join(' ');
      const score = Math.max(a.length, b.length);
      if (!best || score < best.score) best = { a, b, score };
    }
    return [best.a, best.b];
  }

  function cut(text, maxChars) { return text.length > maxChars ? text.slice(0, Math.max(1, maxChars - 1)) + '…' : text; }

  function labelsSVG(v, segs, ts) {
    const size = ts.size || 24;
    const lw = v.OUT - v.IN;
    const family = v.caps ? "Druzhok, 'Forum', serif" : "Southern, 'Cormorant Garamond', serif";
    const charW = size * (v.caps ? 0.62 : 0.46);
    const maxChars = Math.floor(lw / charW);
    const stroke = ts.outline ? `stroke="${isLight(ts.color) ? '#2A2F6E' : '#FFFFFF'}" stroke-width="${(size * 0.08).toFixed(1)}" paint-order="stroke" stroke-linejoin="round"` : '';
    let out = '';
    for (const s of segs) {
      const arcH = 2 * Math.PI * ((v.IN + v.OUT) / 2) * s.sweep / 360;
      if (arcH < size * 0.9) continue;
      let name = v.caps ? s.name.toUpperCase() : s.name;
      let lines = [name];
      if (name.length > maxChars && arcH > size * 2.6) {
        const two = splitTwo(name);
        if (two) lines = two;
      }
      lines = lines.map((l) => cut(l, maxChars));
      const left = Math.cos(rad(s.mid)) < 0;
      const base = left ? `rotate(${(s.mid - 180).toFixed(2)}) translate(${-v.OUT} 0)` : `rotate(${s.mid.toFixed(2)}) translate(${v.OUT} 0)`;
      const anchor = left ? 'start' : 'end';
      lines.forEach((l, i) => {
        const dy = lines.length === 1 ? 0 : (i === 0 ? -size * 0.55 : size * 0.55);
        out += `<text transform="${base} translate(0 ${dy.toFixed(1)})" text-anchor="${anchor}" dominant-baseline="middle" fill="${esc(ts.color)}" ${stroke} font-family="${family}" font-size="${size}" font-weight="400" letter-spacing="${v.caps ? 0.5 : 0}">${esc(l)}</text>`;
      });
    }
    return out;
  }

  function sectorsSVG(v, segs) {
    const n = segs.length;
    return segs.map((s, i) => {
      let fi = i % 4;
      if (i === n - 1 && n > 1 && fi === 0) fi = 2;
      const d = s.sweep >= 359.99
        ? `M0 ${-v.R}A${v.R} ${v.R} 0 1 1 0 ${v.R}A${v.R} ${v.R} 0 1 1 0 ${-v.R}Z`
        : `M0 0L${pt(s.a0, v.R)}A${v.R} ${v.R} 0 ${s.sweep > 180 ? 1 : 0} 1 ${pt(s.a1, v.R)}Z`;
      return `<path d="${d}" fill="${v.fills[fi]}" ${v.sep}/>`;
    }).join('');
  }

  /* строит колесо в контейнере; возвращает элемент, который надо вращать */
  function render(container, variant, segsRaw, textStyle) {
    const v = V[variant] || V.holo;
    const segs = layout(segsRaw);
    const ts = Object.assign({}, window.AuctionStore.WHEEL_TEXT_DEFAULTS[variant] || {}, textStyle || {});
    const empty = segs.length === 0;
    container.innerHTML = `
      <svg class="wheel-svg" viewBox="-400 -400 800 800" aria-hidden="true">
        <defs>${v.defs || ''}</defs>
        <g class="wheel-rotor">
          ${v.back()}
          ${empty ? `<circle r="${v.R}" fill="${v.fills[1]}" ${v.sep}/>` : sectorsSVG(v, segs)}
          ${v.front()}
          ${empty ? '' : labelsSVG(v, segs, ts)}
        </g>
        ${v.pointer}
      </svg>`;
    return { rotor: container.querySelector('.wheel-rotor'), segs };
  }

  /* угол поворота, при котором середина сектора (или точка внутри него) оказывается под указателем сверху */
  function targetAngle(seg, offsetFrac) {
    const a = seg.mid + (offsetFrac || 0) * seg.sweep + 90; // от верха по часовой
    return ((360 - a) % 360 + 360) % 360;
  }

  window.Wheels = { V, render, layout, targetAngle, list: Object.keys(V).map((k) => ({ id: k, name: V[k].name })) };
})();

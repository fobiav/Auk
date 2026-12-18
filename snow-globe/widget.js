/* Снежный шар чата — виджет StreamElements для Suna Nort */
(function () {
  'use strict';

  var NAMES = ['пока пусто', 'первый снег', 'пингвинёнок', 'снеговик', 'ёлочка', 'снежная крепость'];
  var STORE_KEY = 'sunaSnowGlobe';
  var TREE_MAX = 15, SNOW_MAX = 5;
  var TREE_ORDER = ['b', 'b', 'g', 'b', 't', 'b', 'b', 'g', 'b', 't', 'b', 'b', 'g', 'b', 'S'];
  var BALL_POS = [[78, 124], [94, 128], [70, 152], [88, 146], [102, 156], [60, 186], [80, 180], [100, 190], [112, 184]];
  var BALL_COLORS = ['#FFFFFF', '#F4C3CF', '#B3C8F1', '#FFE8A3', '#FFFFFF', '#F4C3CF', '#FFE8A3', '#B3C8F1', '#FFFFFF'];
  var RECOLOR = ['#FFFFFF', '#F4C3CF', '#B3C8F1', '#FFE8A3', '#7E96D4'];
  var SCARF = ['#7E96D4', '#F4C3CF', '#FFE8A3', '#B3C8F1', '#545CB4'];
  var GARLAND = [
    { d: 'M68 120 Q84 130 100 118', pts: [[72, 123], [84, 125.5], [96, 121]] },
    { d: 'M60 148 Q84 162 108 144', pts: [[65, 151], [78, 155.5], [92, 154.5], [104, 147.5]] },
    { d: 'M54 176 Q84 194 116 172', pts: [[60, 180], [74, 185.5], [90, 186], [106, 179]] }
  ];
  var LIGHT_COLORS = ['#FFE8A3', '#F4C3CF', '#FFFFFF'];
  var LIGHT_DEFAULT = [];
  GARLAND.forEach(function (gp, i) { gp.pts.forEach(function (q, j) { LIGHT_DEFAULT.push(LIGHT_COLORS[(i + j) % 3]); }); });
  // мягкие приглушённые цвета для перекраски (не режут глаз)
  var SOFT = ['#F4B8B8', '#F7D5A0', '#F3E8A6', '#BFE0B4', '#A9D8DA', '#AFC8F2', '#C9B8E8', '#EDB9D8', '#DCC7AD'];
  var SCARF_BASE = '#7E96D4', BUCKET_BASE = '#B3C8F1';
  // подарки под ёлкой: 10 мест, Санта кладёт их по порядку (с центра)
  var GIFT_BODY = ['#F4C3CF', '#B3C8F1', '#FFE8A3', '#BFE0B4', '#C9B8E8', '#FFFFFF'];
  var GIFT_RIBBON = ['#7E96D4', '#E27C8A', '#545CB4', '#FFFFFF', '#F7D5A0'];
  var GIFT_SLOTS = [[104, 243], [122, 243], [140, 243], [158, 243], [176, 243], [194, 243], [84, 230], [100, 230], [204, 230], [220, 230]];
  var GIFT_ORDER = [2, 3, 1, 4, 0, 5, 7, 8, 6, 9];
  var SANTA_MS = 6000, SANTA_X0 = -90, SANTA_DX = 480;
  var DEFAULT_BOTS = 'nightbot, streamelements, moobot, streamlabs, fossabot, wizebot, soundalerts, sery_bot, kofistreambot';

  var fd = {};                 // настройки из полей
  var channelLogin = '';
  var isEditor = false;
  var S = null;                // состояние
  var lastMsgAt = {};          // анти-спам
  var saveTimer = null;
  var finaleTimer = null, finalePhase = 0;
  var feedQueue = 0, feeding = false;
  var stormUntil = 0, stormTimer = null;
  var thresholds = [0, 40, 100, 180, 280, 400];
  var bots = [];
  var statusLines = {};
  var evCount = 0;

  var $ = function (id) { return document.getElementById(id); };
  var svgNS = 'http://www.w3.org/2000/svg';

  function freshState() {
    return { count: 0, tree: 0, snowman: 0, ballColors: BALL_COLORS.slice(), lightColors: LIGHT_DEFAULT.slice(), scarf: 0, gifts: [], giftNext: 0, users: {}, last: Date.now() };
  }

  /* ---------------- хранение ---------------- */
  function storeGet() {
    if (window.SE_API && SE_API.store) return SE_API.store.get(STORE_KEY).catch(function () { return null; });
    try { return Promise.resolve(JSON.parse(localStorage.getItem(STORE_KEY))); } catch (e) { return Promise.resolve(null); }
  }
  function storeSet(v) {
    if (window.SE_API && SE_API.store) { try { SE_API.store.set(STORE_KEY, v); } catch (e) {} return; }
    try { localStorage.setItem(STORE_KEY, JSON.stringify(v)); } catch (e) {}
  }
  function save() {
    S.last = Date.now();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      // храним не больше 300 самых активных зрителей
      var keys = Object.keys(S.users);
      if (keys.length > 300) {
        keys.sort(function (a, b) { return S.users[b].c - S.users[a].c; });
        var u = {}; keys.slice(0, 300).forEach(function (k) { u[k] = S.users[k]; }); S.users = u;
      }
      storeSet(S);
    }, 1500);
  }

  /* ---------------- построение шара ---------------- */
  function el(tag, attrs, parent) {
    var e = document.createElementNS(svgNS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function buildGlobe() {
    var fl = $('flakes');
    for (var k = 0; k < 14; k++) {
      el('circle', { 'class': 'gfl', cx: 40 + (k * 61) % 220, cy: 30 + (k * 23) % 40, r: 1.6 + (k % 3) * 0.8, fill: '#FFFFFF',
        style: 'animation-duration:' + (5 + (k * 7) % 5) + 's;animation-delay:' + (-(k * 0.9)).toFixed(1) + 's' }, fl);
    }
    var st = $('storm');
    for (k = 0; k < 70; k++) {
      el('circle', { 'class': k % 2 ? 'gst' : 'gst2', cx: 30 + (k * 37) % 240, cy: 10 + (k * 29) % 90, r: 1.6 + (k % 4) * 0.8, fill: '#FFFFFF',
        style: 'animation-duration:' + (1.2 + (k % 5) * 0.3).toFixed(2) + 's;animation-delay:' + (-(k * 0.11)).toFixed(2) + 's' }, st);
    }
    var g = $('garland'), li = 0;
    GARLAND.forEach(function (gp, i) {
      var grp = el('g', { 'class': 'gdeco', 'data-g': i }, g);
      el('path', { d: gp.d, fill: 'none', stroke: '#2A2F6E', 'stroke-width': 1.5 }, grp);
      gp.pts.forEach(function (q, j) {
        el('circle', { 'class': 'gl', 'data-l': li++, cx: q[0], cy: q[1], r: 2.6, fill: LIGHT_COLORS[(i + j) % 3], style: 'animation-delay:' + (-(j * 0.4 + i * 0.2)).toFixed(1) + 's' }, grp);
      });
    });
    var b = $('balls');
    BALL_POS.forEach(function (q, i) {
      var grp = el('g', { 'class': 'gdeco', 'data-b': i }, b);
      el('circle', { cx: q[0], cy: q[1], r: 5.2, fill: BALL_COLORS[i], stroke: '#2A2F6E', 'stroke-width': 1.2 }, grp);
      el('circle', { cx: q[0] - 1.8, cy: q[1] - 1.8, r: 1.4, fill: '#FFFFFF' }, grp);
    });
    // подарки (места под ёлкой)
    var gf = $('gifts');
    GIFT_SLOTS.forEach(function (q, i) {
      var x = q[0], y = q[1];
      var gg = el('g', { 'class': 'sgift', 'data-gi': i, style: '--dy:' + (66 - y) + 'px' }, gf);
      el('rect', { x: x - 7, y: y - 6, width: 14, height: 12, rx: 1.5, fill: '#FFFFFF', stroke: '#2A2F6E', 'stroke-width': 1.2 }, gg);
      el('rect', { x: x - 1.4, y: y - 6, width: 2.8, height: 12, fill: '#7E96D4' }, gg);
      el('rect', { x: x - 7, y: y - 1.4, width: 14, height: 2.8, fill: '#7E96D4' }, gg);
      el('path', { d: 'M' + x + ' ' + (y - 6) + 'q-5-6-6-1q1 3 6 1q5 2 6-1q-1-5-6 1z', fill: '#7E96D4', stroke: '#2A2F6E', 'stroke-width': 0.8, 'stroke-linejoin': 'round' }, gg);
    });
    // большой Санта для праздника — копия маленького
    if ($('sg-bigG') && $('santa')) $('sg-bigG').appendChild($('santa').firstElementChild.cloneNode(true));
  }

  function levelOf(c) { var lv = 0; for (var i = 0; i < thresholds.length; i++) if (c >= thresholds[i]) lv = i; return lv; }

  function treeIndex() { // номер шага -> элемент
    var idx = { b: [], g: [], t: [] };
    TREE_ORDER.forEach(function (k, i) { if (idx[k]) idx[k].push(i + 1); });
    return idx;
  }
  var TIDX = treeIndex();

  function setOn(node, on, pop) {
    if (!node) return;
    var was = node.classList.contains('on');
    node.classList.toggle('on', !!on);
    if (on && !was && pop) restartClass(node, 'sg-new');
  }

  function render(animate) {
    var lv = levelOf(S.count);
    document.querySelectorAll('.gpart').forEach(function (n) { setOn(n, lv >= +n.getAttribute('data-lv')); });
    var y = 214 - lv * 3;
    $('ground').setAttribute('d', 'M20 ' + (y + 4) + ' C 70 ' + (y - 8) + ', 110 ' + (y + 8) + ', 150 ' + y + ' S 240 ' + (y - 6) + ', 280 ' + (y + 6) + ' L 280 300 L 20 300 Z');
    // ёлка
    var t = S.tree;
    document.querySelectorAll('[data-b]').forEach(function (n) {
      var i = +n.getAttribute('data-b');
      setOn(n, t >= TIDX.b[i], animate);
      n.firstChild.setAttribute('fill', S.ballColors[i] || BALL_COLORS[i]);
    });
    document.querySelectorAll('[data-g]').forEach(function (n) { setOn(n, t >= TIDX.g[+n.getAttribute('data-g')], animate); });
    document.querySelectorAll('.gl').forEach(function (n) { var lc = S.lightColors && S.lightColors[+n.getAttribute('data-l')]; if (lc) n.setAttribute('fill', lc); });
    setOn($('tin1'), t >= TIDX.t[0], animate);
    setOn($('tin2'), t >= TIDX.t[1], animate);
    setOn($('topStar'), t >= TREE_MAX, animate);
    setOn($('noStar'), t < TREE_MAX);
    var full = t >= TIDX.g[2];
    document.querySelectorAll('.gl').forEach(function (n) { n.classList.toggle('sg-blink', full); });
    // снеговик
    document.querySelectorAll('[data-sm]').forEach(function (n) { setOn(n, S.snowman >= +n.getAttribute('data-sm'), animate); });
    var sc = softColor(S.scarf, 0, SCARF_BASE), bc = softColor(S.scarf, 4, BUCKET_BASE);
    var scarf = document.querySelector('[data-sm="1"]');
    if (scarf) scarf.querySelectorAll('path').forEach(function (p) { p.setAttribute('fill', sc); });
    var mitt = document.querySelector('[data-sm="4"]');
    if (mitt) mitt.querySelectorAll('ellipse').forEach(function (p) { p.setAttribute('fill', sc); });
    var bucket = document.querySelector('[data-sm="2"] path');
    if (bucket) bucket.setAttribute('fill', bc);
    // подарки
    document.querySelectorAll('.sgift').forEach(function (n) {
      var gi = S.gifts && S.gifts[+n.getAttribute('data-gi')];
      n.classList.toggle('on', !!gi);
      if (gi) {
        var k = n.children, rc = GIFT_RIBBON[gi.r % GIFT_RIBBON.length];
        k[0].setAttribute('fill', GIFT_BODY[gi.c % GIFT_BODY.length]);
        k[1].setAttribute('fill', rc); k[2].setAttribute('fill', rc); k[3].setAttribute('fill', rc);
      }
    });
    // подпись
    var pct = lv >= 5 ? 100 : (S.count - thresholds[lv]) / (thresholds[lv + 1] - thresholds[lv]) * 100;
    $('sg-lvl').textContent = 'ур. ' + lv;
    $('sg-name').textContent = NAMES[lv];
    $('sg-barIn').style.width = Math.max(0, Math.min(100, pct)) + '%';
    $('sg-next').textContent = lv >= 5 ? 'максимальный уровень' : 'до «' + NAMES[lv + 1] + '» — ' + Math.max(0, Math.round(100 - pct)) + '%';
    return lv;
  }

  function softColor(k, shift, base) { return k <= 0 ? base : SOFT[(k - 1 + shift) % SOFT.length]; }
  function restartClass(node, cls) {
    node.classList.remove(cls);
    void node.getBoundingClientRect(); // перезапуск анимации
    node.classList.add(cls);
  }

  /* ---------------- звуки ---------------- */
  var actx = null;
  function tone(freqs, dur, type, gap) {
    var vol = +fd.volume || 0;
    if (vol <= 0) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var t0 = actx.currentTime + 0.02;
      freqs.forEach(function (f, i) {
        var o = actx.createOscillator(), g = actx.createGain();
        o.type = type || 'sine'; o.frequency.value = f;
        var st = t0 + i * (gap || 0.09);
        g.gain.setValueAtTime(0, st);
        g.gain.linearRampToValueAtTime(vol * 0.25, st + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
        o.connect(g); g.connect(actx.destination); o.start(st); o.stop(st + dur + 0.05);
      });
    } catch (e) {}
  }
  var SND = {
    level: function () { tone([784, 988, 1175, 1568], 0.6, 'triangle', 0.1); },
    deco: function () { tone([1318, 1760], 0.35, 'sine', 0.07); },
    fish: function () { tone([660, 880], 0.25, 'square', 0.12); },
    shake: function () { tone([220, 196, 233, 208], 0.18, 'sawtooth', 0.07); },
    finale: function () { tone([523, 659, 784, 1047, 784, 1047, 1319], 0.5, 'triangle', 0.13); },
    santa: function () { tone([1568, 1865, 1568, 2093, 1865, 2349], 0.25, 'triangle', 0.14); },
    gift: function () { tone([880, 1320], 0.2, 'sine', 0.06); }
  };

  /* ---------------- чат ---------------- */
  function addMessage(login, name) {
    var before = levelOf(S.count);
    S.count++;
    if (login) {
      var u = S.users[login] || (S.users[login] = { n: name || login, c: 0 });
      u.n = name || u.n; u.c++;
    }
    var after = render(false);
    if (after > before) {
      restartClass($('sg-glow'), 'sg-on');
      restartClass($('sg-pop'), 'sg-on');
      SND.level();
    }
    save();
  }

  function cmdEq(text, cmd) { return cmd && text.trim().toLowerCase() === String(cmd).trim().toLowerCase(); }

  function onChat(data) {
    if (!data) return;
    var text = String(data.text || '');
    var login = String(data.nick || data.username || '').toLowerCase();
    var name = data.displayName || data.nick || login;
    var badges = (data.badges || []).map(function (b) { return String(b.type || b.name || b).toLowerCase(); });
    var tagBadges = data.tags && data.tags.badges ? String(data.tags.badges) : '';
    var isOwner = badges.indexOf('broadcaster') >= 0 || /broadcaster\//.test(tagBadges) || (channelLogin && login === channelLogin);
    var isMod = isOwner || badges.indexOf('moderator') >= 0 || /moderator\//.test(tagBadges) || (data.tags && data.tags.mod === '1');
    var allowed = isOwner || (fd.allowMods && isMod);

    if (allowed) {
      if (cmdEq(text, fd.cmdStop)) { closeFinale(); return; }
      if (cmdEq(text, fd.cmdStart)) { openFinale(); return; }
      if (cmdEq(text, fd.cmdReset)) { resetAll(); return; }
      if (fd.testCommands !== false) {
        var tc = norm(text);
        var map = { '!шар уровень': 'testMsg', '!шар елка': 'testTree', '!шар снеговик': 'testSnowman', '!шар рыбка': 'testFish', '!шар метель': 'testShake', '!шар санта': 'testSanta' };
        if (map[tc]) { onButton(map[tc]); return; }
      }
    }
    if (bots.indexOf(login) >= 0) return;
    if (fd.ignoreCommands !== false && text.trim().charAt(0) === '!') return;
    var cd = (+fd.userCooldown || 0) * 1000;
    var now = Date.now();
    if (cd && lastMsgAt[login] && now - lastMsgAt[login] < cd) return;
    lastMsgAt[login] = now;
    var countable = !(isOwner && fd.excludeOwner !== false);
    addMessage(countable ? login : null, name);
  }

  /* ---------------- награды ---------------- */
  function norm(s) { return String(s || '').trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' '); }

  function onReward(title) {
    var t = norm(title);
    if (t === norm(fd.rewardTree)) return rewardTree();
    if (t === norm(fd.rewardSnowman)) return rewardSnowman();
    if (t === norm(fd.rewardFish)) return rewardFish();
    if (t === norm(fd.rewardShake)) return rewardShake();
  }

  function rand(n) { return Math.floor(Math.random() * n); }
  function pickColor(avoid) {
    var c = avoid; var guard = 0;
    while (c === avoid && guard++ < 20) c = SOFT[rand(SOFT.length)];
    return c;
  }
  function rewardTree() { // одна награда — 2–3 украшения, одно за другим
    var n = 2 + rand(2);
    for (var k = 0; k < n; k++) setTimeout(treeStep, k * 280);
  }
  function treeStep() {
    if (!S) return;
    if (S.tree < TREE_MAX) { S.tree++; }
    else { // ёлка уже собрана — перекрашиваем шарик и огонёк гирлянды
      var i = rand(BALL_POS.length);
      S.ballColors[i] = pickColor(S.ballColors[i]);
      var j = rand(S.lightColors.length);
      S.lightColors[j] = pickColor(S.lightColors[j]);
      var n = document.querySelector('[data-b="' + i + '"]');
      if (n) restartClass(n, 'sg-new');
    }
    render(true); SND.deco(); save();
  }
  function rewardSnowman() {
    if (S.snowman < SNOW_MAX) S.snowman++;
    else { S.scarf++; [1, 2, 4].forEach(function (k) { var n = document.querySelector('[data-sm="' + k + '"]'); if (n) restartClass(n, 'sg-new'); }); }
    render(true); SND.deco(); save();
  }
  function rewardFish() {
    feedQueue++;
    if (!feeding) nextFeed();
  }
  function nextFeed() {
    if (feedQueue <= 0) { feeding = false; return; }
    feedQueue--; feeding = true;
    restartClass($('sg-globe'), 'sg-feed');
    setTimeout(SND.fish, 1300);
    setTimeout(function () { $('sg-globe').classList.remove('sg-feed'); setTimeout(nextFeed, 300); }, 3650);
  }
  function rewardShake() {
    var dur = (+fd.shakeSeconds || 10) * 1000;
    restartClass($('gsvg'), 'sg-shake');
    SND.shake();
    stormUntil = Math.max(stormUntil, Date.now()) + dur;
    $('storm').classList.add('on');
    clearTimeout(stormTimer);
    stormTimer = setTimeout(function () { $('storm').classList.remove('on'); stormUntil = 0; }, stormUntil - Date.now());
  }

  /* ---------------- Санта ---------------- */
  var santaQueue = 0, santaBusy = false;
  function santaTrigger() {
    if (!S || !$('santa') || santaQueue >= 3) return;
    santaQueue++;
    if (!santaBusy) nextSanta();
  }
  function nextSanta() {
    if (santaQueue <= 0) { santaBusy = false; return; }
    santaQueue--; santaBusy = true;
    santaFly();
    setTimeout(nextSanta, SANTA_MS + 600);
  }
  function santaFly() {
    var slot = GIFT_ORDER[S.giftNext % GIFT_ORDER.length]; S.giftNext++;
    var sn = $('santa');
    restartClass(sn, 'fly');
    SND.santa();
    setTimeout(function () { sn.classList.remove('fly'); }, SANTA_MS + 100);
    // подарок падает из саней, когда Санта пролетает над своим местом
    var td = (GIFT_SLOTS[slot][0] - SANTA_X0 + 10) / SANTA_DX * SANTA_MS;
    setTimeout(function () {
      if (!S) return;
      var body = rand(GIFT_BODY.length), rib = rand(GIFT_RIBBON.length);
      if (GIFT_RIBBON[rib] === GIFT_BODY[body]) rib = (rib + 1) % GIFT_RIBBON.length;
      S.gifts[slot] = { c: body, r: rib };
      render(false);
      var n = document.querySelector('[data-gi="' + slot + '"]');
      if (n) restartClass(n, 'sg-gdrop');
      setTimeout(SND.gift, 700);
      save();
    }, td);
  }
  function bigSanta() {
    var g = $('sg-bigG');
    if (!g || !g.children.length) return;
    restartClass(g, 'fly');
    SND.santa();
    setTimeout(function () { g.classList.remove('fly'); }, 8300);
  }

  /* ---------------- Twitch EventSub ---------------- */
  var tw = { token: '', clientId: '', userId: '', ws: null, seen: {}, keepalive: 10, watchdog: null, retry: 0, stopped: false };

  function status(key, text) {
    statusLines[key] = text;
    var box = $('sg-status');
    if (!isEditor) { box.classList.remove('on'); return; }
    var lines = Object.keys(statusLines).map(function (k) { return statusLines[k]; }).filter(Boolean);
    box.innerHTML = lines.map(function (l) { return '<div>' + l.replace(/</g, '&lt;') + '</div>'; }).join('');
    box.classList.toggle('on', lines.length > 0 && fd.showStatus !== false);
  }

  function twitchStart() {
    tw.token = String(fd.twitchToken || '').trim().replace(/^oauth:/i, '');
    if (!tw.token) { status('tw', 'Twitch: токен не указан — награды за баллы не работают (чат работает)'); return; }
    fetch('https://id.twitch.tv/oauth2/validate', { headers: { Authorization: 'OAuth ' + tw.token } })
      .then(function (r) { if (!r.ok) throw new Error('bad'); return r.json(); })
      .then(function (j) {
        tw.clientId = j.client_id; tw.userId = j.user_id;
        if ((j.scopes || []).indexOf('channel:read:redemptions') < 0) {
          status('tw', 'Twitch: у токена нет доступа к наградам. Получи токен заново на странице входа.');
          return;
        }
        var days = j.expires_in ? Math.floor(j.expires_in / 86400) : null;
        status('exp', days !== null && days < 7 ? 'Twitch: токен истекает через ' + days + ' дн. — скоро получи новый' : '');
        connectWs('wss://eventsub.wss.twitch.tv/ws', true);
      })
      .catch(function () { status('tw', 'Twitch: токен недействителен или истёк. Получи новый на странице входа и вставь в настройки.'); });
  }

  function connectWs(url, needSubscribe) {
    var ws;
    try { ws = new WebSocket(url); } catch (e) { return retryWs(); }
    ws.onmessage = function (ev) {
      var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      var type = m.metadata && m.metadata.message_type;
      kick();
      if (type === 'session_welcome') {
        var old = tw.ws; tw.ws = ws; tw.retry = 0;
        if (old && old !== ws) { old.onclose = null; try { old.close(); } catch (e) {} }
        tw.keepalive = (m.payload.session.keepalive_timeout_seconds || 10);
        if (needSubscribe) subscribe(m.payload.session.id);
        else status('tw', 'Twitch: подключено, награды слушаются ✓');
      } else if (type === 'session_reconnect') {
        connectWs(m.payload.session.reconnect_url, false);
      } else if (type === 'notification') {
        var id = m.metadata.message_id;
        if (tw.seen[id]) return; tw.seen[id] = 1;
        var e = m.payload.event;
        if (m.payload.subscription.type === 'channel.channel_points_custom_reward_redemption.add' && e && e.reward) onReward(e.reward.title);
      } else if (type === 'revocation') {
        status('tw', 'Twitch: доступ отозван — получи новый токен.');
        tw.stopped = true;
      }
    };
    ws.onclose = function () { if (tw.ws === ws && !tw.stopped) { tw.ws = null; retryWs(); } };
    ws.onerror = function () {};
  }
  function kick() {
    clearTimeout(tw.watchdog);
    tw.watchdog = setTimeout(function () {
      if (tw.ws) { var w = tw.ws; tw.ws = null; w.onclose = null; try { w.close(); } catch (e) {} }
      retryWs();
    }, (tw.keepalive + 10) * 1000);
  }
  function retryWs() {
    if (tw.stopped) return;
    clearTimeout(tw.watchdog);
    var delay = Math.min(60, Math.pow(2, tw.retry++)) * 1000;
    status('tw', 'Twitch: переподключаюсь…');
    setTimeout(function () { connectWs('wss://eventsub.wss.twitch.tv/ws', true); }, delay);
  }
  function subscribe(sessionId) {
    fetch('https://api.twitch.tv/helix/eventsub/subscriptions', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + tw.token, 'Client-Id': tw.clientId, 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'channel.channel_points_custom_reward_redemption.add', version: '1',
        condition: { broadcaster_user_id: tw.userId }, transport: { method: 'websocket', session_id: sessionId } })
    }).then(function (r) {
      if (r.ok || r.status === 409) status('tw', 'Twitch: подключено, награды слушаются ✓');
      else if (r.status === 403) status('tw', 'Twitch: награды за баллы доступны только компаньонам/партнёрам, или токен выдан не владельцем канала.');
      else status('tw', 'Twitch: не удалось подписаться на награды (код ' + r.status + ').');
    }).catch(function () { status('tw', 'Twitch: ошибка сети при подписке.'); });
  }

  /* ---------------- позиция и масштаб ---------------- */
  function fitStage() {
    var w = window.innerWidth || 1920, h = window.innerHeight || 1080;
    var s = Math.min(w / 1920, h / 1080);
    $('sg-stage').style.transform = 'scale(' + s + ')';
  }
  function cornerTransform() {
    var s = +fd.globeScale || 0.6;
    var m = +fd.margin; if (isNaN(m)) m = 40;
    var h = (fd.showLabel === false ? 270 : 400) * s, w = 300 * s;
    var c = fd.corner || 'tr';
    var x = c.charAt(1) === 'r' ? 1920 - m - w : m;
    var y = c.charAt(0) === 'b' ? 1080 - m - h : m;
    return 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')';
  }
  var CENTER = 'translate(475px,400px) scale(1.3)';

  /* ---------------- праздник ---------------- */
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function topThree() {
    return Object.keys(S.users).map(function (k) { return S.users[k]; })
      .sort(function (a, b) { return b.c - a.c; }).slice(0, 3);
  }

  function cardHtml() {
    var lv = levelOf(S.count), good = lv >= 3;
    var cols = ['#FFFFFF', '#FFE8A3', '#B3C8F1', '#F4C3CF'];
    var star = 'M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z';
    var h = '';
    [[20, 40, 180], [1000, 20, 200], [420, 580, 150], [1040, 560, 160], [240, 10, 130], [800, 150, 140]].forEach(function (q, i) {
      var rays = '';
      for (var k = 0; k < 12; k++) {
        var a = k * Math.PI / 6 + i * 0.2, c = Math.cos(a), s = Math.sin(a);
        rays += '<line x1="' + (c * 26).toFixed(1) + '" y1="' + (s * 26).toFixed(1) + '" x2="' + (c * 70).toFixed(1) + '" y2="' + (s * 70).toFixed(1) + '" stroke="' + cols[i % 4] + '" stroke-width="4" stroke-linecap="round"/>' +
          '<circle cx="' + (c * 86).toFixed(1) + '" cy="' + (s * 86).toFixed(1) + '" r="4" fill="' + cols[(i + 1) % 4] + '"/>';
      }
      h += '<div class="sg-burst" style="left:' + q[0] + 'px;top:' + q[1] + 'px;width:' + q[2] + 'px;height:' + q[2] + 'px;animation-delay:' + (-(i * 0.41)).toFixed(2) + 's"><svg viewBox="-100 -100 200 200" width="100%" height="100%">' + rays + '</svg></div>';
    });
    for (var k = 0; k < 50; k++) {
      var sz = 12 + (k * 7) % 18;
      var p = k % 3 ? star : 'M6 3h12v18H6z';
      h += '<div class="sg-conf" style="left:' + ((k * 89 + 23) % 1220) + 'px;width:' + sz + 'px;height:' + sz + 'px;animation-duration:' + (4 + (k * 3) % 4) + 's;animation-delay:' + (-(k * 0.29) % 6).toFixed(2) + 's"><svg viewBox="0 0 24 24" width="100%" height="100%"><path d="' + p + '" fill="' + cols[k % 4] + '"/></svg></div>';
    }
    h += '<div class="sg-abs" style="left:0;right:0;top:34px;text-align:center;animation:sgDrop .7s .2s ease-out both">' +
      '<div class="sg-script" style="font-size:64px;line-height:1;color:#FFE8A3">спасибо, чат!</div>' +
      '<div class="sg-dr" style="margin-top:4px;font-size:76px;line-height:1;text-shadow:0 4px 0 rgba(42,47,110,.45)">' + (good ? NAMES[lv] + '!' : 'уютный стрим!') + '</div></div>';
    h += '<div class="sg-abs" style="left:40px;top:260px;width:330px;display:flex;flex-direction:column;gap:18px;animation:sgLeft .7s .5s ease-out both">' +
      '<div style="font-size:28px;color:#DCE6FA">' + (good ? 'шар дорос до ' + lv + ' уровня' : 'в следующий раз слепим снеговика') + '</div>' +
      '<div class="sg-stat"><b>' + S.count + '</b><span>сообщений за стрим</span></div>' +
      '<div class="sg-stat"><b>' + S.tree + '/' + TREE_MAX + '</b><span>украшений на ёлке</span></div>' +
      '<div class="sg-stat"><b>' + S.snowman + '/' + SNOW_MAX + '</b><span>вещей у снеговика</span></div></div>';
    var top = topThree();
    if (top.length) {
      h += '<div class="sg-abs" style="left:840px;top:250px;width:350px;animation:sgDrop .7s .6s ease-out both">' +
        '<div class="sg-dr" style="font-size:31px;white-space:nowrap">самые болтливые</div>' +
        '<div class="sg-script" style="font-size:38px;line-height:1;color:#FFE8A3">top chat</div></div>';
      var order = [1, 0, 2], heights = [270, 200, 150], delays = [0.7, 0.9, 1.1];
      h += '<div class="sg-abs" style="left:840px;top:340px;width:350px;height:400px;display:flex;align-items:flex-end;gap:10px">';
      order.forEach(function (i) {
        var u = top[i];
        if (!u) { h += '<div class="sg-col"></div>'; return; }
        var gold = i === 0;
        var band = gold ? '#FFE8A3' : i === 1 ? '#FFFFFF' : '#B3C8F1';
        var ss = gold ? 54 : 34;
        h += '<div class="sg-col"><div class="sg-who" style="animation-delay:' + (delays[i] + 0.4) + 's">' +
          '<div class="sg-spin" style="width:' + ss + 'px;height:' + ss + 'px"><svg viewBox="0 0 24 24" width="100%" height="100%"><path d="' + star + '" fill="' + band + '"/></svg></div>' +
          '<div class="sg-nick">' + esc(u.n) + '</div><div class="sg-cnt">' + u.c + ' сообщ.</div></div>' +
          '<div class="sg-step" style="height:' + heights[i] + 'px;animation-delay:' + delays[i] + 's;background:' + (gold ? 'rgba(255,232,163,.28)' : 'rgba(255,255,255,.16)') + '">' +
          '<i style="background:' + band + '"></i><b style="color:' + (gold ? '#FFE8A3' : '#FFFFFF') + '">' + (i + 1) + '</b></div></div>';
      });
      h += '</div>';
    }
    return h;
  }

  function openFinale() {
    clearTimeout(finaleTimer);
    finalePhase = 1;
    var gw = $('sg-globeWrap');
    gw.style.transform = CENTER;
    gw.classList.add('sg-center');
    $('sg-dim').classList.add('on');
    $('sg-label').classList.remove('sg-hidden');
    SND.finale();
    finaleTimer = setTimeout(function () {
      finalePhase = 2;
      var card = $('sg-card');
      card.innerHTML = cardHtml();
      card.classList.remove('closing');
      card.classList.add('on');
      setTimeout(bigSanta, 700);
      var auto = +fd.autoCloseSeconds || 0;
      if (auto > 0) finaleTimer = setTimeout(closeFinale, auto * 1000);
    }, 1250);
  }

  function closeFinale() {
    if (!finalePhase) return;
    clearTimeout(finaleTimer);
    var card = $('sg-card');
    card.classList.remove('on');
    card.classList.add('closing');
    finaleTimer = setTimeout(function () {
      card.classList.remove('closing');
      card.innerHTML = '';
      var gw = $('sg-globeWrap');
      gw.style.transform = cornerTransform();
      gw.classList.remove('sg-center');
      $('sg-dim').classList.remove('on');
      $('sg-label').classList.toggle('sg-hidden', fd.showLabel === false);
      finalePhase = 0;
    }, 700);
  }

  function resetAll() {
    S = freshState();
    lastMsgAt = {};
    render(false);
    storeSet(S);
  }

  /* ---------------- запуск ---------------- */
  function applySettings() {
    thresholds = [0, +fd.lv1 || 40, +fd.lv2 || 100, +fd.lv3 || 180, +fd.lv4 || 280, +fd.lv5 || 400];
    for (var i = 1; i < thresholds.length; i++) if (thresholds[i] <= thresholds[i - 1]) thresholds[i] = thresholds[i - 1] + 1;
    bots = String(fd.bots == null ? DEFAULT_BOTS : fd.bots).toLowerCase().split(/[\s,;]+/).filter(Boolean);
    var base = String(fd.fontsUrl || '').trim();
    if (base) {
      if (!/\/$/.test(base)) base += '/';
      var st = document.createElement('style');
      st.textContent = "@font-face{font-family:'SunaDruzhok';src:url('" + base + "Druzhok.otf')}" +
        "@font-face{font-family:'SunaHamiltone';src:url('" + base + "HamiltoneG.otf')}" +
        "@font-face{font-family:'SunaSouthern';src:url('" + base + "Southern-web.ttf')}";
      document.head.appendChild(st);
    }
    $('sg-label').classList.toggle('sg-hidden', fd.showLabel === false);
    var gw = $('sg-globeWrap');
    gw.classList.add('sg-noanim');
    gw.style.transform = cornerTransform();
    void gw.offsetWidth;
    gw.classList.remove('sg-noanim');
  }

  function start(fieldData, channel, editor) {
    fd = fieldData || {};
    channelLogin = String(channel || '').toLowerCase();
    isEditor = !!editor;
    buildGlobe();
    if (isEditor && !$('santa')) status('html', 'Во вкладке HTML старый код — замени её файлом snow-globe-HTML.html (там Санта и подарки).');
    applySettings();
    fitStage();
    window.addEventListener('resize', fitStage);
    // шар работает сразу, сохранённый прогресс подтягивается следом
    S = freshState();
    render(false);
    var loaded = false;
    function applySaved(saved) {
      if (loaded) return; loaded = true;
      var hours = +fd.autoResetHours; if (isNaN(hours)) hours = 4;
      if (saved && typeof saved === 'object' && saved.count != null && !(hours > 0 && Date.now() - (saved.last || 0) > hours * 3600 * 1000)) {
        var cur = S;
        S = freshState();
        for (var k in saved) S[k] = saved[k];
        if (!Array.isArray(S.ballColors) || S.ballColors.length !== BALL_COLORS.length) S.ballColors = BALL_COLORS.slice();
        if (!Array.isArray(S.lightColors) || S.lightColors.length !== LIGHT_DEFAULT.length) S.lightColors = LIGHT_DEFAULT.slice();
        if (!Array.isArray(S.gifts)) S.gifts = [];
        if (typeof S.giftNext !== 'number') S.giftNext = 0;
        if (!S.users || typeof S.users !== 'object') S.users = {};
        // всё, что успело случиться до загрузки, добавляем сверху
        S.count += cur.count; S.tree = Math.min(TREE_MAX, S.tree + cur.tree); S.snowman = Math.min(SNOW_MAX, S.snowman + cur.snowman);
        for (var u in cur.users) { if (S.users[u]) S.users[u].c += cur.users[u].c; else S.users[u] = cur.users[u]; }
        render(false);
      } else {
        save();
      }
    }
    try {
      var p = storeGet();
      if (p && p.then) p.then(applySaved, function () { applySaved(null); });
      else applySaved(p);
    } catch (e) { applySaved(null); }
    setTimeout(function () { applySaved(null); }, 4000);
    if (isEditor) status('dbg', 'шар запущен · событий пока не было · сообщений в шаре: ' + S.count);
    twitchStart();
  }

  function onButton(field) {
    if (!S) return;
    if (field === 'testMsg') {
      var lv = levelOf(S.count);
      var need = lv >= 5 ? 10 : thresholds[lv + 1] - S.count;
      for (var i = 0; i < need; i++) addMessage('test_' + (i % 4), 'тест_' + (i % 4));
    }
    if (field === 'testTree') rewardTree();
    if (field === 'testSnowman') rewardSnowman();
    if (field === 'testFish') rewardFish();
    if (field === 'testShake') rewardShake();
    if (field === 'testSanta') santaTrigger();
    if (field === 'testFinale') { finalePhase ? closeFinale() : openFinale(); }
    if (field === 'resetGlobe') resetAll();
  }

  /* ---------------- события StreamElements ---------------- */
  function showError(where, e) {
    isEditor = true;
    status('err', 'Ошибка (' + where + '): ' + (e && e.message ? e.message : e));
    var box = $('sg-status'); if (box) box.classList.add('on');
  }
  window.addEventListener('error', function (e) { showError('скрипт', e.message); });

  window.addEventListener('onWidgetLoad', function (obj) {
    try {
      var d = obj.detail || {};
      var ch = d.channel || {};
      start(d.fieldData, ch.username, d.overlay && d.overlay.isEditorMode);
    } catch (e) { showError('запуск', e); }
  });

  window.addEventListener('onEventReceived', function (obj) {
    try {
      var d = obj.detail || {};
      if (!S) return;
      var ev = d.event || {};
      var listener = d.listener || ev.listener;
      if (isEditor) {
        evCount++;
        status('dbg', 'событий получено: ' + evCount + ' · последнее: ' + listener + (ev.field ? ' / ' + ev.field : '') + ' · сообщений в шаре: ' + S.count);
      }
      if (listener === 'message') onChat(ev.data);
      else if (listener === 'widget-button') onButton(ev.field);
      else if (listener === 'follower-latest') { if (fd.santaFollow !== false) santaTrigger(); }
      else if (listener === 'raid-latest') { if (fd.santaRaid !== false) santaTrigger(); }
      else if (listener === 'subscriber-latest') { if (fd.santaSub !== false && !ev.isCommunityGift) santaTrigger(); }
    } catch (e) { showError('событие', e); }
  });

  // для проверки вне StreamElements
  window.__sunaGlobe = { start: start, chat: onChat, reward: onReward, button: onButton, state: function () { return S; },
    open: openFinale, close: closeFinale, santa: santaTrigger };
})();

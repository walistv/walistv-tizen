/* Screens. Each returns { el, onKey(name), enter(), leave(), scope() }. */
var Screens = (function () {
  var el = U.el;

  /* ---------- Shared pieces ---------- */

  /* Icons are inline SVG: TV fonts often have no emoji. */
  var ICONS = {
    home: 'M12 3 2 11h3v9h6v-6h2v6h6v-9h3z',
    live: 'M3 6h18v12H3zm2 2v8h14V8zm4-5 3 3 3-3',
    movies: 'M4 5h16v14H4zm2 2v2h2V7zm10 0v2h2V7zM6 15v2h2v-2zm10 0v2h2v-2zM10 9v6l5-3z',
    series: 'M6 4h14v14H6zm2 2v10h10V6zM2 8h2v12h12v2H2zm9 1v6l5-3z',
    favorites: 'M12 2l3 7h7l-5.5 4.5L18.5 21 12 16.5 5.5 21l2-7.5L2 9h7z',
    playlists: 'M3 5h13v2H3zm0 5h13v2H3zm0 5h9v2H3zm12 0v6l6-3z',
    search: 'M10 3a7 7 0 1 0 4.2 12.6L20 21.4l1.4-1.4-5.8-5.8A7 7 0 0 0 10 3zm0 2a5 5 0 1 1 0 10 5 5 0 0 1 0-10z',
    settings: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zm9 5v-2l-2.2-.5a7 7 0 0 0-.8-1.9l1.2-1.9-1.4-1.4-1.9 1.2a7 7 0 0 0-1.9-.8L13 3h-2l-.5 2.2a7 7 0 0 0-1.9.8L6.7 4.8 5.3 6.2l1.2 1.9a7 7 0 0 0-.8 1.9L3 11v2l2.2.5c.2.7.4 1.3.8 1.9l-1.2 1.9 1.4 1.4 1.9-1.2c.6.4 1.2.6 1.9.8L11 21h2l.5-2.2c.7-.2 1.3-.4 1.9-.8l1.9 1.2 1.4-1.4-1.2-1.9c.4-.6.6-1.2.8-1.9z'
  };
  function icon(name, size) {
    var span = el('span', 'ico');
    span.innerHTML = '<svg width="' + (size || 34) + '" height="' + (size || 34) + '" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" d="' + ICONS[name] + '"/></svg>';
    return span;
  }

  var RAIL = [
    { id: 'home', label: 'Home' },
    { id: 'live', label: 'Live TV' },
    { id: 'movies', label: 'Movies' },
    { id: 'series', label: 'Series' },
    { id: 'favorites', label: 'Favorites' },
    { id: 'playlists', label: 'Playlists' },
    { id: 'search', label: 'Search' }
  ];

  function rail(currentId) {
    var box = el('div', 'rail');
    box.appendChild(el('div', 'logo'));
    var first = null;
    for (var i = 0; i < RAIL.length; i++) {
      (function (item) {
        var b = el('div', 'item' + (item.id === currentId ? ' current' : ''));
        b.appendChild(icon(item.id));
        b.appendChild(document.createTextNode(item.label));
        b.setAttribute('data-rail', item.id);
        Nav.button(b, function () { if (item.id !== currentId) App.open(item.id); });
        box.appendChild(b);
        if (item.id === currentId) first = b;
      })(RAIL[i]);
    }
    var bottom = el('div', 'bottom');
    var s = el('div', 'item' + (currentId === 'settings' ? ' current' : ''));
    s.appendChild(icon('settings'));
    s.appendChild(document.createTextNode('Settings'));
    s.setAttribute('data-rail', 'settings');
    Nav.button(s, function () { if (currentId !== 'settings') App.open('settings'); });
    bottom.appendChild(s);
    box.appendChild(bottom);
    box._current = first || s;
    return box;
  }

  function logoImg(url) {
    if (!url) return null;
    var img = document.createElement('img');
    img.onerror = function () { img.style.visibility = 'hidden'; };
    img.src = url;
    return img;
  }

  function kindLabel(k) { return k === M3U.MOVIE ? 'Movie' : k === M3U.SERIES ? 'Series' : 'Live'; }

  /* ---------- First run: connect and wait for a playlist ---------- */

  function setup() {
    var root = el('div', 'screen');
    var wrap = el('div', 'center-wrap');
    var big = el('div', 'logo-big');
    big.style.cssText = 'width:110px;height:110px;border-radius:28px;background:#2e8bff;margin:0 auto;position:relative';
    var tri = el('div');
    tri.style.cssText = 'position:absolute;left:42px;top:30px;border-left:36px solid #fff;border-top:25px solid transparent;border-bottom:25px solid transparent';
    big.appendChild(tri);
    wrap.appendChild(big);
    wrap.appendChild(el('h1', '', 'Welcome to WalisTV'));
    wrap.appendChild(el('div', 'sub', 'Scan the QR code with your phone and add your playlist. WalisTV opens it here automatically.'));

    var card = el('div', 'card setup-card');
    var row = el('div', 'setup-row');
    var left = el('div');
    left.style.width = '330px';
    var qrBox = el('div', 'qr');
    left.appendChild(qrBox);
    var right = el('div');
    var idBox = el('div', 'box');
    idBox.appendChild(el('div', 'label', 'DEVICE ID'));
    var idValue = el('div', 'value', '…');
    idBox.appendChild(idValue);
    right.appendChild(idBox);
    right.appendChild(el('div', 'muted', '1. Scan the QR code, or open walistv.com/dashboard on your phone or computer.'));
    right.appendChild(el('div', 'muted', '2. Check that the Device ID matches the one above.'));
    right.appendChild(el('div', 'muted', '3. Add your playlist URL.'));
    var status = el('div', 'waiting');
    right.appendChild(status);
    row.appendChild(left); row.appendChild(right);
    card.appendChild(row);
    var actions = el('div');
    actions.style.marginTop = '26px';
    var skip = Nav.button(el('div', 'btn', 'Continue without a playlist'), function () { stop(); App.afterSetup(); });
    var retry = Nav.button(el('div', 'btn primary hidden', 'Try again'), function () { start(); });
    // Two public test streams (Apple and Mux sample videos), so anyone, including a store reviewer, can try the app
    // right away without a phone. WalisTV itself provides no content.
    var demo = Nav.button(el('div', 'btn', 'Try a demo playlist (test streams)'), function () { stop(); App.loadDemo(); });
    actions.appendChild(retry); actions.appendChild(demo); actions.appendChild(skip);
    card.appendChild(actions);
    wrap.appendChild(card);
    root.appendChild(wrap);

    var poll = null, startedAt = 0, checking = false;

    function setStatus(text, spinning) {
      U.clear(status);
      if (spinning) status.appendChild(el('span', 'spinner'));
      status.appendChild(document.createTextNode(text));
    }
    function stop() { if (poll) clearInterval(poll); poll = null; }

    function showDevice() {
      var id = Store.get('device_id', '');
      idValue.textContent = id || '…';
      if (id) U.qr(qrBox, Api.dashboardUrl(id), 260);
    }

    function check() {
      if (checking) return;
      if (Date.now() - startedAt > 10 * 60 * 1000) {
        stop();
        setStatus('No playlist yet. Add one on your phone, then select Try again.', false);
        retry.className = retry.className.replace(' hidden', '');
        return;
      }
      checking = true;
      Api.playlists().then(function (list) {
        checking = false;
        if (list.length) { stop(); setStatus('Playlist added. Opening WalisTV…', true); App.afterSetup(list); }
      }, function () { checking = false; });
    }

    function waitForPlaylist() {
      retry.className = 'btn primary hidden f';
      setStatus('Waiting for your playlist… WalisTV opens it automatically once you add it.', true);
      startedAt = Date.now();
      stop();
      check();
      poll = setInterval(check, 5000);
    }

    function start() {
      retry.className = 'btn primary hidden f';
      setStatus('Connecting this TV…', true);
      var expires = Store.get('pairing_expires', 0);
      var needRegister = !Store.get('device_id', '') || !Store.get('pairing_code', '') || Date.now() > expires;
      var chain = needRegister ? Api.register() : Promise.resolve();
      chain.then(function () {
        showDevice();
        return Api.pair();
      }).then(function () {
        waitForPlaylist();
      }, function (err) {
        // An expired or used code: get a new one once.
        if (!needRegister && err && err.status && err.status < 500) {
          Store.remove('pairing_code');
          return start();
        }
        setStatus((err && err.message) || 'Could not connect this TV.', false);
        retry.className = retry.className.replace(' hidden', '');
        Nav.focus(retry);
      });
    }

    return {
      el: root,
      enter: function () { showDevice(); Nav.focus(skip); start(); },
      leave: stop,
      onKey: function (name) { if (name === 'back') { App.exitPrompt(); return true; } return false; }
    };
  }

  /* ---------- Home ---------- */

  function tileRow(items, empty) {
    var row = el('div', 'row');
    if (!items.length) { var e = el('div', 'muted', empty); e.style.cssText = 'padding-top:30px'; row.appendChild(e); return row; }
    for (var i = 0; i < items.length && i < 12; i++) {
      (function (item) {
        var t = el('div', 'tile');
        t.appendChild(el('div', 't', item.n));
        t.appendChild(el('div', 's', kindLabel(item.k) + (item.p ? ' · ' + item.p : '')));
        Nav.button(t, function () { App.playEntry(item); });
        row.appendChild(t);
      })(items[i]);
    }
    return row;
  }

  function home() {
    var root = el('div', 'screen');
    var r = rail('home');
    root.appendChild(r);
    var content = el('div', 'content');
    var hero = el('div', 'hero');
    var recent = Store.recent();
    var last = recent[0];
    hero.appendChild(el('div', 'kicker', last ? 'CONTINUE WATCHING' : 'WELCOME TO WALISTV'));
    hero.appendChild(el('h2', '', last ? last.n : 'Your content. Your way.'));
    hero.appendChild(el('p', '', last ? (last.p || kindLabel(last.k)) : 'Add your own playlist, then watch it in one simple player.'));
    var main = Nav.button(el('div', 'btn primary', last ? '▶ Resume' : 'My Playlists'), function () {
      if (last) App.playEntry(last); else App.open('playlists');
    });
    hero.appendChild(main);
    hero.appendChild(Nav.button(el('div', 'btn', 'Live TV'), function () { App.open('live'); }));
    content.appendChild(hero);
    content.appendChild(el('div', 'section-title', 'Continue Watching'));
    content.appendChild(tileRow(recent.slice(1), 'Nothing yet. What you watch appears here.'));
    content.appendChild(el('div', 'section-title', 'Favorites'));
    content.appendChild(tileRow(Store.favorites(), 'While watching, press ▲ (Up) and select Add to favorites.'));
    root.appendChild(content);
    var foot = el('div', 'foot');
    foot.style.left = '230px';
    foot.textContent = 'Device ID ' + Store.get('device_id', '') +
      '   ·   WalisTV is a media player only. No channels or subscriptions included.';
    root.appendChild(foot);
    return {
      el: root,
      enter: function () { Nav.focus(main); },
      onKey: function (name) { if (name === 'back') { App.exitPrompt(); return true; } return false; }
    };
  }

  /* ---------- Live TV: categories | channels | preview ---------- */

  function live() {
    // Transparent: the preview video is drawn behind the page.
    var root = el('div', 'screen see-through');
    root.appendChild(rail('live'));
    var cats = App.categories(M3U.LIVE);
    var c1 = el('div', 'col'); c1.style.cssText = 'left:170px;width:390px;background:#0d1119';
    c1.appendChild(el('div', 'col-head', 'Categories'));
    var catBox = el('div', 'vlist'); c1.appendChild(catBox);
    var c2 = el('div', 'col'); c2.style.cssText = 'left:560px;width:560px;background:#07090f';
    var head2 = el('div', 'col-head', 'Channels'); c2.appendChild(head2);
    var chBox = el('div', 'vlist'); c2.appendChild(chBox);
    var c3 = el('div', 'col'); c3.style.cssText = 'left:1120px;right:0;overflow:hidden;padding:0 40px 0 30px';
    var preview = el('div', 'preview');
    preview.style.boxShadow = '0 0 0 3000px #07090f';
    var pmsg = el('div', 'preview-msg', 'Select a channel to preview it here.');
    preview.appendChild(pmsg);
    c3.appendChild(preview);
    var info = el('div', 'preview-info');
    var infoT = el('div', 't', ''); var infoS = el('div', 'muted', '');
    info.appendChild(infoT); info.appendChild(infoS);
    var hint = el('div', 'muted', 'OK: preview  ·  OK again: fullscreen  ·  ▲ in the player: add to favorites');
    hint.style.cssText = 'margin-top:18px;font-size:21px';
    info.appendChild(hint);
    c3.appendChild(info);
    root.appendChild(c1); root.appendChild(c2); root.appendChild(c3);

    var currentCat = Store.get('live_cat', 0);
    if (currentCat >= cats.length) currentCat = 0;

    var chList = new Nav.VList(chBox, {
      rowHeight: 76,
      empty: App.channelsLoaded() ? 'No live channels in this category.' : 'No playlist loaded. Add a playlist from your phone (Settings shows the QR code).',
      render: function (ch, i, row) {
        row.appendChild(el('span', 'num', i + 1));
        var img = logoImg(ch.l); if (img) row.appendChild(img);
        row.appendChild(document.createTextNode(ch.n));
        if (Player.currentUrl() === ch.u) row.className += ' current';
      },
      onSelect: function (ch, i) {
        if (Player.currentUrl() === ch.u) App.openPlayer(chList.items, i, true);
        else previewChannel(ch);
      },
      onSide: function (dir) { if (dir === 'left') { Nav.focus(catBox); return true; } return false; }
    });
    var catList = new Nav.VList(catBox, {
      rowHeight: 76,
      render: function (cat, i, row) {
        row.appendChild(el('span', 'cnt', cat.items.length));
        row.appendChild(document.createTextNode(cat.name));
        if (i === currentCat) row.className += ' current';
      },
      onMove: function (cat, i) { currentCat = i; Store.set('live_cat', i); showCat(); },
      onSelect: function () { Nav.focus(chBox); },
      onSide: function (dir) { if (dir === 'right') { Nav.focus(chBox); return true; } if (dir === 'left') { Nav.focus(root.querySelector('[data-rail=live]')); return true; } return false; }
    });

    function showCat() {
      var cat = cats[currentCat] || { name: 'All', items: [] };
      head2.textContent = cat.name + ' · ' + cat.items.length;
      var idx = 0, url = Player.currentUrl();
      for (var i = 0; i < cat.items.length; i++) if (cat.items[i].u === url) { idx = i; break; }
      chList.setItems(cat.items, idx);
    }

    function previewRect() { return U.rectOf(preview); }

    function previewChannel(ch) {
      infoT.textContent = ch.n; infoS.textContent = ch.g;
      pmsg.textContent = 'Loading…';
      App.play(ch, { rect: previewRect(), list: chList.items, onReady: function () { pmsg.textContent = ''; }, onError: function (m) { pmsg.textContent = m; } });
      chList.render();
    }

    return {
      el: root,
      enter: function () {
        catList.setItems(cats, currentCat);
        showCat();
        var url = Player.currentUrl();
        if (url) {
          // Back from fullscreen: keep playing in the preview.
          Player.setRect(previewRect());
          var ch = chList.current(); if (ch && ch.u === url) { infoT.textContent = ch.n; infoS.textContent = ch.g; pmsg.textContent = ''; }
        }
        Nav.focus(chList.items.length ? chBox : catBox);
      },
      leave: function (toPlayer) { if (!toPlayer) App.stopPlayback(); },
      onKey: function (name) {
        if (name === 'back') { App.open('home'); return true; }
        if (name === 'playpause' || name === 'play' || name === 'pause') { Player.toggle(); return true; }
        return false;
      }
    };
  }

  /* ---------- Movies / Series: categories | posters ---------- */

  function browse(kind) {
    var id = kind === M3U.MOVIE ? 'movies' : 'series';
    var root = el('div', 'screen');
    root.appendChild(rail(id));
    var cats = App.categories(kind);
    var c1 = el('div', 'col'); c1.style.cssText = 'left:170px;width:390px;background:#0d1119';
    c1.appendChild(el('div', 'col-head', 'Categories'));
    var catBox = el('div', 'vlist'); c1.appendChild(catBox);
    var c2 = el('div', 'col'); c2.style.cssText = 'left:560px;right:0';
    var head2 = el('div', 'col-head', ''); c2.appendChild(head2);
    var grid = el('div', 'vgrid'); c2.appendChild(grid);
    root.appendChild(c1); root.appendChild(c2);
    var currentCat = Store.get(id + '_cat', 0);
    if (currentCat >= cats.length) currentCat = 0;

    var posters = new Nav.VGrid(grid, {
      columns: 5, cellWidth: 260, rowHeight: 410,
      empty: App.channelsLoaded() ? 'Nothing in this category.' : 'No playlist loaded.',
      render: function (ch, i, cell) {
        var box = el('div', 'img');
        var img = logoImg(ch.l);
        if (img) box.appendChild(img); else box.textContent = (ch.n || '?').charAt(0).toUpperCase();
        cell.appendChild(box);
        cell.appendChild(el('div', 't', ch.n));
      },
      onSelect: function (ch, i) { App.openPlayer(posters.items, i, false); }
    });
    var catList = new Nav.VList(catBox, {
      rowHeight: 76,
      render: function (cat, i, row) {
        row.appendChild(el('span', 'cnt', cat.items.length));
        row.appendChild(document.createTextNode(cat.name));
        if (i === currentCat) row.className += ' current';
      },
      onMove: function (cat, i) { currentCat = i; Store.set(id + '_cat', i); showCat(); },
      onSelect: function () { Nav.focus(grid); },
      onSide: function (dir) { if (dir === 'right') { Nav.focus(grid); return true; } if (dir === 'left') { Nav.focus(root.querySelector('[data-rail=' + id + ']')); return true; } return false; }
    });
    function showCat() {
      var cat = cats[currentCat] || { name: '', items: [] };
      head2.textContent = (kind === M3U.MOVIE ? 'Movies' : 'Series') + ' · ' + cat.name + ' · ' + cat.items.length;
      posters.setItems(cat.items, 0);
    }
    return {
      el: root,
      enter: function () { catList.setItems(cats, currentCat); showCat(); Nav.focus(posters.items.length ? grid : catBox); },
      onKey: function (name) {
        if (name === 'back') { App.open('home'); return true; }
        if (name === 'left' && Nav.current() === grid) { Nav.focus(catBox); return true; }
        return false;
      }
    };
  }

  /* ---------- Favorites ---------- */

  function favorites() {
    var root = el('div', 'screen');
    root.appendChild(rail('favorites'));
    var c = el('div', 'col'); c.style.cssText = 'left:170px;right:0;padding:0 40px';
    c.appendChild(el('div', 'col-head', 'Favorites'));
    var box = el('div', 'vlist'); c.appendChild(box);
    root.appendChild(c);
    var list = new Nav.VList(box, {
      rowHeight: 76,
      empty: 'No favorites yet. While watching, press ▲ (Up) and select Add to favorites.',
      render: function (item, i, row) {
        row.appendChild(el('span', 'num', i + 1));
        var img = logoImg(item.l); if (img) row.appendChild(img);
        row.appendChild(document.createTextNode(item.n));
        row.appendChild(el('span', 'cnt', kindLabel(item.k) + (item.p ? ' · ' + item.p : '')));
      },
      onSelect: function (item) { App.playEntry(item); },
      onSide: function (dir) { if (dir === 'left') { Nav.focus(root.querySelector('[data-rail=favorites]')); return true; } return false; }
    });
    return {
      el: root,
      enter: function () { list.setItems(Store.favorites(), 0); Nav.focus(list.items.length ? box : root.querySelector('[data-rail=favorites]')); },
      onKey: function (name) { if (name === 'back') { App.open('home'); return true; } return false; }
    };
  }

  /* ---------- Playlists ---------- */

  function playlists() {
    var root = el('div', 'screen');
    root.appendChild(rail('playlists'));
    var c1 = el('div', 'col'); c1.style.cssText = 'left:170px;width:980px;padding:0 30px';
    c1.appendChild(el('div', 'col-head', 'My Playlists'));
    var box = el('div', 'vlist'); box.style.bottom = '130px'; c1.appendChild(box);
    var actions = el('div'); actions.style.cssText = 'position:absolute;left:42px;bottom:36px';
    var refresh = Nav.button(el('div', 'btn', 'Refresh'), function () {
      App.refreshPlaylists(false).then(function () { App.open('playlists'); });
    });
    actions.appendChild(refresh);
    c1.appendChild(actions);

    var c2 = el('div', 'col'); c2.style.cssText = 'left:1150px;right:0;padding:40px 50px 0 30px';
    var card = el('div', 'card');
    card.style.textAlign = 'center';
    var qrBox = el('div', 'qr'); qrBox.style.margin = '0 auto 22px';
    card.appendChild(qrBox);
    card.appendChild(el('div', '', 'Add, rename or remove playlists'));
    var hint = el('div', 'muted', 'Scan with your phone to open the WalisTV Dashboard. New playlists appear here after Refresh.');
    hint.style.cssText = 'margin-top:10px;font-size:22px;line-height:1.4';
    card.appendChild(hint);
    var idLine = el('div', 'muted', 'Device ID ' + Store.get('device_id', ''));
    idLine.style.cssText = 'margin-top:18px;font-size:22px';
    card.appendChild(idLine);
    c2.appendChild(card);
    root.appendChild(c1); root.appendChild(c2);

    var list = new Nav.VList(box, {
      rowHeight: 92,
      empty: 'No playlist yet. Scan the QR code with your phone and add your playlist URL, then select Refresh.',
      render: function (pl, i, row) {
        row.style.height = '84px'; row.style.lineHeight = '84px';
        var active = App.currentPlaylist() && App.currentPlaylist().id === pl.id;
        row.appendChild(el('span', 'num', i + 1));
        row.appendChild(document.createTextNode(pl.name || 'Playlist'));
        var tags = [];
        if (pl.is_pin_protected) tags.push('PIN');
        if (active) tags.push(App.channels().length + ' items · Active');
        if (tags.length) row.appendChild(el('span', 'cnt', tags.join('  ·  ')));
        if (active) row.className += ' current';
      },
      onSelect: function (pl) {
        if (App.currentPlaylist() && App.currentPlaylist().id === pl.id) { App.open('live'); return; }
        App.loadPlaylist(pl, true);
      },
      onSide: function (dir) {
        if (dir === 'left') { Nav.focus(root.querySelector('[data-rail=playlists]')); return true; }
        return false;
      }
    });

    return {
      el: root,
      enter: function () {
        U.qr(qrBox, Api.dashboardUrl(Store.get('device_id', '')), 260);
        var items = App.playlists(), idx = 0;
        for (var i = 0; i < items.length; i++) if (App.currentPlaylist() && items[i].id === App.currentPlaylist().id) idx = i;
        list.setItems(items, idx);
        Nav.focus(items.length ? box : refresh);
      },
      onKey: function (name) {
        if (name === 'back') { App.open('home'); return true; }
        if (name === 'down' && Nav.current() === box && list.index >= list.items.length - 1) { Nav.focus(refresh); return true; }
        if (name === 'up' && Nav.current() === refresh && list.items.length) { Nav.focus(box); return true; }
        return false;
      }
    };
  }

  /* ---------- Search ---------- */

  function search() {
    var root = el('div', 'screen');
    root.appendChild(rail('search'));
    var c = el('div', 'col'); c.style.cssText = 'left:170px;right:0;padding:40px 40px 0';
    var input = document.createElement('input');
    input.className = 'search-input f';
    input.type = 'text';
    input.placeholder = 'Search channels, movies and series';
    c.appendChild(input);
    var count = el('div', 'muted', ''); count.style.margin = '18px 0 0'; c.appendChild(count);
    var box = el('div', 'vlist'); box.style.top = '170px'; c.appendChild(box);
    root.appendChild(c);
    var results = new Nav.VList(box, {
      rowHeight: 76,
      empty: 'Type at least 2 letters.',
      render: function (ch, i, row) {
        var img = logoImg(ch.l); if (img) row.appendChild(img);
        row.appendChild(document.createTextNode(ch.n));
        row.appendChild(el('span', 'cnt', kindLabel(ch.k) + ' · ' + ch.g));
      },
      onSelect: function (ch, i) { App.openPlayer(results.items, i, ch.k === M3U.LIVE); }
    });
    var timer = null;
    function run() {
      var q = (input.value || '').toLowerCase().trim();
      if (q.length < 2) { results.setItems([], 0); count.textContent = ''; return; }
      var all = App.channels(), out = [];
      for (var i = 0; i < all.length && out.length < 500; i++) if (all[i].s.indexOf(q) >= 0) out.push(all[i]);
      results.setItems(out, 0);
      count.textContent = out.length >= 500 ? 'First 500 results' : out.length + ' results';
    }
    input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(run, 350); });
    input._comp = {
      onKey: function (name) {
        if (name === 'down') { if (results.items.length) { try { input.blur(); } catch (e) {} Nav.focus(box); } return true; }
        if (name === 'enter') { try { input.focus(); } catch (e2) {} return true; }
        if (name === 'back') { if (document.activeElement === input) { try { input.blur(); } catch (e3) {} return true; } return false; }
        return false;
      }
    };
    return {
      el: root,
      enter: function () { Nav.focus(input); },
      onKey: function (name) {
        if (name === 'back') { App.open('home'); return true; }
        if (name === 'up' && Nav.current() === box && results.index === 0) { Nav.focus(input); return true; }
        return false;
      }
    };
  }

  /* ---------- Settings ---------- */

  function settings() {
    var root = el('div', 'screen');
    root.appendChild(rail('settings'));
    var content = el('div', 'content');
    content.appendChild(el('div', 'section-title', 'Settings'));
    var card = el('div', 'card');
    var row = el('div', 'setup-row');
    var left = el('div'); left.style.width = '330px';
    var qrBox = el('div', 'qr'); left.appendChild(qrBox);
    var right = el('div');
    right.appendChild(el('div', 'label', 'DEVICE ID'));
    right.appendChild(el('div', 'value', Store.get('device_id', '—')));
    right.appendChild(el('div', 'muted', 'Scan to open the WalisTV Dashboard and manage your playlists.'));
    row.appendChild(left); row.appendChild(right); card.appendChild(row);
    content.appendChild(card);

    var plTitle = el('div', 'section-title', 'Playlists'); plTitle.style.marginTop = '34px';
    content.appendChild(plTitle);
    var plRow = el('div');
    var lists = App.playlists();
    var firstBtn = null;
    if (!lists.length) plRow.appendChild(el('div', 'muted', 'No playlist yet. Scan the QR code above to add one.'));
    for (var i = 0; i < lists.length; i++) {
      (function (pl) {
        var active = App.currentPlaylist() && App.currentPlaylist().id === pl.id;
        var b = Nav.button(el('div', 'btn' + (active ? ' primary' : ''), (active ? '✓ ' : '') + (pl.name || 'Playlist')), function () { App.loadPlaylist(pl, true); });
        plRow.appendChild(b);
        if (!firstBtn) firstBtn = b;
      })(lists[i]);
    }
    var refresh = Nav.button(el('div', 'btn', 'Refresh playlists'), function () { App.refreshPlaylists(true); });
    plRow.appendChild(refresh);
    if (App.regionsAvailable().length) {
      var countries = Nav.button(el('div', 'btn', 'Choose countries'), function () { App.openRegionsPicker(function () { App.open('live'); }); });
      plRow.appendChild(countries);
    }
    content.appendChild(plRow);

    var kv = el('div', 'kv');
    function pair(k, v) { var r = el('div'); r.appendChild(el('span', '', k)); r.appendChild(el('span', '', v)); kv.appendChild(r); }
    pair('Version', '1.0.0 (Samsung TV)');
    pair('Player', Player.native ? 'Samsung AVPlay' : 'Browser (test mode)');
    pair('Privacy Policy', 'walistv.com/privacy-policy');
    pair('Support', 'info@walistv.com');
    content.appendChild(kv);
    var note = el('div', 'muted', 'WalisTV is a media player only. It does not provide channels, playlists or subscriptions.');
    note.style.marginTop = '24px';
    content.appendChild(note);
    root.appendChild(content);
    return {
      el: root,
      enter: function () { U.qr(qrBox, Api.dashboardUrl(Store.get('device_id', '')), 260); Nav.focus(firstBtn || refresh); },
      onKey: function (name) { if (name === 'back') { App.open('home'); return true; } return false; }
    };
  }

  /* ---------- Choose countries (Live TV) ---------- */

  function regions(available, chosen, onDone) {
    var root = el('div', 'screen');
    var wrap = el('div', 'center-wrap');
    wrap.appendChild(el('h1', '', 'Which countries do you want?'));
    wrap.appendChild(el('div', 'sub', "Other countries are hidden from Live TV. You can change this any time in Settings."));
    var card = el('div', 'card'); card.style.cssText = 'text-align:left;width:900px;margin:30px auto 0';
    var box = el('div'); box.style.cssText = 'max-height:560px;overflow-y:auto';
    card.appendChild(box);
    wrap.appendChild(card);
    root.appendChild(wrap);

    var checked = {};
    if (chosen) { for (var k in chosen) if (chosen[k]) checked[k] = true; }
    else { for (var i = 0; i < available.length; i++) checked[available[i].code] = true; }

    var rows = [];
    function row(labelText, codeOrAll) {
      var r = el('div', 'btn region-row');
      r.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:10px';
      var mark = el('span', '', '');
      var text = el('span', '', labelText);
      r.appendChild(text); r.appendChild(mark);
      function refresh() {
        var on = codeOrAll === 'all' ? isAllChecked() : !!checked[codeOrAll];
        mark.textContent = on ? '✓' : '';
      }
      var b = Nav.button(r, function () {
        if (codeOrAll === 'all') { for (var j = 0; j < available.length; j++) checked[available[j].code] = true; }
        else { if (checked[codeOrAll]) delete checked[codeOrAll]; else checked[codeOrAll] = true; }
        for (var ri = 0; ri < rows.length; ri++) rows[ri]();
      });
      rows.push(refresh);
      refresh();
      box.appendChild(b);
      return b;
    }
    function isAllChecked() {
      for (var i2 = 0; i2 < available.length; i2++) if (!checked[available[i2].code]) return false;
      return true;
    }

    var first = row('All countries', 'all');
    for (var i = 0; i < available.length; i++) {
      var code = available[i].code;
      var label = (Regions.labels[code] || code) + ' (' + code + ')  ·  ' + available[i].count + ' categories';
      row(label, code);
    }

    var actions = el('div'); actions.style.marginTop = '20px';
    var done = Nav.button(el('div', 'btn primary', 'Done'), function () {
      var codes = [];
      for (var c in checked) if (checked[c]) codes.push(c);
      if (!codes.length) for (var i3 = 0; i3 < available.length; i3++) codes.push(available[i3].code);
      onDone(codes);
    });
    actions.appendChild(done);
    card.appendChild(actions);

    return {
      el: root,
      enter: function () { Nav.focus(first); },
      onKey: function (name) { if (name === 'back') { App.open('home'); return true; } return false; }
    };
  }

  /* ---------- Fullscreen player ---------- */

  function player(list, index, isLive) {
    var root = el('div', 'screen see-through');
    var ui = el('div', 'player-ui');
    var top = el('div', 'player-top');
    var title = el('span', '', '');
    var favMark = el('span', '', '');
    favMark.style.cssText = 'color:#ffc857;margin-left:18px';
    top.appendChild(title); top.appendChild(favMark);
    var bottom = el('div', 'player-bottom');
    var bar = el('div', 'bar'); var fill = el('div', 'fill'); bar.appendChild(fill);
    var times = el('div', 'times'); var tl = el('span', '', ''); var tr = el('span', 'r', '');
    times.appendChild(tl); times.appendChild(tr);
    var controls = el('div'); controls.style.marginTop = '18px';
    var favBtn = Nav.button(el('div', 'btn', 'Add to favorites'), function () { toggleFav(); });
    var exitBtn = Nav.button(el('div', 'btn', 'Close'), function () { App.back(); });
    controls.appendChild(favBtn); controls.appendChild(exitBtn);
    var hint = el('div', 'hint', isLive
      ? '◀ ▶ or CH ▲▼: change channel  ·  OK: show or hide  ·  ▲: controls  ·  BACK: exit'
      : '◀ ▶: 10 seconds  ·  FF / REW: 30 seconds  ·  OK: play/pause  ·  ▲: controls  ·  BACK: exit');
    if (!isLive) { bottom.appendChild(bar); bottom.appendChild(times); }
    bottom.appendChild(controls); bottom.appendChild(hint);
    ui.appendChild(top); ui.appendChild(bottom);
    var msg = el('div', 'player-msg hidden'); var msgBox = el('div', 'box2', ''); msg.appendChild(msgBox);
    var zap = el('div', 'zap hidden', '');
    root.appendChild(ui); root.appendChild(msg); root.appendChild(zap);

    var pos = index, hideTimer = null, tick = null, zapTimer = null, uiVisible = true, controlsFocused = false;

    function ch() { return list[pos]; }
    function updateFav() {
      var on = Store.isFavorite(ch().u);
      favMark.textContent = on ? '· Favorite' : '';
      favBtn.textContent = on ? 'Remove from favorites' : 'Add to favorites';
    }
    function toggleFav() {
      var added = Store.toggleFavorite(ch(), App.currentPlaylistName());
      U.toast(added ? 'Added to favorites' : 'Removed from favorites', 2000);
      updateFav(); showUi();
    }
    function showMsg(text) { if (text) { msgBox.textContent = text; msg.className = 'player-msg'; } else msg.className = 'player-msg hidden'; }
    function showUi() {
      uiVisible = true; ui.className = 'player-ui';
      clearTimeout(hideTimer);
      hideTimer = setTimeout(function () { if (!controlsFocused && Player.isPlaying()) hideUi(); }, 4000);
    }
    function hideUi() { uiVisible = false; ui.className = 'player-ui hidden'; controlsFocused = false; Nav.focus(root); }
    function start(resume) {
      title.textContent = ch().n;
      updateFav();
      showMsg('');
      showUi();
      if (resume && Player.currentUrl() === ch().u) { Player.setRect(null); return; }
      var startMs = isLive ? 0 : Store.resumeAt(ch().u);
      App.play(ch(), {
        rect: null, list: list, startMs: startMs,
        onReady: function () { showMsg(''); if (startMs > 0) U.toast('Resumed at ' + U.time(startMs), 2500); },
        onError: function (m) { showMsg(m + (isLive ? '  Press OK to retry.' : '')); },
        onEnd: function () { if (!isLive) Store.saveResume(ch().u, 0, 1); App.back(); }
      });
    }
    function zapTo(delta) {
      if (!isLive || list.length < 2) return;
      pos = (pos + delta + list.length) % list.length;
      zap.textContent = (pos + 1) + '  ' + ch().n;
      zap.className = 'zap';
      title.textContent = ch().n;
      clearTimeout(zapTimer);
      zapTimer = setTimeout(function () { zap.className = 'zap hidden'; start(false); }, 450);
    }
    function saveProgress() {
      if (isLive || !Player.currentUrl()) return;
      Store.saveResume(ch().u, Player.position(), Player.duration());
    }

    root._comp = null;
    root.className += ' f';

    return {
      el: root,
      enter: function (fromPreview) {
        start(fromPreview);
        Nav.focus(root);
        tick = setInterval(function () {
          if (!isLive) {
            var p = Player.position(), d = Player.duration();
            tl.textContent = U.time(p); tr.textContent = d ? U.time(d) : '';
            fill.style.width = d ? Math.min(100, p / d * 100) + '%' : '0';
          }
        }, 1000);
        this._save = setInterval(saveProgress, 10000);
      },
      leave: function () {
        clearInterval(tick); clearInterval(this._save); clearTimeout(hideTimer); clearTimeout(zapTimer);
        saveProgress();
      },
      keepPlaying: isLive,
      onKey: function (name) {
        var onControls = Nav.current() === favBtn || Nav.current() === exitBtn;
        if (name === 'back') {
          if (onControls) { hideUi(); return true; }
          App.back(); return true;
        }
        if (onControls) {
          showUi();
          if (name === 'down') { hideUi(); return true; }
          return false; // left/right/enter handled by buttons
        }
        if (name === 'up') { showUi(); controlsFocused = true; Nav.focus(favBtn); return true; }
        if (name === 'enter') {
          if (msg.className.indexOf('hidden') < 0 && isLive) { start(false); return true; }
          if (isLive) { if (uiVisible) hideUi(); else showUi(); } else { Player.toggle(); showUi(); }
          return true;
        }
        if (name === 'playpause' || name === 'play' || name === 'pause') { Player.toggle(); showUi(); return true; }
        if (name === 'stop') { App.back(); return true; }
        if (isLive) {
          if (name === 'right' || name === 'chdown') { zapTo(1); return true; }
          if (name === 'left' || name === 'chup') { zapTo(-1); return true; }
          if (name === 'down') { showUi(); return true; }
        } else {
          if (name === 'right') { Player.seekBy(10000); showUi(); return true; }
          if (name === 'left') { Player.seekBy(-10000); showUi(); return true; }
          if (name === 'ff') { Player.seekBy(30000); showUi(); return true; }
          if (name === 'rw') { Player.seekBy(-30000); showUi(); return true; }
          if (name === 'down') { showUi(); return true; }
        }
        if (name === 'yellow') { toggleFav(); return true; }
        return true;
      }
    };
  }

  return { setup: setup, home: home, live: live, browse: browse, favorites: favorites, playlists: playlists, search: search, settings: settings, player: player, regions: regions };
})();

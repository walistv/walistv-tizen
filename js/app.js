/* App controller: screens, playlists and playback. Store edition: no analytics, no subscription. */
var App = (function () {
  var root = document.getElementById('app');
  var stack = [];              // screen objects; the last one is shown
  var data = { playlists: [], playlist: null, channels: [], cats: {}, loaded: false };
  var lastBack = 0;
  var currentId = '';

  /* ---------- Screens ---------- */

  function mount(screen, arg) {
    U.clear(root);
    Nav.reset();
    root.appendChild(screen.el);
    Nav.setHandler(screen);
    if (screen.enter) screen.enter(arg);
  }

  function replaceAll(screen) {
    while (stack.length) { var s = stack.pop(); if (s.leave) s.leave(false); }
    stack.push(screen);
    mount(screen);
  }

  function open(id) {
    if (id === 'live' && chosenRegions() === null && regionsAvailable().length) {
      openRegionsPicker(function () { open('live'); });
      return;
    }
    var make = {
      home: Screens.home, live: Screens.live, favorites: Screens.favorites, playlists: Screens.playlists, search: Screens.search, settings: Screens.settings,
      movies: function () { return Screens.browse(M3U.MOVIE); }, series: function () { return Screens.browse(M3U.SERIES); }
    }[id] || Screens.home;
    if (id !== 'live') stopPlayback();
    currentId = id;
    replaceAll(make());
  }

  function openRegionsPicker(onDone) {
    stopPlayback();
    currentId = 'regions';
    replaceAll(Screens.regions(regionsAvailable(), chosenRegions(), function (codes) {
      setRegions(codes);
      onDone();
    }));
  }

  function openPlayer(list, index, isLive) {
    if (!list || !list.length) return;
    var below = stack[stack.length - 1];
    var fromPreview = !!(isLive && below && Player.currentUrl() === list[index].u);
    if (below && below.leave) below.leave(true);
    var p = Screens.player(list, index, isLive);
    stack.push(p);
    mount(p, fromPreview);
  }

  function back() {
    if (stack.length < 2) { exitPrompt(); return; }
    var top = stack.pop();
    if (top.leave) top.leave(false);
    if (!top.keepPlaying) stopPlayback();
    mount(stack[stack.length - 1]);
  }

  // Samsung rule: RETURN on the main page goes back to SmartHub at once (no confirmation).
  function exitPrompt() {
    stopPlayback();
    U.exitApp();
  }

  /* ---------- Loading overlay ---------- */

  var overlay = null, bar = null, label = null;
  function showLoading(text, progress) {
    if (!overlay) {
      overlay = U.el('div', 'overlay');
      label = U.el('div', '', '');
      var p = U.el('div', 'progress'); bar = U.el('div'); p.appendChild(bar);
      overlay.appendChild(label); overlay.appendChild(p);
    }
    if (!overlay.parentNode) document.body.appendChild(overlay);
    label.textContent = text;
    bar.style.width = Math.round((progress || 0) * 100) + '%';
  }
  function hideLoading() { if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay); }

  /* ---------- Playlists ---------- */

  function handleApiError(err, quiet) {
    if (err && err.status === 401) {
      // The device was removed or its token revoked: start again like a new install.
      Store.remove('device_token'); Store.remove('pairing_code');
      stopPlayback();
      replaceAll(Screens.setup());
      return true;
    }
    if (err && err.network) {
      U.networkPopup('WalisTV could not reach the server.', function () { refreshPlaylists(false); });
      return true;
    }
    if (!quiet) U.toast((err && err.message) || 'Something went wrong.', 5000);
    return false;
  }

  function refreshPlaylists(reloadCurrent) {
    showLoading('Checking your playlists…', 0);
    return Api.playlists().then(function (list) {
      data.playlists = list;
      hideLoading();
      if (!list.length) { U.toast('No playlist yet. Add one from your phone.', 4000); return; }
      var savedId = Store.get('playlist_id', null), pick = list[0];
      for (var i = 0; i < list.length; i++) if (list[i].id === savedId) pick = list[i];
      if (reloadCurrent || !data.loaded || !data.playlist || data.playlist.id !== pick.id) return loadPlaylist(pick, false);
    }, function (err) { hideLoading(); handleApiError(err); });
  }

  function loadPlaylist(pl, goHome) {
    if (!pl || !pl.playlist_url) { U.toast('This playlist has no URL.'); return Promise.resolve(); }
    stopPlayback();
    showLoading('Downloading playlist…', 0);
    return M3U.load(pl.playlist_url, showLoading).then(function (channels) {
      data.playlist = pl;
      data.channels = channels;
      data.cats = {};
      data.loaded = true;
      Store.set('playlist_id', pl.id);
      hideLoading();
      U.toast((pl.name || 'Playlist') + ': ' + channels.length + ' items', 3000);
      open(!goHome && currentId === 'settings' ? 'settings' : 'home');
    }, function (err) {
      hideLoading();
      if (err && err.network) {
        U.networkPopup('The playlist could not be downloaded.', function () { loadPlaylist(pl, goHome); });
      } else {
        U.toast((err && err.message) || 'The playlist could not be loaded.', 6000);
      }
      if (!stack.length) open('home');
    });
  }

  // Demo playlist: public test streams (Apple and Mux sample videos), no content of ours.
  function loadDemo() {
    return loadPlaylist({ id: 'demo', name: 'Demo playlist', playlist_url: 'https://walistv.com/walistv-test.m3u' }, true);
  }

  function currentPlaylistName() { return data.playlist ? (data.playlist.name || '') : ''; }

  function categories(kind) {
    if (!data.cats[kind]) data.cats[kind] = M3U.categories(data.channels, kind);
    var cats = data.cats[kind];
    if (kind !== M3U.LIVE) return cats;
    var chosen = chosenRegions();
    if (!chosen) return cats;
    var out = [];
    for (var i = 0; i < cats.length; i++) {
      var code = Regions.categoryRegion(cats[i].name);
      if (!code || chosen[code]) out.push(cats[i]);
    }
    return out;
  }

  /* ---------- Countries shown in Live TV ---------- */

  function regionsStoreKey() { return 'regions_' + (data.playlist ? data.playlist.id : '0'); }

  // null = no choice saved yet (show everything, and offer the picker once).
  function chosenRegions() { return Store.get(regionsStoreKey(), null); }

  function regionsAvailable() {
    var names = [];
    var all = M3U.categories(data.channels, M3U.LIVE);
    for (var i = 0; i < all.length; i++) names.push(all[i].name);
    return Regions.regionsIn(names);
  }

  function setRegions(codes) {
    var map = {};
    for (var i = 0; i < codes.length; i++) map[codes[i]] = true;
    Store.set(regionsStoreKey(), map);
    data.cats = {};
  }

  function clearRegionsChoice() { Store.remove(regionsStoreKey()); data.cats = {}; }

  /* ---------- Playback ---------- */
  // Store edition: what is watched (channel names, times) stays on the TV. It is only used for
  // the local "Continue Watching" list.

  function play(ch, opts) {
    opts = opts || {};
    Player.play(ch.u, {
      rect: opts.rect, startMs: opts.startMs || 0,
      onReady: function () {
        Store.addRecent(ch, currentPlaylistName());
        if (opts.onReady) opts.onReady();
      },
      onError: function (m) {
        if (navigator.onLine === false) U.networkPopup('The connection was lost while playing.', null);
        if (opts.onError) opts.onError(m);
      },
      onEnd: function () { if (opts.onEnd) opts.onEnd(); },
      onBuffering: opts.onBuffering
    });
  }

  function stopPlayback() { Player.stop(); }

  function playEntry(entry) {
    var ch = { n: entry.n, u: entry.u, l: entry.l, g: entry.g, k: entry.k, t: entry.t, s: (entry.n || '').toLowerCase() };
    openPlayer([ch], 0, ch.k === M3U.LIVE);
  }

  /* ---------- Start ---------- */

  function afterSetup(list) {
    if (list && list.length) { data.playlists = list; loadPlaylist(list[0], true); }
    else { refreshPlaylists(false).then(function () { if (!data.loaded) open('home'); }); }
  }

  function boot() {
    if (!Store.get('device_token', '')) { replaceAll(Screens.setup()); return; }
    open('home');
    refreshPlaylists(false);
  }

  // Connection lost while using the app (streaming or browsing): tell the user, as Samsung requires.
  // When the connection returns, the popup closes and the app carries on.
  window.addEventListener('offline', function () { U.networkPopup('The internet connection was lost.', null); });
  window.addEventListener('online', function () { U.closeNetworkPopup(); U.toast('Back online', 2000); });

  return {
    open: open, openPlayer: openPlayer, back: back, exitPrompt: exitPrompt,
    play: play, stopPlayback: stopPlayback, playEntry: playEntry,
    categories: categories, channels: function () { return data.channels; }, channelsLoaded: function () { return data.loaded; },
    playlists: function () { return data.playlists; }, currentPlaylist: function () { return data.playlist; },
    currentPlaylistName: currentPlaylistName,
    loadPlaylist: loadPlaylist, loadDemo: loadDemo, refreshPlaylists: refreshPlaylists,
    afterSetup: afterSetup, boot: boot,
    openRegionsPicker: openRegionsPicker, regionsAvailable: regionsAvailable, chosenRegions: chosenRegions, clearRegionsChoice: clearRegionsChoice
  };
})();

window.onload = function () { App.boot(); };

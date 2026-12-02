/* Saved data on the TV (localStorage). Favorites, recently watched and
   movie positions stay on the device, like in the Android app. */
var Store = (function () {
  var P = 'walis_';

  function get(key, fallback) {
    try {
      var raw = localStorage.getItem(P + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch (e) { return fallback; }
  }
  function set(key, value) {
    try { localStorage.setItem(P + key, JSON.stringify(value)); } catch (e) { /* storage full or blocked */ }
  }
  function remove(key) { try { localStorage.removeItem(P + key); } catch (e) {} }

  // An entry is the small part of a channel needed to play it again.
  function entry(ch, playlistName) {
    return { n: ch.n, u: ch.u, l: ch.l || '', g: ch.g || '', k: ch.k || 0, t: ch.t || '', p: playlistName || '' };
  }

  function favorites() { return get('favorites', []); }
  function isFavorite(url) {
    var list = favorites();
    for (var i = 0; i < list.length; i++) if (list[i].u === url) return true;
    return false;
  }
  function toggleFavorite(ch, playlistName) {
    var list = favorites(), out = [], removed = false;
    for (var i = 0; i < list.length; i++) {
      if (list[i].u === ch.u) removed = true; else out.push(list[i]);
    }
    if (!removed) out.unshift(entry(ch, playlistName));
    set('favorites', out.slice(0, 300));
    return !removed;
  }

  function recent() { return get('recent', []); }
  function addRecent(ch, playlistName) {
    var list = recent(), out = [entry(ch, playlistName)];
    for (var i = 0; i < list.length; i++) if (list[i].u !== ch.u) out.push(list[i]);
    set('recent', out.slice(0, 30));
  }

  // Movie and episode positions, in milliseconds.
  function resumeAt(url) { var map = get('resume', {}); return map[url] || 0; }
  function saveResume(url, ms, durationMs) {
    var map = get('resume', {}), keys = [];
    if (durationMs > 0 && ms > durationMs - 60000) delete map[url];
    else if (ms > 15000) map[url] = Math.floor(ms);
    for (var k in map) if (Object.prototype.hasOwnProperty.call(map, k)) keys.push(k);
    if (keys.length > 200) delete map[keys[0]];
    set('resume', map);
  }

  return { get: get, set: set, remove: remove, favorites: favorites, isFavorite: isFavorite, toggleFavorite: toggleFavorite, recent: recent, addRecent: addRecent, resumeAt: resumeAt, saveResume: saveResume };
})();

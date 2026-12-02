/* M3U playlist: download and parse in small steps so the TV stays responsive.
   A channel is { n: name, u: url, g: group, l: logo, t: tvg-id, k: kind, s: lowercase name }.
   kind: 0 = live, 1 = movie, 2 = series (from the URL path, like the Android app). */
var M3U = (function () {
  var LIVE = 0, MOVIE = 1, SERIES = 2;

  function attr(line, name) {
    var key = name + '="';
    var i = line.indexOf(key);
    if (i < 0) return '';
    var end = line.indexOf('"', i + key.length);
    return end < 0 ? '' : line.substring(i + key.length, end);
  }

  // The title follows the first comma that is not inside quotes.
  function titleOf(line) {
    var quoted = false;
    for (var i = 0; i < line.length; i++) {
      var c = line.charCodeAt(i);
      if (c === 34) quoted = !quoted;
      else if (c === 44 && !quoted) return line.substring(i + 1).trim();
    }
    return '';
  }

  function kindOf(url) {
    var path = url.toLowerCase();
    var q = path.indexOf('?');
    if (q >= 0) path = path.substring(0, q);
    if (/(^|\/)(movie|movies)(\/|$)/.test(path)) return MOVIE;
    if (/(^|\/)series(\/|$)/.test(path)) return SERIES;
    return LIVE;
  }

  // Same rule as the Android/Windows app (lib/regions.dart): a category or
  // entry whose name says it is for adults is never added, so it can never
  // be listed, searched or played. "Adult Swim" is a cartoon channel.
  var ADULT_RE = /(\bxxx\b|\badult(e|es|s)?\b|\bfor adults\b|(^|[^0-9])18\s*\+|\+\s*18\b|\bporn|للكبار)/i;
  var NOT_ADULT_RE = /adult\s*swim/i;
  function isAdultName(name) { return !!name && ADULT_RE.test(name) && !NOT_ADULT_RE.test(name); }

  function resolve(url, base) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(url) || !base) return url;
    try {
      var a = document.createElement('a');
      a.href = base;
      a.href = url;
      return a.href;
    } catch (e) { return url; }
  }

  function parseAsync(text, baseUrl, onProgress) {
    return new Promise(function (resolveParse) {
      var out = [], pos = 0, pending = null, total = text.length;
      function step() {
        var stopAt = Math.min(total, pos + 400000); // about 0.4 MB per slice
        while (pos < total && pos < stopAt) {
          var nl = text.indexOf('\n', pos);
          var end = nl < 0 ? total : nl;
          var line = text.substring(pos, end).replace(/\r$/, '').trim();
          pos = end + 1;
          if (!line) continue;
          if (line.indexOf('#EXTINF:') === 0) {
            pending = line;
          } else if (line.charAt(0) !== '#' && pending) {
            var title = titleOf(pending);
            var name = title || attr(pending, 'tvg-name') || 'Unknown channel';
            var group = (attr(pending, 'group-title') || 'Other').trim() || 'Other';
            if (!isAdultName(name) && !isAdultName(group)) {
              var url = resolve(line, baseUrl);
              out.push({
                n: name, u: url, g: group,
                l: attr(pending, 'tvg-logo'), t: attr(pending, 'tvg-id'), k: kindOf(url), s: name.toLowerCase()
              });
            }
            pending = null;
          }
        }
        if (onProgress) onProgress(Math.min(1, pos / Math.max(1, total)));
        if (pos < total) setTimeout(step, 0); else resolveParse(out);
      }
      step();
    });
  }

  function load(url, onStatus) {
    onStatus && onStatus('Downloading playlist…', 0);
    return U.request('GET', url, {
      raw: true,
      timeout: 120000,
      onProgress: function (loaded, totalBytes) {
        var mb = (loaded / 1048576).toFixed(1);
        onStatus && onStatus('Downloading playlist… ' + mb + ' MB', totalBytes ? loaded / totalBytes : 0);
      }
    }).then(function (res) {
      if (res.status < 200 || res.status >= 300) throw new Error('The playlist server answered ' + res.status + '. Check the playlist URL.');
      if (res.text.indexOf('#EXTINF') < 0) throw new Error('This URL did not return a valid M3U playlist.');
      onStatus && onStatus('Preparing channels…', 0);
      return parseAsync(res.text, res.url || url, function (p) { onStatus && onStatus('Preparing channels…', p); });
    });
  }

  /* Groups channels of one kind by category, keeping playlist order. */
  function categories(channels, kind) {
    var order = [], map = {};
    for (var i = 0; i < channels.length; i++) {
      var ch = channels[i];
      if (ch.k !== kind) continue;
      if (!map[ch.g]) { map[ch.g] = []; order.push(ch.g); }
      map[ch.g].push(ch);
    }
    var all = [];
    for (i = 0; i < channels.length; i++) if (channels[i].k === kind) all.push(channels[i]);
    var cats = [{ name: 'All', items: all }];
    for (i = 0; i < order.length; i++) cats.push({ name: order[i], items: map[order[i]] });
    return cats;
  }

  return { load: load, parseAsync: parseAsync, categories: categories, isAdultName: isAdultName, LIVE: LIVE, MOVIE: MOVIE, SERIES: SERIES };
})();

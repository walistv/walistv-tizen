/* Video player: Samsung AVPlay on the TV, HTML5 video in a desktop browser
   (for testing). The video is drawn behind the page; screens leave a
   transparent area where it should show. */
var Player = (function () {
  var av = null;
  try { if (window.webapis && webapis.avplay) av = webapis.avplay; } catch (e) { av = null; }
  var video = document.getElementById('html5player');
  var object = document.getElementById('avplayer');

  var state = { url: '', playing: false, buffering: false, cb: {}, rect: null, startMs: 0, token: 0 };

  function setRect(rect) {
    state.rect = rect;
    var r = rect || { x: 0, y: 0, w: 1920, h: 1080 };
    var target = av ? object : video;
    target.style.left = r.x + 'px'; target.style.top = r.y + 'px';
    target.style.width = r.w + 'px'; target.style.height = r.h + 'px';
    if (av) { try { av.setDisplayRect(r.x, r.y, r.w, r.h); } catch (e) {} }
  }

  function emit(name, value) { if (state.cb[name]) state.cb[name](value); }

  // Samsung rule: the screensaver must not start while a video is playing. Back on when playback stops.
  function screenSaver(on) {
    try {
      if (window.webapis && webapis.appcommon && webapis.appcommon.setScreenSaver) {
        var S = webapis.appcommon.AppCommonScreenSaverState;
        webapis.appcommon.setScreenSaver(on ? S.SCREEN_SAVER_ON : S.SCREEN_SAVER_OFF, function () {}, function () {});
      }
    } catch (e) { /* not on a Samsung TV */ }
  }

  function stop() {
    screenSaver(true);
    state.token++;
    state.playing = false;
    state.buffering = false;
    state.url = '';
    if (av) {
      try { av.stop(); } catch (e) {}
      try { av.close(); } catch (e2) {}
      object.style.width = '0'; object.style.height = '0';
    } else {
      try { video.pause(); } catch (e3) {}
      video.removeAttribute('src');
      try { video.load(); } catch (e4) {}
      if (window._walisHls) { try { window._walisHls.destroy(); } catch (e5) {} window._walisHls = null; }
      video.style.width = '0'; video.style.height = '0';
    }
  }

  /* options: { rect, startMs, onReady, onBuffering(bool), onError(msg), onEnd } */
  function play(url, options) {
    stop();
    options = options || {};
    state.cb = options;
    state.url = url;
    state.startMs = options.startMs || 0;
    var token = ++state.token;
    screenSaver(false);
    setRect(options.rect || null);
    emit('onBuffering', true);
    if (av) playAv(url, token); else playHtml5(url, token);
  }

  function playAv(url, token) {
    try {
      av.open(url);
      try { av.setDisplayMethod('PLAYER_DISPLAY_MODE_LETTER_BOX'); } catch (e) {}
      setRect(state.rect);
      av.setListener({
        onbufferingstart: function () { if (token === state.token) { state.buffering = true; emit('onBuffering', true); } },
        onbufferingcomplete: function () { if (token === state.token) { state.buffering = false; emit('onBuffering', false); } },
        onstreamcompleted: function () { if (token === state.token) { state.playing = false; emit('onEnd'); } },
        onerror: function (type) { if (token === state.token) fail('This stream could not be played (' + type + ').'); },
        oncurrentplaytime: function () {},
        onevent: function () {}
      });
      av.prepareAsync(function () {
        if (token !== state.token) return;
        var go = function () {
          try { av.play(); state.playing = true; emit('onBuffering', false); emit('onReady'); } catch (e) { fail('Playback could not start.'); }
        };
        if (state.startMs > 0) {
          try { av.seekTo(state.startMs, go, go); } catch (e) { go(); }
        } else go();
      }, function () {
        if (token === state.token) fail('This stream could not be opened. It may be offline or not supported.');
      });
    } catch (e) {
      fail('This stream could not be opened.');
    }
  }

  function playHtml5(url, token) {
    video.onplaying = function () { if (token === state.token) { state.playing = true; state.buffering = false; emit('onBuffering', false); emit('onReady'); } };
    video.onwaiting = function () { if (token === state.token) emit('onBuffering', true); };
    video.onended = function () { if (token === state.token) { state.playing = false; emit('onEnd'); } };
    video.onerror = function () { if (token === state.token) fail('This stream could not be played in this browser.'); };
    var isHls = /\.m3u8(\?|$)/i.test(url);
    if (isHls && window.Hls && Hls.isSupported()) {
      var hls = new Hls();
      window._walisHls = hls;
      hls.loadSource(url);
      hls.attachMedia(video);
    } else {
      video.src = url;
    }
    if (state.startMs > 0) {
      video.onloadedmetadata = function () { try { video.currentTime = state.startMs / 1000; } catch (e) {} };
    }
    var p = video.play();
    if (p && p.catch) p.catch(function () {});
  }

  function fail(message) {
    state.playing = false;
    state.buffering = false;
    emit('onBuffering', false);
    emit('onError', message);
  }

  function toggle() {
    if (!state.url) return;
    if (av) {
      try {
        var s = av.getState();
        if (s === 'PLAYING') { av.pause(); state.playing = false; } else if (s === 'PAUSED' || s === 'READY') { av.play(); state.playing = true; }
      } catch (e) {}
    } else {
      if (video.paused) { video.play(); state.playing = true; } else { video.pause(); state.playing = false; }
    }
  }

  function position() {
    try { return av ? av.getCurrentTime() : Math.floor(video.currentTime * 1000); } catch (e) { return 0; }
  }
  function duration() {
    try {
      var d = av ? av.getDuration() : Math.floor((video.duration || 0) * 1000);
      return isFinite(d) && d > 0 ? d : 0;
    } catch (e) { return 0; }
  }

  function seekBy(deltaMs) {
    if (!state.url) return;
    var dur = duration(), target = Math.max(0, position() + deltaMs);
    if (dur > 0) target = Math.min(target, dur - 1000);
    if (av) {
      try { av.seekTo(target, function () {}, function () {}); } catch (e) {}
    } else {
      try { video.currentTime = target / 1000; } catch (e2) {}
    }
  }

  function isPlaying() {
    if (!state.url) return false;
    if (av) { try { return av.getState() === 'PLAYING'; } catch (e) { return state.playing; } }
    return !video.paused;
  }

  // The TV pauses apps in the background; stop the stream so it is not left open.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && av && state.url) { try { av.suspend(); } catch (e) {} }
    else if (!document.hidden && av && state.url) { try { av.restore(); } catch (e2) {} }
  });

  return { play: play, stop: stop, setRect: setRect, toggle: toggle, position: position, duration: duration, seekBy: seekBy, isPlaying: isPlaying, currentUrl: function () { return state.url; }, native: !!av };
})();

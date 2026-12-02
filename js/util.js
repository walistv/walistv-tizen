/* Small helpers. Plain ES5 so the app runs on Samsung TVs from 2016 (Tizen 2.4) on. */
var U = (function () {
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  function request(method, url, options) {
    options = options || {};
    return new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      xhr.open(method, url, true);
      xhr.timeout = options.timeout || 25000;
      var headers = options.headers || {};
      for (var name in headers) {
        if (Object.prototype.hasOwnProperty.call(headers, name)) xhr.setRequestHeader(name, headers[name]);
      }
      if (options.onProgress) {
        xhr.onprogress = function (e) { options.onProgress(e.loaded, e.lengthComputable ? e.total : 0); };
      }
      xhr.onload = function () {
        var json = null;
        if (!options.raw) {
          try { json = JSON.parse(xhr.responseText); } catch (err) { json = null; }
        }
        resolve({ status: xhr.status, json: json, text: options.raw ? xhr.responseText : '', url: xhr.responseURL || url });
      };
      xhr.onerror = function () { var e = new Error('Network error. Check the internet connection.'); e.network = true; reject(e); };
      xhr.ontimeout = function () { var e = new Error('The server took too long to answer.'); e.network = (navigator.onLine === false); reject(e); };
      xhr.send(options.body !== undefined ? options.body : null);
    });
  }

  function base64Url(text) {
    // Same channel key as the Android app: base64url(utf8(text)) without "=".
    var bytes = WalisSha256.utf8Bytes(text), binary = '';
    for (var i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function time(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    var mm = (m < 10 ? '0' : '') + m, ss = (sec < 10 ? '0' : '') + sec;
    return h > 0 ? h + ':' + mm + ':' + ss : mm + ':' + ss;
  }

  var toastTimer = null;
  function toast(message, ms) {
    var node = document.getElementById('toast');
    node.textContent = message;
    node.className = 'toast';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { node.className = 'toast hidden'; }, ms || 3500);
  }

  function exitApp() {
    try { tizen.application.getCurrentApplication().exit(); } catch (e) { toast('Close the browser tab to exit.'); }
  }

  /* Samsung rule: when the connection is lost a popup says so, and RETURN or EXIT leaves the app.
     ENTER tries again. The popup sits on top of every screen and takes all keys while it is open. */
  var popupNode = null, popupRetry = null;

  function popupKey(e) {
    var k = e.keyCode;
    e.stopPropagation();
    e.preventDefault();
    if (k === 10009 || k === 461 || k === 8 || k === 27) { closeNetworkPopup(); exitApp(); return; }
    if (k === 13 || k === 29443 || k === 65376) {
      var retry = popupRetry;
      closeNetworkPopup();
      if (retry) retry();
    }
  }

  function closeNetworkPopup() {
    if (popupNode && popupNode.parentNode) popupNode.parentNode.removeChild(popupNode);
    popupNode = null;
    popupRetry = null;
    document.removeEventListener('keydown', popupKey, true);
  }

  function networkPopup(message, onRetry) {
    closeNetworkPopup();
    popupRetry = onRetry || null;
    popupNode = el('div', 'modal');
    popupNode.style.zIndex = '9999';
    var card = el('div', 'card');
    card.appendChild(el('h3', '', 'No internet connection'));
    card.appendChild(el('p', '', message || 'Check your internet connection.'));
    card.appendChild(el('p', '', (onRetry ? 'Press OK to try again, or RETURN to exit WalisTV.' : 'Press RETURN to exit WalisTV. WalisTV continues when the connection is back.')));
    popupNode.appendChild(card);
    document.body.appendChild(popupNode);
    document.addEventListener('keydown', popupKey, true);
  }

  function qr(container, text, size) {
    clear(container);
    try {
      var code = qrcode(0, 'M');
      code.addData(text);
      code.make();
      var img = new Image();
      img.src = code.createDataURL(Math.max(2, Math.floor((size || 260) / (code.getModuleCount() + 8))), 4);
      container.appendChild(img);
    } catch (e) {
      container.appendChild(el('div', 'muted', 'walistv.com'));
    }
  }

  function isTizen() { return typeof window.tizen !== 'undefined'; }

  /* Position of an element on the 1920x1080 page, unaffected by scaling. */
  function rectOf(node) {
    var x = 0, y = 0, w = node.offsetWidth, h = node.offsetHeight;
    while (node) { x += node.offsetLeft || 0; y += node.offsetTop || 0; node = node.offsetParent; }
    return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
  }

  return { el: el, clear: clear, request: request, base64Url: base64Url, time: time, toast: toast, qr: qr, isTizen: isTizen, rectOf: rectOf,
    exitApp: exitApp, networkPopup: networkPopup, closeNetworkPopup: closeNetworkPopup };
})();

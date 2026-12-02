/* WalisTV server API (same endpoints as the Android and Windows apps). */
var Api = (function () {
  var BASE = 'https://YOUR-SERVER.example/api'; /* WalisTV's own server address is not published in this repository */

  function json(method, path, body, withToken) {
    var headers = { 'Accept': 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (withToken) {
      var token = Store.get('device_token', '');
      if (!token) return Promise.reject(new Error('This TV is not connected yet.'));
      headers['X-WalisTV-Token'] = token;
    }
    return U.request(method, BASE + path, {
      headers: headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      timeout: 25000
    }).then(function (res) {
      var data = res.json || {};
      if (res.status < 200 || res.status >= 300 || data.success === false) {
        var err = new Error(data.message || data.code || ('Server error ' + res.status));
        err.status = res.status;
        err.code = data.code || '';
        throw err;
      }
      return data;
    });
  }

  /* A one-way hash of the TV's own ID, so the server gives this TV the same
     Device ID after the app is reinstalled. The raw ID never leaves the TV. */
  function hardwareId() {
    try {
      if (window.webapis && webapis.productinfo && webapis.productinfo.getDuid) {
        var duid = webapis.productinfo.getDuid();
        if (duid) return WalisSha256.hash('walistv:tizen:' + duid);
      }
    } catch (e) { /* not available: registration still works without it */ }
    return null;
  }

  function register() {
    var hw = hardwareId();
    return json('POST', '/devices/register', hw ? { hardware_id: hw } : {}, false).then(function (data) {
      if (!data.device_id || !data.pairing_code) throw new Error('The server response is missing device information.');
      var seconds = parseInt(data.expires_in_seconds, 10) || 600;
      Store.set('device_id', data.device_id);
      Store.set('pairing_code', String(data.pairing_code));
      Store.set('pairing_expires', Date.now() + seconds * 1000);
      return data;
    });
  }

  function pair() {
    return json('POST', '/devices/pair', {
      device_id: Store.get('device_id', ''),
      pairing_code: Store.get('pairing_code', '')
    }, false).then(function (data) {
      if (!data.token) throw new Error('The server did not return a device token.');
      Store.set('device_token', data.token);
      return data;
    });
  }

  function playlists() {
    return json('GET', '/playlists', undefined, true).then(function (data) { return data.playlists || []; });
  }

  // Store edition: no subscription check and no playback analytics, so no such calls exist here.

  function dashboardUrl(deviceId) {
    return 'https://walistv.com/dashboard/?device_id=' + encodeURIComponent(deviceId);
  }

  return {
    register: register, pair: pair, playlists: playlists, dashboardUrl: dashboardUrl
  };
})();

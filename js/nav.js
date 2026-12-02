/* Remote control: key names, focus movement and fast virtual lists. */
var Nav = (function () {
  var KEYS = {
    37: 'left', 38: 'up', 39: 'right', 40: 'down', 13: 'enter', 29443: 'enter', 65376: 'enter',
    10009: 'back', 8: 'back', 27: 'back', 461: 'back',
    10252: 'playpause', 415: 'play', 19: 'pause', 413: 'stop', 417: 'ff', 412: 'rw',
    427: 'chup', 428: 'chdown', 33: 'chup', 34: 'chdown',
    403: 'red', 404: 'green', 405: 'yellow', 406: 'blue', 10073: 'chlist', 457: 'info'
  };

  var current = null;   // focused element
  var handler = null;   // active screen: { onKey(name, event) -> bool }

  function registerTvKeys() {
    try {
      if (window.tizen && tizen.tvinputdevice) {
        var names = ['MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop', 'MediaFastForward', 'MediaRewind',
          'ChannelUp', 'ChannelDown', 'ColorF0Red', 'ColorF1Green', 'ColorF2Yellow', 'ColorF3Blue', 'ChannelList', 'Info',
          '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
        if (tizen.tvinputdevice.registerKeyBatch) tizen.tvinputdevice.registerKeyBatch(names);
        else for (var i = 0; i < names.length; i++) { try { tizen.tvinputdevice.registerKey(names[i]); } catch (e) {} }
      }
    } catch (e) { /* desktop browser */ }
  }

  function keyName(e) {
    if (KEYS[e.keyCode]) return KEYS[e.keyCode];
    if (e.keyCode >= 48 && e.keyCode <= 57) return 'd' + (e.keyCode - 48);
    if (e.keyCode >= 96 && e.keyCode <= 105) return 'd' + (e.keyCode - 96);
    return '';
  }

  function visible(node) {
    if (!node || !node.offsetParent && node.style.position !== 'fixed') return false;
    var r = node.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  }

  function focus(node) {
    if (!node) return;
    if (current && current !== node) {
      current.className = current.className.replace(/\s*\bfocused\b/g, '');
      if (current._comp && current._comp.onBlur) current._comp.onBlur();
    }
    current = node;
    if (!/\bfocused\b/.test(node.className)) node.className += ' focused';
    if (node._comp && node._comp.onFocus) node._comp.onFocus();
    if (node.tagName === 'INPUT') { try { node.focus(); } catch (e) {} }
    else if (document.activeElement && document.activeElement.tagName === 'INPUT') { try { document.activeElement.blur(); } catch (e2) {} }
  }

  /* Finds the nearest focusable element in a direction inside the scope. */
  function move(dir, scope) {
    scope = scope || document.getElementById('app');
    var nodes = scope.querySelectorAll('.f');
    if (!current || !visible(current)) {
      for (var j = 0; j < nodes.length; j++) if (visible(nodes[j])) { focus(nodes[j]); return true; }
      return false;
    }
    var from = current.getBoundingClientRect();
    var fx = from.left + from.width / 2, fy = from.top + from.height / 2;
    var best = null, bestScore = Infinity;
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n === current || !visible(n)) continue;
      var r = n.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var main, side;
      if (dir === 'left') { if (r.right > from.left + 1) continue; main = from.left - r.right; side = Math.abs(cy - fy); }
      else if (dir === 'right') { if (r.left < from.right - 1) continue; main = r.left - from.right; side = Math.abs(cy - fy); }
      else if (dir === 'up') { if (r.bottom > from.top + 1) continue; main = from.top - r.bottom; side = Math.abs(cx - fx); }
      else { if (r.top < from.bottom - 1) continue; main = r.top - from.bottom; side = Math.abs(cx - fx); }
      var score = main + side * 2;
      if (score < bestScore) { bestScore = score; best = n; }
    }
    if (best) { focus(best); return true; }
    return false;
  }

  function onKeyDown(e) {
    var name = keyName(e);
    if (!name) return;
    if (current && current.tagName === 'INPUT' && (name === 'left' || name === 'right') && current.value) return;
    var handled = false;
    if (current && current._comp && current._comp.onKey && visible(current)) handled = current._comp.onKey(name, e) === true;
    if (!handled && handler && handler.onKey) handled = handler.onKey(name, e) === true;
    if (!handled && (name === 'left' || name === 'right' || name === 'up' || name === 'down')) {
      handled = move(name, handler && handler.scope ? handler.scope() : null);
    }
    if (!handled && name === 'enter' && current && current._onEnter) { current._onEnter(); handled = true; }
    if (handled || name === 'back') { e.preventDefault(); }
  }

  function setHandler(h) { handler = h; }
  function getCurrent() { return current; }
  function reset() { current = null; }

  /* A clickable element with an Enter action. */
  function button(node, action) {
    node.className += ' f';
    node._onEnter = action;
    node.addEventListener('click', function () { focus(node); action(); });
    return node;
  }

  /* Virtual list: only the rows in view exist, so 20,000 channels stay fast.
     options: { rowHeight, render(item, index, rowEl), onSelect(item, index), onMove(item, index) } */
  function VList(container, options) {
    var self = this;
    this.box = container;
    this.items = [];
    this.index = 0;
    this.top = 0;
    this.rowH = options.rowHeight || 80;
    this.opt = options;
    container.className += ' f';
    container._comp = this;
    container.addEventListener('click', function () { focus(container); });
    this.onFocus = function () { self.render(); };
    this.onBlur = function () { self.render(); };
  }
  VList.prototype.setItems = function (items, index) {
    this.items = items || [];
    this.index = Math.max(0, Math.min(index || 0, this.items.length - 1));
    this.top = 0;
    this.render();
  };
  VList.prototype.visibleRows = function () { return Math.max(1, Math.floor((this.box.clientHeight || 800) / this.rowH)); };
  VList.prototype.render = function () {
    var box = this.box, rows = this.visibleRows(), focused = box === current;
    if (this.index < this.top) this.top = this.index;
    if (this.index >= this.top + rows) this.top = this.index - rows + 1;
    U.clear(box);
    if (!this.items.length && this.opt.empty) { box.appendChild(U.el('div', 'empty', this.opt.empty)); return; }
    var end = Math.min(this.items.length, this.top + rows);
    for (var i = this.top; i < end; i++) {
      var row = U.el('div', 'vrow');
      row.style.top = ((i - this.top) * this.rowH) + 'px';
      this.opt.render(this.items[i], i, row);
      if (i === this.index) row.className += focused ? ' focused' : ' sel';
      box.appendChild(row);
    }
  };
  VList.prototype.select = function (i) {
    var n = this.items.length;
    if (!n) return;
    this.index = Math.max(0, Math.min(n - 1, i));
    this.render();
    if (this.opt.onMove) this.opt.onMove(this.items[this.index], this.index);
  };
  VList.prototype.onKey = function (name) {
    if (name === 'up') { if (this.index === 0) return false; this.select(this.index - 1); return true; }
    if (name === 'down') { if (this.index >= this.items.length - 1) return false; this.select(this.index + 1); return true; }
    if (name === 'chup') { this.select(this.index - this.visibleRows()); return true; }
    if (name === 'chdown') { this.select(this.index + this.visibleRows()); return true; }
    if (name === 'enter') { if (this.items.length && this.opt.onSelect) this.opt.onSelect(this.items[this.index], this.index); return true; }
    if ((name === 'left' || name === 'right') && this.opt.onSide) return this.opt.onSide(name) === true;
    return false;
  };
  VList.prototype.current = function () { return this.items[this.index]; };

  /* Virtual grid of posters with a fixed number of columns. */
  function VGrid(container, options) {
    VList.call(this, container, options);
    this.cols = options.columns || 6;
    this.cellW = options.cellWidth || 240;
  }
  VGrid.prototype = Object.create(VList.prototype);
  VGrid.prototype.visibleRows = function () { return Math.max(1, Math.floor((this.box.clientHeight || 800) / this.rowH)); };
  VGrid.prototype.render = function () {
    var box = this.box, rows = this.visibleRows(), focused = box === current;
    var row = Math.floor(this.index / this.cols);
    if (row < this.top) this.top = row;
    if (row >= this.top + rows) this.top = row - rows + 1;
    U.clear(box);
    if (!this.items.length && this.opt.empty) { box.appendChild(U.el('div', 'empty', this.opt.empty)); return; }
    var start = this.top * this.cols, end = Math.min(this.items.length, start + rows * this.cols);
    for (var i = start; i < end; i++) {
      var cell = U.el('div', 'poster');
      var r = Math.floor(i / this.cols) - this.top, c = i % this.cols;
      cell.style.left = (c * this.cellW) + 'px';
      cell.style.top = (r * this.rowH) + 'px';
      this.opt.render(this.items[i], i, cell);
      if (i === this.index && focused) cell.className += ' focused';
      box.appendChild(cell);
    }
  };
  VGrid.prototype.onKey = function (name) {
    var n = this.items.length, c = this.index % this.cols;
    if (name === 'left') { if (c === 0) return false; this.select(this.index - 1); return true; }
    if (name === 'right') { if (c === this.cols - 1 || this.index >= n - 1) return false; this.select(this.index + 1); return true; }
    if (name === 'up') { if (this.index < this.cols) return false; this.select(this.index - this.cols); return true; }
    if (name === 'down') { if (this.index + this.cols >= n) { if (Math.floor(this.index / this.cols) < Math.floor((n - 1) / this.cols)) { this.select(n - 1); return true; } return false; } this.select(this.index + this.cols); return true; }
    if (name === 'enter') { if (n && this.opt.onSelect) this.opt.onSelect(this.items[this.index], this.index); return true; }
    return false;
  };

  document.addEventListener('keydown', onKeyDown);
  registerTvKeys();

  return { focus: focus, move: move, setHandler: setHandler, current: getCurrent, reset: reset, button: button, VList: VList, VGrid: VGrid };
})();

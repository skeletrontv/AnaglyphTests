// Gamepad input for NES-style pads (D-pad, A, B, Select, Start), with a
// keyboard fallback. Button mappings are made on gamepad.html and saved in
// localStorage per pad (keyed by the pad's id string).
//
//   const s = GamepadInput.read();   // call once per frame
//   s.up, s.down, s.left, s.right, s.a, s.b, s.select, s.start  -> held now
//   s.pressed.a ...                                             -> went down this frame
//   s.x, s.y                                                    -> -1..1 from the D-pad (y up = +1)
//   s.pads                                                      -> connected pads' ids
//
// A binding is one of:
//   { type: 'button', index }        a button
//   { type: 'axis', index, value }   an axis reaching a value (D-pads often report as axes,
//                                    and some as one "hat" axis with eight values)
(function () {
  const KEY = 'anaglyph.gamepad.v1';
  const ACTIONS = ['up', 'down', 'left', 'right', 'a', 'b', 'select', 'start'];
  const LABELS = { up: 'Up', down: 'Down', left: 'Left', right: 'Right', a: 'A', b: 'B', select: 'Select', start: 'Start' };

  // Keyboard: arrows/WASD move, Z/J/Space = A, X/K = B, Enter/P = Start, C/Backspace = Select.
  const KEYS = {
    up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
    a: ['KeyZ', 'KeyJ', 'Space'], b: ['KeyX', 'KeyK'], start: ['Enter', 'KeyP'], select: ['KeyC', 'Backspace'],
  };

  const B = i => ({ type: 'button', index: i });
  const AX = (i, v) => ({ type: 'axis', index: i, value: v });
  // Browsers that recognise the pad remap it to the "standard" layout.
  const STANDARD = { up: [B(12)], down: [B(13)], left: [B(14)], right: [B(15)], a: [B(1)], b: [B(0)], select: [B(8)], start: [B(9)] };
  // Most cheap USB NES pads are not recognised: the D-pad is axes 0/1 and
  // A/B/Select/Start are plain buttons. These are guesses; gamepad.html fixes them.
  const GENERIC = { up: [AX(1, -1)], down: [AX(1, 1)], left: [AX(0, -1)], right: [AX(0, 1)], a: [B(1)], b: [B(0)], select: [B(8)], start: [B(9)] };

  function loadAll() {
    try { const o = JSON.parse(localStorage.getItem(KEY)); return o && typeof o === 'object' && o.pads ? o : { pads: {} }; }
    catch (e) { return { pads: {} }; }
  }
  let store = loadAll();
  window.addEventListener('storage', e => { if (e.key === KEY) { store = loadAll(); cache.clear(); } });

  function saveMapping(id, map) {
    store.pads[id] = map;
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {}
    cache.clear();
  }
  function clearMapping(id) {
    delete store.pads[id];
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {}
    cache.clear();
  }
  function savedMapping(id) { return store.pads[id] || null; }
  function defaultMapping(pad) { return pad && pad.mapping === 'standard' ? STANDARD : GENERIC; }
  function mappingFor(pad) { return savedMapping(pad.id) || defaultMapping(pad); }

  // ---- hat switches: one axis, eight directions spaced 2/7 apart from -1 (up) to +1 (up-left),
  // and a resting value outside -1..1. A hat is assumed when all four directions share one axis.
  const HAT_STEP = 2 / 7;
  const hatSlot = v => (Math.abs(v) > 1.05 ? -1 : ((Math.round((v + 1) / HAT_STEP) % 8) + 8) % 8);
  function hatInfo(map) {
    const d = ['up', 'right', 'down', 'left'].map(k => map[k] && map[k][0]);
    if (!d.every(b => b && b.type === 'axis') || !d.every(b => b.index === d[0].index)) return null;
    return { index: d[0].index, slots: { up: hatSlot(d[0].value), right: hatSlot(d[1].value), down: hatSlot(d[2].value), left: hatSlot(d[3].value) } };
  }
  const cache = new Map();
  function compiled(pad) {
    const map = mappingFor(pad);
    const k = pad.id + '|' + pad.mapping;
    let c = cache.get(k);
    if (!c || c.map !== map) { c = { map, hat: hatInfo(map) }; cache.set(k, c); }
    return c;
  }

  function bindingActive(pad, b) {
    if (!b) return false;
    if (b.type === 'button') { const btn = pad.buttons[b.index]; return !!btn && (btn.pressed || btn.value > 0.5); }
    if (b.type === 'axis') {
      const v = pad.axes[b.index];
      if (v == null) return false;
      if (Math.abs(v - b.value) < 0.25) return true;
      return Math.abs(b.value) > 0.9 && Math.abs(v) <= 1.05 && v * Math.sign(b.value) > 0.5;
    }
    return false;
  }

  // Every action's state on one pad.
  function padState(pad) {
    const { map, hat } = compiled(pad);
    const s = {};
    for (const a of ACTIONS) s[a] = (map[a] || []).some(b => bindingActive(pad, b));
    if (hat) {
      const slot = hatSlot(pad.axes[hat.index]);
      for (const d of ['up', 'right', 'down', 'left']) {
        const t = hat.slots[d];
        s[d] = slot >= 0 && t >= 0 && Math.min((slot - t + 8) % 8, (t - slot + 8) % 8) <= 1;
      }
    }
    return s;
  }

  function pads() {
    const list = navigator.getGamepads ? navigator.getGamepads() : [];
    return Array.from(list || []).filter(p => p && p.connected);
  }

  // ---- keyboard ----
  const down = new Set();
  window.addEventListener('keydown', e => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA')) return;
    down.add(e.code);
    if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Backspace') e.preventDefault();
  });
  window.addEventListener('keyup', e => down.delete(e.code));
  window.addEventListener('blur', () => down.clear());

  let prev = {};
  let lastSource = 'keyboard';
  function read(opts) {
    const useKeys = !opts || opts.keyboard !== false;
    const s = {};
    for (const a of ACTIONS) s[a] = false;
    let padUsed = false, keyUsed = false;
    const list = pads();
    for (const pad of list) {
      const ps = padState(pad);
      for (const a of ACTIONS) if (ps[a]) { s[a] = true; padUsed = true; }
    }
    if (useKeys) for (const a of ACTIONS) if (KEYS[a].some(k => down.has(k))) { s[a] = true; keyUsed = true; }
    if (padUsed) lastSource = 'gamepad'; else if (keyUsed) lastSource = 'keyboard';
    s.pressed = {};
    for (const a of ACTIONS) s.pressed[a] = s[a] && !prev[a];
    prev = Object.assign({}, s);
    s.x = (s.right ? 1 : 0) - (s.left ? 1 : 0);
    s.y = (s.up ? 1 : 0) - (s.down ? 1 : 0);
    s.pads = list.map(p => p.id);
    s.source = lastSource;
    return s;
  }

  // Short rumble on every pad that supports it. Most NES pads don't; that's fine.
  function rumble(ms, strong) {
    for (const pad of pads()) {
      const act = pad.vibrationActuator;
      if (!act || !act.playEffect) continue;
      try { act.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: Math.min(1, strong * 0.6) }).catch(() => {}); } catch (e) {}
    }
  }

  function describe(b) {
    if (!b) return '—';
    if (b.type === 'button') return 'Button ' + b.index;
    return 'Axis ' + b.index + ' ' + (b.value > 0 ? '+' : '') + (+b.value).toFixed(2);
  }

  window.GamepadInput = {
    KEY, ACTIONS, LABELS, KEYS, STANDARD, GENERIC,
    pads, read, rumble, describe, padState, bindingActive,
    mappingFor, savedMapping, defaultMapping, saveMapping, clearMapping,
  };
})();

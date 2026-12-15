// Shared anaglyph settings, stored in localStorage so the calibration page
// and every demo use the same lens colours.
(function () {
  const KEY = 'anaglyph.settings.v1';

  const PRESETS = {
    'red-cyan':  { label: 'Red / Cyan (most common)', left: [255, 0, 0], right: [0, 255, 255] },
    'red-blue':  { label: 'Red / Blue',               left: [255, 0, 0], right: [0, 0, 255] },
    'red-green': { label: 'Red / Green',              left: [255, 0, 0], right: [0, 255, 0] },
    'green-magenta': { label: 'Green / Magenta',      left: [0, 255, 0], right: [255, 0, 255] },
  };

  const DEFAULTS = {
    preset: 'red-blue',
    left: [255, 0, 0],      // colour shown to the LEFT eye's lens
    right: [0, 0, 255],     // colour shown to the RIGHT eye's lens
    leftGain: 0.37,         // 0..1, used to balance brightness between eyes
    rightGain: 0.45,
    swap: false,            // true if the glasses are worn the other way round
    leakL: 0,               // 0..0.4: how much of the RIGHT image the left lens lets through
    leakR: 0,               // 0..0.4: how much of the LEFT image the right lens lets through
  };

  function clampByte(v) { return Math.max(0, Math.min(255, Math.round(+v || 0))); }

  function sanitize(s) {
    const out = Object.assign({}, DEFAULTS, s || {});
    out.left = (Array.isArray(out.left) ? out.left : DEFAULTS.left).slice(0, 3).map(clampByte);
    out.right = (Array.isArray(out.right) ? out.right : DEFAULTS.right).slice(0, 3).map(clampByte);
    out.leftGain = Math.max(0, Math.min(1, +out.leftGain));
    out.rightGain = Math.max(0, Math.min(1, +out.rightGain));
    if (!isFinite(out.leftGain)) out.leftGain = 1;
    if (!isFinite(out.rightGain)) out.rightGain = 1;
    out.swap = !!out.swap;
    for (const k of ['leakL', 'leakR']) {
      out[k] = Math.max(0, Math.min(0.4, +out[k]));
      if (!isFinite(out[k])) out[k] = 0;
    }
    return out;
  }

  function load() {
    try { return sanitize(JSON.parse(localStorage.getItem(KEY))); }
    catch (e) { return sanitize(null); }
  }

  function save(s) {
    const clean = sanitize(s);
    try { localStorage.setItem(KEY, JSON.stringify(clean)); } catch (e) { /* private mode etc. */ }
    return clean;
  }

  // Final per-eye colours as 0..1 floats, with gain and swap applied.
  // Returns { L: [r,g,b], R: [r,g,b] } where L is what the left eye's image is tinted with.
  function eyeColors(s) {
    const l = s.left.map(v => v / 255 * s.leftGain);
    const r = s.right.map(v => v / 255 * s.rightGain);
    return s.swap ? { L: r, R: l } : { L: l, R: r };
  }

  function css(rgb, gain) {
    const g = gain == null ? 1 : gain;
    return 'rgb(' + rgb.map(v => Math.round(v * g)).join(',') + ')';
  }

  // Ghost cancellation, in linear light. Each eye perceives its own image plus a
  // fraction of the other one:  seenL = L' + leakL * R',  seenR = R' + leakR * L'.
  // Solving for L', R' removes the ghost. The black level is lifted to
  // b = max(leak) first so the result never needs negative light.
  // l, r: linear 0..1 brightness for each eye. Returns [l', r'].
  function ghostCancel(l, r, leakL, leakR) {
    if (!leakL && !leakR) return [l, r];
    const b = Math.max(leakL, leakR), k = 1 - b;
    const lt = b + k * l, rt = b + k * r, den = 1 - leakL * leakR;
    return [Math.min(1, Math.max(0, (lt - leakL * rt) / den)),
            Math.min(1, Math.max(0, (rt - leakR * lt) / den))];
  }

  window.AnaglyphSettings = { KEY, PRESETS, DEFAULTS, load, save, sanitize, eyeColors, css, ghostCancel };
})();

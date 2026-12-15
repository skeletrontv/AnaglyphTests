// Scaffold for full-screen 2D anaglyph demos.
//
// A demo draws each eye as a GREYSCALE image on an ordinary 2D canvas
// (white = bright). A small WebGL pass then tints the two images with the
// calibrated lens colours, applies brightness balance and ghost cancellation,
// and adds them together.
//
//   Demo.run({
//     key: 'stars',                        // localStorage key for the sliders
//     controls: [{ id, label, min, max, step, value, fmt }],
//     init(api),                           // optional, once
//     update(dt, api),                     // optional, every frame (skipped while paused)
//     draw(ctx, eye, api),                 // per eye: eye = -1 left, +1 right
//     defaults: { conv: 5 },               // optional starting values for the shared sliders
//   });
//
// api gives: w, h (CSS px), p (slider values), t (seconds), canvas,
// and project(x, y, z, eye) -> [sx, sy, s] for a camera at the origin looking
// down +z, where s is pixels per world unit at that depth.
(function () {
  const AS = window.AnaglyphSettings;
  const FL = 1.1;   // focal length in screen heights (same as the tunnel)

  const VS = 'attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;uv.y=1.-uv.y;gl_Position=vec4(p,0.,1.);}';
  const FS = `precision mediump float;
varying vec2 uv;
uniform sampler2D tL, tR;
uniform vec3 colL, colR;
uniform vec2 leak;
void main(){
  float l = texture2D(tL, uv).r, r = texture2D(tR, uv).r;
  if (leak.x + leak.y > 0.0) {
    float b = max(leak.x, leak.y), k = 1.0 - b;
    float lt = b + k * pow(l, 2.2), rt = b + k * pow(r, 2.2), den = 1.0 - leak.x * leak.y;
    l = pow(clamp((lt - leak.x * rt) / den, 0.0, 1.0), 1.0 / 2.2);
    r = pow(clamp((rt - leak.y * lt) / den, 0.0, 1.0), 1.0 / 2.2);
  }
  gl_FragColor = vec4(clamp(l * colL + r * colR, 0.0, 1.0), 1.0);
}`;

  function makeCompositor(canvas) {
    const gl = canvas.getContext('webgl', { antialias: false, preserveDrawingBuffer: true });
    if (!gl) return null;
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tex = [0, 1].map(i => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    });
    gl.uniform1i(gl.getUniformLocation(prog, 'tL'), 0);
    gl.uniform1i(gl.getUniformLocation(prog, 'tR'), 1);
    const U = { colL: gl.getUniformLocation(prog, 'colL'), colR: gl.getUniformLocation(prog, 'colR'), leak: gl.getUniformLocation(prog, 'leak') };
    return function composite(left, right, lens) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      [left, right].forEach((src, i) => {
        gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      });
      const c = AS.eyeColors(lens);
      gl.uniform3fv(U.colL, c.L); gl.uniform3fv(U.colR, c.R);
      gl.uniform2f(U.leak, lens.leakL, lens.leakR);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
  }

  function run(demo) {
    const $ = id => document.getElementById(id);
    const canvas = $('stage');
    const composite = makeCompositor(canvas);
    if (!composite) { $('err').style.display = 'grid'; $('ui').style.display = 'none'; return; }

    // ---- sliders: shared depth controls + the demo's own ----
    const controls = [
      { id: 'depth', label: '3D strength', min: 0, max: 0.08, step: 0.001, value: 0.035, fmt: v => Math.round(v * 100) + '%' },
      { id: 'conv', label: 'Screen depth (things nearer than this pop out)', min: 1.5, max: 12, step: 0.1, value: 4, fmt: v => v.toFixed(1) },
      { id: 'quality', label: 'Resolution', min: 0.3, max: 1, step: 0.05, value: 1, fmt: v => Math.round(v * 100) + '%' },
    ].concat(demo.controls || []);
    // a demo can change the shared sliders' starting values: defaults: { conv: 5 }
    for (const c of controls) if (demo.defaults && c.id in demo.defaults) c.value = demo.defaults[c.id];
    const KEY = 'anaglyph.demo.' + demo.key;
    const p = {};
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
    for (const c of controls) p[c.id] = (c.id in saved && isFinite(+saved[c.id])) ? Math.min(c.max, Math.max(c.min, +saved[c.id])) : c.value;
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) {} };

    $('controls').innerHTML = controls.map(c =>
      `<div class="f"><label for="c-${c.id}">${c.label}</label><input type="range" id="c-${c.id}" min="${c.min}" max="${c.max}" step="${c.step}"><output id="c-${c.id}o"></output></div>`).join('');
    const fmtOf = c => c.fmt || (v => String(v));
    for (const c of controls) {
      const el = $('c-' + c.id), out = $('c-' + c.id + 'o');
      el.value = p[c.id]; out.textContent = fmtOf(c)(p[c.id]);
      el.addEventListener('input', () => {
        p[c.id] = +el.value; out.textContent = fmtOf(c)(p[c.id]); save();
        if (c.id === 'quality') resize();
      });
    }

    let lens = AS.load();
    window.addEventListener('storage', e => { if (e.key === AS.KEY) lens = AS.load(); });

    // ---- eye canvases ----
    const eyes = [document.createElement('canvas'), document.createElement('canvas')];
    const ctxs = eyes.map(c => c.getContext('2d'));
    const api = { w: 1, h: 1, p, t: 0, canvas, dpr: 1, project };

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2) * p.quality;
      api.w = canvas.clientWidth; api.h = canvas.clientHeight; api.dpr = dpr;
      const W = Math.max(1, Math.round(api.w * dpr)), H = Math.max(1, Math.round(api.h * dpr));
      canvas.width = W; canvas.height = H;
      for (const e of eyes) { e.width = W; e.height = H; }
      if (demo.resize) demo.resize(api);
    }
    window.addEventListener('resize', resize);

    function project(x, y, z, eye) {
      const C = p.conv, sep = p.depth * C / FL, ex = eye * sep / 2;
      const f = api.h * FL;
      return [api.w / 2 + f * ((x - ex) / z + ex / C), api.h / 2 - f * y / z, f / z];
    }

    resize();
    if (demo.init) demo.init(api);

    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let paused = reduced && !demo.static, last = performance.now();
    const pauseBtn = $('pause');
    if (pauseBtn) pauseBtn.textContent = paused ? 'Play' : 'Pause';

    function render() {
      [-1, 1].forEach((eye, i) => {
        const x = ctxs[i];
        x.setTransform(api.dpr, 0, 0, api.dpr, 0, 0);
        x.globalCompositeOperation = 'source-over';
        x.globalAlpha = 1;
        x.fillStyle = '#000'; x.fillRect(0, 0, api.w, api.h);
        demo.draw(x, eye, api);
      });
      composite(eyes[0], eyes[1], lens);
    }
    function frame(now) {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (!paused) { api.t += dt; if (demo.update) demo.update(dt, api); }
      render();
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    // for tests: advance time without the rAF loop
    window.demo = { step(sec) { api.t += sec; if (demo.update) demo.update(sec, api); render(); }, api };

    function togglePause() { paused = !paused; if (pauseBtn) pauseBtn.textContent = paused ? 'Play' : 'Pause'; }
    function toggleUI() { $('ui').classList.toggle('hidden'); }
    function fullscreen() {
      try {
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen().catch(() => {});
      } catch (e) {}
    }
    if (pauseBtn) pauseBtn.addEventListener('click', togglePause);
    $('hide').addEventListener('click', toggleUI);
    $('fs').addEventListener('click', fullscreen);
    window.addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
      if (e.key === 'h' || e.key === 'H') toggleUI();
      else if (e.key === ' ' && pauseBtn) { e.preventDefault(); togglePause(); }
      else if (e.key === 'f' || e.key === 'F') fullscreen();
      else if (demo.key && demo.onKey) demo.onKey(e, api);
    });
    return api;
  }

  window.Demo = { run, FL };
})();

# Anaglyph tests

Red/cyan (or red/blue) 3D anaglyph experiments that run straight in the browser. No build step.

- `index.html` – hub page
- `calibration.html` – match the on-screen colours to your glasses
  1. Which lens sees what (and a swap-eyes toggle)
  2. Ghost hunt: each lens should completely hide the other eye's colour
  3. Brightness balance between the eyes
  4. Depth check: pop-out tiles plus a random-dot stereogram
- `tunnel.html` – WebGL ray-marched tunnel, rendered once per eye with off-axis stereo cameras
- `js/settings.js` – shared settings, saved in `localStorage` (`anaglyph.settings.v1`)

## How the colour mixing works

Each eye gets its own greyscale image. The left image is multiplied by the left lens colour, the right image by the right lens colour, and the two are added. With the default red `(255,0,0)` and cyan `(0,255,255)` the eyes never share a channel. The calibration page lets you change those colours and the per-eye brightness, and every demo reads them.

## Running locally

Open `index.html`, or serve the folder (`python3 -m http.server`) so `localStorage` is shared between pages on every browser.

Tunnel keys: `H` hide panel, `Space` pause, `F` full screen.

# Anaglyph tests

Red/cyan (or red/blue) 3D anaglyph experiments that run straight in the browser. No build step.

- `index.html` – hub page
- `calibration.html` – match the on-screen colours to your glasses
  1. Which lens sees what (and a swap-eyes toggle)
  2. Ghost hunt: each lens should completely hide the other eye's colour
  3. Brightness balance between the eyes
  4. Depth check: pop-out tiles plus a random-dot stereogram
- `tunnel.html` – WebGL ray-marched tunnel, rendered once per eye with off-axis stereo cameras
- `starfield.html` – stars streaming toward you; pointer steers
- `wireframes.html` – spinning wireframe shapes at several depths; drag to spin
- `centerpiece.html` – one big shape mid-screen: self-solving puzzle cube (wire or solid), globe, geodesic sphere, tesseract, torus knot, double helix
- `paint.html` – draw strokes that hang at different depths (scroll / `[` `]` to change depth)
- `js/demo.js` + `css/demo.css` – scaffold for 2D demos: draw each eye in greyscale on a canvas, and a WebGL pass tints, balances and ghost-cancels them
- `js/settings.js` – shared settings, saved in `localStorage` (`anaglyph.settings.v1`)

## How the colour mixing works

Each eye gets its own greyscale image. The left image is multiplied by the left lens colour, the right image by the right lens colour, and the two are added. The default is red `(255,0,0)` / blue `(0,0,255)` with brightness balance L 37% / R 45%; a Red / Cyan preset is also there. With pure primaries the eyes never share a channel. The calibration page lets you change those colours and the per-eye brightness, and every demo reads them.

## Running locally

Open `index.html`, or serve the folder (`python3 -m http.server`) so `localStorage` is shared between pages on every browser.

Tunnel keys: `H` hide panel, `Space` pause, `F` full screen.

## Ghost cancellation

Cheap glasses let a little of the other eye's colour through. Dimming the colours doesn't fix that, because the ghost dims by the same amount. The **Ghost cancel** sliders on the calibration page set how much each lens leaks; the pages then subtract that leak in linear light (`ghostCancel` in `js/settings.js`, mirrored in the tunnel shader). The black level is lifted by the leak amount so there is always light to subtract from.

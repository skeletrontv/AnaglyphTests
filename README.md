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
- `asteroids.html` – game: steer a ship in X/Y down an undulating tunnel (same winding path as `tunnel.html`, "Tunnel bends" slider), shoot or dodge asteroids. Big rocks take two hits and split. Score, lives, levels that speed up, best score saved
- `dungeon.html` – game: top-down dungeon crawler. Every floor is a new procedural dungeon of rooms: fight slimes, bats, eyes and knights, find small keys and the boss key, push blocks onto plates, light every brazier before they burn out, bomb cracked walls into secret rooms, beat the guardian and take the stairs down. Walls rise out of the screen, bats fly in front of it
- `runner.html` – game: Void runner. Race a hover craft down an endless road of floating tiles in space. Steer left/right, speed up or brake, jump gaps, hop onto raised blocks, steer round tall walls, hit boost strips and bounce pads. The road is built from random patterns as you go and gets harder (and faster) every sector. Driving into the face of a block or falling off costs a life. Distance score, best saved
- `gamepad.html` – gamepad setup: shows connected pads, lights up an NES pad drawing, maps Up/Down/Left/Right/A/B/Select/Start one by one, raw button/axis readout, test area, rumble test
- `js/gamepad.js` – shared gamepad + keyboard input; mappings saved per pad in `localStorage` (`anaglyph.gamepad.v1`). Handles D-pads reported as buttons, as two axes, or as one 8-way hat axis
- `js/demo.js` + `css/demo.css` – scaffold for 2D demos: draw each eye in greyscale on a canvas, and a WebGL pass tints, balances and ghost-cancels them
- `js/settings.js` – shared settings, saved in `localStorage` (`anaglyph.settings.v1`)

## How the colour mixing works

Each eye gets its own greyscale image. The left image is multiplied by the left lens colour, the right image by the right lens colour, and the two are added. The default is red `(255,0,0)` / blue `(0,0,255)` with brightness balance L 37% / R 45%; a Red / Cyan preset is also there. With pure primaries the eyes never share a channel. The calibration page lets you change those colours and the per-eye brightness, and every demo reads them.

## Running locally

Open `index.html`, or serve the folder (`python3 -m http.server`) so `localStorage` is shared between pages on every browser.

Tunnel keys: `H` hide panel, `Space` pause, `F` full screen.

Asteroid tunnel controls: D-pad / arrows move, A / `Z` / `Space` fire, Start / `Enter` pause, Select / `H` settings panel, `F` full screen.

Void runner controls: D-pad / arrows left-right steer, up-down speed, A / `Z` / `Space` jump, Start / `Enter` pause, Select / `H` settings panel.

Dungeon controls: D-pad / arrows move, A / `Z` sword, B / `X` tap to open, read, push, light or use your item (bombs or boomerang), hold B for the map and items, Start / `Enter` menu, Select / `H` settings panel.

## Gamepads

Browsers only list a pad after a button on it is pressed while the page is open, and some only allow gamepads on secure pages (`localhost`, `file://` or `https://`). Browsers remap pads they recognise to the "standard" layout, which works with no setup. Most cheap USB NES pads aren't recognised, so the default for those is a guess (D-pad on axes 0/1, A = button 1, B = 0, Select = 8, Start = 9); run **Map all buttons** on `gamepad.html` once and the game uses that mapping from then on.

## Ghost cancellation

Cheap glasses let a little of the other eye's colour through. Dimming the colours doesn't fix that, because the ghost dims by the same amount. The **Ghost cancel** sliders on the calibration page set how much each lens leaks; the pages then subtract that leak in linear light (`ghostCancel` in `js/settings.js`, mirrored in the tunnel shader). The black level is lifted by the leak amount so there is always light to subtract from.

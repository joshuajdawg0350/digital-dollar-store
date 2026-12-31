# Hustle City: Gone in 62 Seconds. Skin kit for Astra

You can give everything below a new look with picture files. No code needed.

## Working rules
- Work on the `astra-skins` branch, in `hustle-city-gone-in-62-seconds/source/`. Anything on `main` goes live in the Arcade.
- Joshua approves the look before it moves to `main`.
- Keep it HUSTLE CITY: no real brand logos, no characters or art from other games or films, no drug references. Dry streets, no rain.
- Each of the 25 cars stays its own car. No two share a paint job.

## Cars
Put a picture in `src/skins/` named after the car: `firefly.webp`. PNG, JPG and WebP all work. It replaces that car's skin.
- Sheet: 2048 x 2432 pixels. Layout: `skins-kit/car-sheet-template.png`. The current 25 in `src/skins/` are working examples.
- Transparent areas show the car's own paint. Gloss, reflections, dents and dirt come from the game, so paint flat color, not shadows or shine.
- Names: firefly lagoon mercury juno phantom yellowjack atlas mercy halo vega cinder nova violet comet jade jet bishop raven pearl roxy falcon echo midnight venom eleanor

## The city
Put pictures in `src/skins/world/`. The file name decides where each one goes. The picture the game uses today for every surface is in `skins-kit/world-now/`, at the right size and layout. Copy one, paint over it, save it under the same name.

| Name | What it covers | Notes |
|---|---|---|
| `road` `sidewalk` `concrete` `grass` `brick` `block` | Ground and walls | Must repeat without seams. The game tints them, so stay fairly light |
| `facade-1` to `facade-5` | Buildings: glass, stone, brick, stucco, industrial | Must repeat. Keep the windows where they are |
| `facade-1-glow` to `facade-5-glow` | Windows lit at night | Black means unlit |
| `shops`, `shops-glow` | 24 shop fronts and their boards | 4 across, 6 down |
| `rooms` | Shop interiors seen through the glass | 4 across, 4 down |
| `posters`, `mural-1` to `mural-3` | Wall art | `posters` uses transparency |
| `leaves` | Every tree, hedge and bush | Four sprays, 2 across, 2 down. Keep each leaf where it is and use transparency |
| `palm`, `blades`, `fence` | Palm fronds, grass tufts, wire | Use transparency |
| `bark`, `palm-bark` | Trunks and branches | Must repeat |
| `tire` | Sidewall and tread | |
| `sign-...`, `sign-...-glow` | Every sign, by its words: `sign-roxy-drive-in` | See `world-now` for the full list |
| `sky` | The whole sky | 2:1 panorama. It replaces the day and night skies, and the moving clouds |
| `police` | All police cars | Car sheet |
| `traffic-cab`, `traffic-van` and so on | Ordinary traffic | Car sheet. Kinds: baja baron cab classic coyote estate fang fastback kaido limo lowline pickup pulse rally regent shuttle sovereign speedster starfin summit torque van |

Cracks, tar, oil, stains, chipped slabs and fallen plaster are laid on by the game over your picture, so paint roads, sidewalks and walls clean. The standing grass close to the player keeps its own green for now, so keep `grass` a green that sits next to it.

## See it
- Quickest: open the game, then **Options**, **Load a skin pack**, and pick any number of pictures. They go on by file name and last until you reload.
- For keeps: `node build.cjs` writes `index.html` here with your pictures inside. Then `node test.cjs`. All 49 checks should pass.
- To hand it over, copy that `index.html` over the one in the folder above, on your branch.

Keep the finished `index.html` under about 20 MB so phones can load it. WebP at quality 80 is a good target.

## Real 3D car models
Put a `.glb` named after a car in `src/models/`. It replaces that car's body up close. Name wheel parts `wheel` so they turn. These cars do not crumple.

## Not skinnable with pictures yet
People, street furniture, wheels and trim, smoke, and the on-screen display. Their colors are in the code: people in `src/scene.js`, wheels and trim in `src/personal.js`, the display in `src/hud.css`.

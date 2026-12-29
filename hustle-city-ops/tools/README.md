# Hustle City Ops development checks

Run from the game directory with Node.js and Python 3.11 or later. The browser only needs the runtime files outside this tools directory. Keep the release HTML outside the game directory when building it.

- Run `node tools/objectives.cjs` to simulate RED OPS and the campaign with one and four players. The test forces a wipe at each objective, moves to targets, applies damage and checks the resulting state changes and snapshot reads. It does not test human aiming, routing between objectives, balancing or live networking.
- After changing the maps, run `blender -b --factory-startup -t 3 -P tools/bake.py` with Blender 4.3.2. The bake rebuilds contact.js from the actual packed district meshes. Sampling is deterministic and uses the game's Y-up axes.
- After changing runtime files, run `python3 tools/cache.py` to update the service worker's offline cache generation.
- From an empty output directory, run `python3 /path/to/hustle-city-ops/tools/export.py` to build a self-contained HTML with embedded sound credits. The build also checks the combined scripts with Node.js.

For hosted games, the existing room service is optional. Direct connections use STUN by default. A host that needs TURN can set window.ICE_SERVERS with short-lived server-issued credentials before loading net.js. Never put permanent relay credentials into a build.

Run `blender -b --factory-startup -t 3 -P tools/upper.py` after any change to district meshes. This writes each upper.bin in vertex order, including near occlusion, lunar visibility and window coordinates. Regenerate the cache after baking. Open with #skyline for the two upper cameras. Drag the scene to look around or use the arrow keys. Lobby returns to normal play.

Run `node tools/heights.cjs` to check each ladder, regroup, floor contact, sightlines, drop and flag recovery. It also fires the M7 in each district and exercises the network snapshots for four players, including one missed climb. This uses simulated network delay.

Run `node tools/square.cjs` for eight solo runs from the opening spawn through both switches using movement, aim and firing. A separate test isolates a guard in Springfield and checks active fire before, during and after ten seconds behind the store wall. Run `node tools/gameplay.cjs` to check checkpoint counts on the host and guest, walking routes, cover and RED OPS pacing.

Run `node tools/closeout.cjs` to exercise 25 cm taps, assisted walking, trigger checks, the Springfield concrete barrier and magazine refills. The guard uses campaign AI with movement held still. The tests include a ten-second covered interval, queued shots, impacts from both sides and an exposed control at each end.

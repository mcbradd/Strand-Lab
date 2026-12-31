# Strand Lab

[Play the interactive portrait](https://mcbradd.github.io/Strand-Lab/) · [Fiber microscope](https://mcbradd.github.io/Strand-Lab/fiber.html) · [Research notes](https://mcbradd.github.io/Strand-Lab/research/)

This work in progress reconstructs one 38.97-second iPhone performance as an animated 3D portrait. Drag to orbit around the eyes. Scroll or pinch to move closer. Pause and use the timeline to inspect a brush pass. In Playground, comb the hair, lift a lock or blow it sideways. Breakdown lets you inspect the curves, surface geometry and lighting.

The animation uses a fixed 1,169-frame performance cache. The groom and prop paths are authored to the action. The camera is stabilized. Shapes outside the observed facial arc, hands, garments and optical properties are estimates. The HDR room is a substitute with rotational coverage. The film has no audio. The source movie and production capture files stay local.

## Run locally

Serve this directory over HTTP, for example with `python -m http.server 8000 --bind 127.0.0.1`. Open the local address in a WebGL 2 browser. The project uses ES modules and a bundled copy of Three.js r188. Try `?tier=low`, `?tier=medium` or `?tier=high` to override the automatic profile, and `?t=18.1` to hold a particular time in seconds.

## Credits

- The face track and tessellation use [MediaPipe](https://github.com/google-ai-edge/mediapipe) under [Apache 2.0](vendor/mediapipe-LICENSE.txt). The fitted surface is extended to an inferred skull and subdivided.
- [Artist Workshop](https://polyhaven.com/a/artist_workshop) by Oliksiy Yakovlyev, Poly Haven, [CC0](assets/room.txt).
- [Three.js](vendor/three-LICENSE.txt), [Instrument Serif](vendor/serif-LICENSE.txt) and [DM Sans](vendor/sans-LICENSE.txt).

The performer’s likeness, derived textures and motion are personal creative material. The licenses above apply to their respective components.

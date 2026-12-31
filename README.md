# Strand Lab

[Play the interactive portrait](https://mcbradd.github.io/Strand-Lab/) · [Fiber microscope](https://mcbradd.github.io/Strand-Lab/fiber.html) · [Research notes](https://mcbradd.github.io/Strand-Lab/research/)

This browser study reconstructs a 38.97-second iPhone performance as an animated 3D portrait. Drag to orbit around the eyes. Scroll or pinch to move closer. Pause and use the timeline to inspect a brush pass. In Playground, comb the hair, lift a lock, turn on the wind, shake the head or try Flip in profile. Open Breakdown to inspect the curves and surface geometry, move the light and adjust skin diffusion or pupil size.

The animation uses a fixed 1,169-frame performance cache. An additional turn and still photographs constrain the profile, nape, skin and clothing. The groom and prop paths are authored to the action. The camera is stabilized and pulls back for hand contact until you move it. Hidden contours, individual fiber contact, hand depth and optical properties are estimates. A defocused panorama supplies the room. The original narration and brushing sounds play in sync with the film. If autoplay is blocked, choose Enable sound. The speaker button remembers your mute choice. A separate brushing take guides the paddle, highlight placement, falling hair and iris colors. The source movie and production capture files stay local.

## Run locally

Serve this directory over HTTP, for example with `python -m http.server 8000 --bind 127.0.0.1`. Open the local address in a WebGL 2 browser. The project uses ES modules and a bundled copy of Three.js r188. Try `?tier=eco`, `?tier=low`, `?tier=medium` or `?tier=high` to override the automatic profile, and `?t=18.1` to hold a particular time in seconds.

## Credits

- The face track and tessellation use [MediaPipe](https://github.com/google-ai-edge/mediapipe) under [Apache 2.0](vendor/mediapipe-LICENSE.txt). The fitted surface is extended to an inferred skull and subdivided.
- The [studio panorama](assets/room.txt) uses broad color samples from a separate wide-angle sweep. Screen contents have been removed.
- [Three.js](vendor/three-LICENSE.txt), [Instrument Serif](vendor/serif-LICENSE.txt) and [DM Sans](vendor/sans-LICENSE.txt).

The performer’s likeness, derived textures and motion are personal creative material. The licenses above apply to their respective components.

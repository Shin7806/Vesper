# VESPER / 01, second version

A concept listening instrument for a shared table. Twenty-four small emitters in a ring aim sound at one person.

## Files

| File | What it is |
| --- | --- |
| `VESPER-02.blend` | Editable Blender source, every part separate, textures packed |
| `VESPER-02.html` | The whole site in one file, written by `npm run build`. Opens from disk with a double click |
| `dist/` | The site for hosting |
| `public/models/vesper.glb` | Web model, 878,968 triangles, 6.9 MB |
| `public/models/vesper-lite.glb` | Lighter model for phones and weaker graphics, 388,417 triangles, 3.9 MB |
| `public/posters/`, `public/og.jpg` | Still pictures for browsers without 3D, and the share image |

## Model

- 37 components, 24 materials, 269.8 × 265.9 × 105.6 mm.
- Everything is made by Python in `model/`: `ring.py`, `shells.py`, `base.py`, with shared shapes in `kit.py` and measurements in `layout.py`. `circuits.py` draws the two circuit boards.
- `npm run model` rebuilds it all with Blender 5.3 in under a minute. Set `BLENDER_PATH` if Blender is not at `D:/blender/blender.exe`. One group alone: `node model/build.mjs shells`.
- Sizes and triangle counts shown on the site are read from the exported model, so they follow any change.
- After changing the model, start the site and run `npm run posters`, then `npm run build`.

## Website

- `npm run dev` starts it on http://localhost:5190. `npm run build` writes `dist/` and `VESPER-02.html`.
- `src/engine/` draws the scene: sky and water, materials, the live ink drawing, the sound field, and the quality control that adjusts resolution to the device.
- `src/engine/timeline.js` holds the camera, light and explosion for every chapter. Start there to change a shot.
- `src/ui/` holds the page, workbench, finder and settings. `Slide.jsx` holds the three workbench sliders. `src/content/parts.js` holds the part descriptions.
- Visitors choose picture quality, motion, units and sound in the page's own settings.

## Tests

With `npm run dev` running: `npm test` checks settings, finder, story, keyboard, sound, reduced motion, and the workbench sliders and part lists. `node tools/bench.mjs <folder> 1440x900` drives the workbench. `node tools/ui.mjs built <address>` checks a finished build, and `node tools/ui.mjs fallback <address>` checks the page with 3D switched off.

## What is real and what is not

- The interference pattern is calculated from the 24 emitter positions. Ripples are drawn about 2.4 times longer than a 40 kHz wave so they can be seen.
- What you hear is a synthesised demonstration that follows the calculated beam. It is not a recording.
- The object is designed for the eye. It has not been engineered for manufacture, and private listening at this size is a proposal, not a tested result.

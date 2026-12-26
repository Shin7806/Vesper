<div align="center">

<a href="https://vesper-01.vercel.app/"><img src="media/01-dusk.jpg" alt="Vesper / 01, a porcelain and graphite ring standing on still water at sunset" width="100%"></a>

# VESPER / 01

**A listening instrument for shared rooms.**<br>
It aims sound at one person, and the rest of the table stays quiet.

### [Open the live site](https://vesper-01.vercel.app/)

Designed, modelled and built by [Dhruv Poddar](https://dhruvpoddar.is-a.dev/)

</div>

<br>

Vesper is a concept object with a website built around it. You scroll through one evening. The sun starts at the horizon and ends 18 degrees below it, and on the way the instrument opens, comes apart, aims its sound, turns into an ink drawing and shows how it was made. Then you get to hold it.

Everything you see is live 3D in the browser. No video, no pre-rendered frames.

<br>

## Take it apart

<img src="media/take-apart.webp" alt="The instrument separating into its 37 components and closing again" width="100%">

37 components, each one modelled: a diaphragm with 120 folds, a ring of 24 emitters, two circuit boards, the hinges, the battery cells and the screws.

<table>
<tr>
<td width="50%"><img src="media/09-folds.jpg" alt="Close view of the folded titanium diaphragm beside the porcelain shell"></td>
<td width="50%"><img src="media/10-hinge.jpg" alt="Close view of the hinge, base and glowing seam"></td>
</tr>
<tr>
<td>Heat-coloured titanium, turned metal, fired glaze. Surface detail is calculated in millimetres, so it holds up close.</td>
<td>The shells open on two hinges. Closing them is the off switch.</td>
</tr>
</table>

<br>

## One evening

<table>
<tr>
<td width="50%"><img src="media/02-shells.jpg" alt="The shells opening at dusk"><br><b>Shells.</b> At 20 degrees the ring is clear and the seams light up.</td>
<td width="50%"><img src="media/03-inside.jpg" alt="The ring exploded along its axis"><br><b>Inside.</b> The ring opens along its own axis, layer by layer.</td>
</tr>
<tr>
<td><img src="media/05-field.jpg" alt="Amber interference ripples aimed across dark water"><br><b>Field.</b> Drag the listener and the beam follows, live.</td>
<td><img src="media/06-drawing.jpg" alt="The instrument as an ink drawing on paper"><br><b>Drawing.</b> The same scene, inked by a shader that finds its edges.</td>
</tr>
<tr>
<td><img src="media/07-making.jpg" alt="The instrument split into clay, occlusion and normal views"><br><b>Making.</b> Clay, wireframe, occlusion and normals, side by side.</td>
<td><img src="media/08-night.jpg" alt="The instrument glowing at night with Venus above the horizon"><br><b>Night.</b> Venus is up. The instrument is the only lamp left.</td>
</tr>
</table>

<br>

## The workbench

<img src="media/ui-workbench.jpg" alt="The workbench with the diaphragm selected, part list on the left and view styles on the right" width="100%">

Turn it, slice it, pull it apart, change the hour. Pick any part to see its size, triangle count and materials. Switch between seven looks and four glazes, then save the picture.

<br>

## Sound you can see

<img src="media/sound-waves.webp" alt="Thin amber waves leaving the base in time with each note" width="100%">

Turn the sound on and each bell note sends one wave over the water, in the exact outline of the base. In the field chapter the volume follows the calculated beam: move out of it and the music fades.

<br>

## How it is made

```mermaid
flowchart LR
  A["Python scripts<br>every part, in mm"] --> B["Blender 5.3<br>builds and exports"]
  B --> C["Packed model<br>878,968 triangles, 6.9 MB"]
  B --> D["Light model<br>388,417 triangles, 3.9 MB"]
  C --> E["three.js scene<br>custom shaders"]
  D --> E
  F["24-emitter<br>sound field"] --> E
  F --> G["Web Audio<br>synthesised bells"]
  E --> H["The evening"]
  G --> H
```

- **The model is code.** [`model/`](model) holds the Python that builds every part. Change a measurement and the instrument, its drawings and its numbers all follow.
- **The sound field is calculated.** The waves of 24 emitters are added up twice: on the graphics chip for the ripples, and on the processor for the decibel figures and the volume. See [`field.js`](src/engine/field.js).
- **The sky is keyed to the sun.** Colour, afterglow, stars and Venus all depend on its altitude. See [`sky.js`](src/engine/sky.js).
- **The water is a real mirror.** A second camera draws the instrument from below the surface, and slow swells bend it. See [`water.js`](src/engine/water.js).
- **It adapts.** Resolution and effects adjust to your graphics chip while you watch. There is a reduced-motion mode, keyboard control, and still pictures when 3D is not available.

**Built with** three.js, React, Base UI, cmdk, NumberFlow, zustand and Vite. Modelled in Blender. Set in Science Gothic and Ysabeau.

<br>

## Run it

```bash
git clone https://github.com/Shin7806/Vesper.git
cd Vesper
npm install
npm run dev
```

Then open http://localhost:5190.

| Command | What it does |
| --- | --- |
| `npm run build` | Builds the site into `dist/`, plus `VESPER-02.html`, the whole site in one file |
| `npm run model` | Rebuilds the model. Needs Blender 5.3; set `BLENDER_PATH` to its program file |
| `npm test` | Drives the page in Chrome. Needs `npm run dev` running |
| `npm run media stills` | Shoots the pictures on this page |

More in [MODEL_HANDOFF.md](MODEL_HANDOFF.md).

<br>

## What is real and what is not

Vesper is a concept. The interference pattern is calculated from the emitter positions, but the ripples are drawn about 2.4 times longer than a 40 kHz wave so you can see them. The music is synthesised. The object is designed for the eye and has not been engineered for manufacture, and private listening at this size is a proposal, not a tested result.

## Licence

The website code is MIT. The Vesper design, 3D model, model scripts, pictures and writing are © 2026 Dhruv Poddar, all rights reserved. The full terms are in [LICENSE.md](LICENSE.md).

<br>

<div align="center">

<img src="media/turntable.webp" alt="The instrument turning once at dusk" width="640">

**Dhruv Poddar**<br>
[Portfolio](https://dhruvpoddar.is-a.dev/) · [LinkedIn](https://www.linkedin.com/in/dhruvpoddar/) · [GitHub](https://github.com/Shin7806)

</div>

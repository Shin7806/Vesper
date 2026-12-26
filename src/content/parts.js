import stats from './model-stats.json'
import { nodesOf } from '../engine/mechanism.js'

// Every entry is a component in the model. Sizes, triangles and materials come from the exported file.
const TEXT = {
  ScrewsFront: ['Fasteners', 'Twenty-four six-lobe machine screws, twelve a side, each with a real thread cut along its shaft.'],
  Bezel: ['Bezel', 'Anodised ring with a coin edge of 220 cuts. It clamps the diaphragm and carries 72 marks around its face.'],
  Diaphragm: ['Diaphragm', '120 folds of titanium. Each crease curves through radius and depth, and heat colours the metal from straw at the throat to blue at the rim.'],
  Surround: ['Surround', 'Half-roll of ribbed elastomer. It lets the diaphragm travel while keeping it centred.'],
  Spider: ['Spider', 'Corrugated, resin-dipped weave. It holds the voice coil in line with the magnet gap.'],
  Coil: ['Voice coil', '27 turns of copper on a kapton former, with two braided leads that flex as it moves.'],
  Magnets: ['Magnet ring', '24 nickel-plated segments with alternating poles, seated on a steel back plate.'],
  Emitters: ['Emitter barrel', '24 small transducers seated in a turned waveguide. Their timing is what aims the sound.'],
  Flex: ['Flex circuit', 'A kapton strip wrapped around the barrel, with gold lands for all 24 emitters and a tail to the logic board.'],
  Housing: ['Housing', 'The chassis. 48 vents open onto 192 copper fins.'],
  Logic: ['Logic board', 'One driver for each emitter, a signal processor at the foot, and copper routed between them.'],
  Spreader: ['Heat spreader', 'Copper plate with 96 radial fins and a nickel heat pipe that runs almost the full circle.'],
  RearPlate: ['Rear grille', '108 curved blades over dust cloth, held in a turned frame.'],
  Porcelain: ['Porcelain shells', 'Two glazed crescents, hollow behind a wall 2.7 mm thick. The left ends at 87 degrees and the right at 65.'],
  Spine: ['Spine', 'Ribs and stringers, built like an aircraft wing. The brittle shell hangs from this frame.'],
  Guide: ['Light guide', 'Amber seams fed by 36 small lamps on each side. They show the instrument is listening.'],
  Baffle: ['Baffle', 'Perforated liner that closes the open side of the shell, with a brass reed on either side of the light.'],
  Hinge: ['Hinge', 'Barrel knuckles, a 30-tooth drive gear and the socket that grips the porcelain.'],
  Axle: ['Axle', 'Steel shaft on two ball bearings, with torsion springs that carry the weight of the shell.'],
  Dial: ['Dial', 'Titanium grip with 90 flutes around a turned cap. One vermilion mark shows where you are.'],
  DialCore: ['Dial core', 'Ball bearing, slotted code wheel and three sensors that read it.'],
  Yoke: ['Yoke', 'Bridge, neck and cradle. Everything above the base stands on this part.'],
  Deck: ['Deck', 'The visible top of the base, hollow underneath, with intake slots and the rear ports.'],
  Drive: ['Shell drives', 'A motor and gear train under each hinge.'],
  Board: ['Main board', 'Processor, memory, power and two shield cans. The connectors line up with the ports in the deck.'],
  Cells: ['Cells', 'Two foil pouches on either side of the centre line, taped and wired to the main board.'],
  Ballast: ['Ballast', 'Brass counterweight, pocketed to tune its mass. It keeps the base down when the shells swing out.'],
  Keel: ['Keel', 'The tub that everything else is screwed into.'],
  Foot: ['Foot', 'Soft elastomer with a ribbed tread, so the table does not hear what you hear.']
}
const MATERIALS = {
  porcelain: ['Porcelain', '#ece7dc'], bisque: ['Bisque', '#b9b3a6'], graphite: ['Graphite anodising', '#454a51'], gunmetal: ['Gunmetal', '#85878a'], steel: ['Steel', '#c6c8ca'],
  titanium: ['Titanium', '#b9a58f'], titaniumback: null, nickel: ['Nickel', '#d6d1c6'], brass: ['Brass', '#c39a5c'], copper: ['Copper', '#c46f45'], gold: ['Gold', '#dcb067'], elastomer: ['Elastomer', '#26292e'],
  felt: ['Acoustic cloth', '#0b0c0e'], void: null, spider: ['Resin weave', '#a8622a'], kapton: ['Kapton', '#b3641c'], pcb: ['Circuit board', '#17403a'], chip: null, ceramiccap: null, foil: ['Foil', '#c8cacc'],
  ink: null, vermilion: ['Vermilion enamel', '#e2502a'], amber: ['Amber guide', '#ff9a3c'], led: null
}

export const PARTS = Object.fromEntries(Object.entries(TEXT).map(([id, [name, text]]) => {
  const nodes = nodesOf(id).map(n => stats.parts[n]).filter(Boolean)
  return [id, {
    id, name, text, pair: nodes.length > 1, size: nodes[0].size,
    tris: nodes.reduce((a, n) => a + n.tris, 0),
    materials: [...new Set(nodes.flatMap(n => n.materials))].map(m => MATERIALS[m]).filter(Boolean)
  }]
}))
export const STATS = stats
export const COMPONENTS = Object.keys(stats.parts).length

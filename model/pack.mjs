// Merges the three assemblies, shares their materials and compresses the result.
// Writes public/models/vesper.glb, vesper-lite.glb and src/content/model-stats.json
import { NodeIO, getBounds } from '@gltf-transform/core'
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'
import { dedup, mergeDocuments, prune, quantize, reorder, simplify, unpartition, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer'
import { mkdir, stat, writeFile } from 'node:fs/promises'

const root = new URL('../', import.meta.url)
const at = path => decodeURIComponent(new URL(path, root).pathname).replace(/^\/(\w:)/, '$1')
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready])
await mkdir(at('public/models/'), { recursive: true })
await mkdir(at('src/content/'), { recursive: true })
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder })

async function build(lite) {
  const [doc, ...rest] = await Promise.all(['ring', 'shells', 'base'].map(n => io.read(at(`model/build/${n}.glb`))))
  for (const other of rest) mergeDocuments(doc, other)
  const [scene, ...extra] = doc.getRoot().listScenes()
  for (const s of extra) {
    for (const node of s.listChildren()) scene.addChild(node)
    s.dispose()
  }
  const steps = [unpartition(), dedup(), weld()]
  if (lite) steps.push(simplify({ simplifier: MeshoptSimplifier, ratio: .22, error: .0009, lockBorder: false }))
  await doc.transform(...steps, prune({ keepAttributes: true }), reorder({ encoder: MeshoptEncoder }),
    quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14, quantizationVolume: 'mesh' }))
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
  return doc
}

function stats(doc) {
  const parts = {}
  let triangles = 0, meshes = 0
  for (const node of doc.getRoot().listScenes()[0].listChildren()) {
    let tris = 0
    const mats = new Set()
    node.traverse(n => n.getMesh()?.listPrimitives().forEach(p => {
      tris += p.getIndices().getCount() / 3
      meshes++
      mats.add(p.getMaterial().getName())
    }))
    const { min, max } = getBounds(node)
    parts[node.getName()] = { tris, materials: [...mats], size: max.map((v, i) => +((v - min[i]) * 1000).toFixed(1)) }
    triangles += tris
  }
  const { min, max } = getBounds(doc.getRoot().listScenes()[0])
  return { triangles, meshes, materials: doc.getRoot().listMaterials().length, size: max.map((v, i) => +((v - min[i]) * 1000).toFixed(1)), parts }
}

const [full, lite] = await Promise.all([build(false), build(true)])
const info = stats(full)
info.lite = stats(lite).triangles
await Promise.all([io.write(at('public/models/vesper.glb'), full), io.write(at('public/models/vesper-lite.glb'), lite),
  writeFile(at('src/content/model-stats.json'), JSON.stringify(info, null, 1))])
for (const f of ['vesper', 'vesper-lite']) console.log(f, ((await stat(at(`public/models/${f}.glb`))).size / 1048576).toFixed(2), 'MB')
console.log('triangles', info.triangles, 'lite', info.lite, 'meshes', info.meshes, 'materials', info.materials, 'mm', info.size.join(' x '))

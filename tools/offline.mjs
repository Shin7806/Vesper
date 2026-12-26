// Packs the built site into one HTML file that opens from disk with no server: node tools/offline.mjs
import { readFileSync, writeFileSync } from 'node:fs'
const read = f => readFileSync('dist/' + f, 'utf8')
const inline = (f, type) => `data:${type};base64,` + readFileSync('dist/' + f).toString('base64')
const data = (id, f, type) => `<script type="application/octet-stream" id="${id}">${inline(f, type)}</script>\n`
const swap = (s, find, make) => { if (!find.test(s)) throw Error('Not found in the built page: ' + find); return s.replace(find, make) }

let html = read('index.html')
html = html.replace(/\s*<link rel="(preload|modulepreload)"[^>]*>/g, '').replace(/\s*<meta (property="og:image|name="twitter)[^>]*>/g, '')
html = swap(html, /<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/, (_, f) =>
  '<style>' + read(f).replace(/url\(["']?[^"')]*?(fonts\/[^"')]+\.woff2)["']?\)/g, (_, p) => `url(${inline(p, 'font/woff2')})`) + '</style>')
let script = ''
html = swap(html, /\s*<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/, (_, f) => { script = read(f).replaceAll('</script', '<\\/script'); return '' })
const posters = ['dusk', 'shells', 'inside', 'signal', 'field', 'drawing', 'making', 'night']
html = swap(html, /<\/body>/, () =>
  data('vesper-model', 'models/vesper.glb', 'model/gltf-binary') + data('vesper-ring', 'textures/board-ring.webp', 'image/webp') +
  data('vesper-main', 'textures/board-main.webp', 'image/webp') +
  posters.map(p => data('poster-' + p, `posters/${p}.webp`, 'image/webp')).join('') + `<script type="module">${script}</script>\n</body>`)
if (!html.includes('data:font/woff2')) throw Error('Fonts were not embedded')
writeFileSync('VESPER-02.html', html)
console.log('VESPER-02.html', (html.length / 1048576).toFixed(1) + ' MB')

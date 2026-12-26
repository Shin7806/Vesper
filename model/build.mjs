// npm run model : rebuilds geometry, circuit artwork and packed files. Independent steps run together.
import { spawn } from 'node:child_process'
const blender = process.env.BLENDER_PATH || 'D:/blender/blender.exe'
const run = (name, cmd, args) => new Promise((done, fail) => {
  const t = Date.now()
  let log = ''
  const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] })
  p.stdout.on('data', d => log += d)
  p.stderr.on('data', d => log += d)
  p.on('error', fail)
  p.on('close', code => {
    console.log(`${name} ${code ? 'FAILED' : 'ok'} ${((Date.now() - t) / 1000).toFixed(1)}s`)
    if (code) return fail(Error(log.split('\n').slice(-20).join('\n')))
    console.log(log.split('\n').filter(l => /^(TOTAL|vesper|triangles|board)/.test(l)).join('\n'))
    done()
  })
})
const only = process.argv.slice(2)
const wanted = n => !only.length || only.includes(n)
const shape = n => run(n, blender, ['-b', '-t', '3', '--factory-startup', '--python-exit-code', '1', '-P', 'model/build.py', '--', n])
await Promise.all([...['ring', 'shells', 'base', 'source'].filter(wanted).map(shape), wanted('circuits') && run('circuits', 'python', ['model/circuits.py'])])
if (!only.length || only.some(n => ['ring', 'shells', 'base', 'pack'].includes(n))) await run('pack', process.execPath, ['model/pack.mjs'])
